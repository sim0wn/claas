import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { createHash } from "node:crypto";

import { database } from "@/lib/database";
import { createLogger } from "@/lib/logger";
import { lab, labBlueprint, labFile } from "@/schema";

import { type LabFileStorage, vercelBlobStorage } from "./file-storage";
import {
  type LabFileInput,
  type LabFileKind,
  normalizeFileContent,
} from "./files";

/** Acesso às linhas de `LabFile`; separado para permitir testes sem banco. */
export interface LabFileRepository {
  /** Remove as linhas cujo nome não está em `keepNames` (todas se vazio). */
  deleteExcept(labId: number, keepNames: readonly string[]): Promise<void>;
  list(labId: number): Promise<StoredLabFile[]>;
  upsert(labId: number, files: readonly StoredLabFile[]): Promise<void>;
}

export type StoredLabFile = {
  blobPathname: string;
  kind: LabFileKind;
  name: string;
  sha256: string;
  size: number;
};

const log = createLogger("lab-files");

export const labFileRepository: LabFileRepository = {
  async deleteExcept(labId, keepNames) {
    await database
      .delete(labFile)
      .where(
        keepNames.length > 0
          ? and(
              eq(labFile.labId, labId),
              notInArray(labFile.name, [...keepNames]),
            )
          : eq(labFile.labId, labId),
      );
  },

  async list(labId) {
    const rows = await database
      .select({
        blobPathname: labFile.blobPathname,
        kind: labFile.kind,
        name: labFile.name,
        sha256: labFile.sha256,
        size: labFile.size,
      })
      .from(labFile)
      .where(eq(labFile.labId, labId))
      .orderBy(labFile.name);
    return rows as StoredLabFile[];
  },

  async upsert(labId, files) {
    if (files.length === 0) return;
    await database
      .insert(labFile)
      .values(files.map((file) => ({ ...file, labId })))
      .onConflictDoUpdate({
        set: {
          blobPathname: sql`excluded.blob_pathname`,
          kind: sql`excluded.kind`,
          sha256: sql`excluded.sha256`,
          size: sql`excluded.size`,
          updatedAt: new Date(),
        },
        target: [labFile.labId, labFile.name],
      });
  },
};

export type LabBlobs = {
  /** Linhas de `LabBlueprint` que perdem o dono quando os labs são excluídos. */
  blueprintIds: number[];
  pathnames: string[];
};

export type LoadedLabFile = {
  content: string;
  kind: LabFileKind;
  name: string;
};

/**
 * Coleta o que precisa ser limpo quando laboratórios são excluídos: os blobs
 * (arquivos e blueprint) e as linhas de `LabBlueprint` (a FK aponta de `Lab`
 * para o blueprint, então o cascade não as remove). Chamar antes do DELETE.
 */
export async function collectLabBlobs(
  labIds: readonly number[],
): Promise<LabBlobs> {
  if (labIds.length === 0) return { blueprintIds: [], pathnames: [] };
  const ids = [...labIds];
  const [files, blueprints] = await Promise.all([
    database
      .select({ pathname: labFile.blobPathname })
      .from(labFile)
      .where(inArray(labFile.labId, ids)),
    database
      .select({ id: labBlueprint.id, pathname: labBlueprint.blobPathname })
      .from(lab)
      .innerJoin(labBlueprint, eq(labBlueprint.id, lab.blueprintId))
      .where(inArray(lab.id, ids)),
  ]);
  return {
    blueprintIds: blueprints.map(({ id }) => id),
    pathnames: [...files, ...blueprints].map(({ pathname }) => pathname),
  };
}

/** Lê do armazenamento o conteúdo dos arquivos do laboratório (ordem alfabética). */
export async function loadLabFiles(
  labId: number,
  storage: LabFileStorage = vercelBlobStorage,
): Promise<LoadedLabFile[]> {
  const rows = await database
    .select({
      blobPathname: labFile.blobPathname,
      kind: labFile.kind,
      name: labFile.name,
      sha256: labFile.sha256,
    })
    .from(labFile)
    .where(eq(labFile.labId, labId))
    .orderBy(labFile.name);

  return Promise.all(
    rows.map(async (row) => {
      const content = await storage.read(row.blobPathname);
      if (createHash("sha256").update(content).digest("hex") !== row.sha256) {
        throw new Error(`Integridade do arquivo ${row.name} não confere.`);
      }
      return { content, kind: row.kind as LabFileKind, name: row.name };
    }),
  );
}

/** Depois do DELETE dos labs: remove as linhas de blueprint e os blobs (best-effort). */
export async function purgeLabBlobs(
  { blueprintIds, pathnames }: LabBlobs,
  storage: LabFileStorage = vercelBlobStorage,
): Promise<void> {
  if (blueprintIds.length > 0) {
    try {
      await database
        .delete(labBlueprint)
        .where(inArray(labBlueprint.id, blueprintIds));
    } catch (error) {
      log.error({ err: error }, "failed to delete lab blueprint rows");
    }
  }
  await removeBlobs(pathnames, storage);
}

/** Apaga blobs sem interromper o fluxo: falhas só geram log (ficam órfãos). */
export async function removeBlobs(
  pathnames: readonly string[],
  storage: LabFileStorage = vercelBlobStorage,
): Promise<void> {
  if (pathnames.length === 0) return;
  try {
    await storage.remove(pathnames);
  } catch (error) {
    log.error(
      { count: pathnames.length, err: error },
      "failed to remove blobs",
    );
  }
}

/**
 * Sincroniza os arquivos de um laboratório com o armazenamento e o banco, sem transação
 * (o driver HTTP do Neon não a suporta de forma confiável). A ordem garante que o banco
 * nunca aponte para um blob inexistente; falhas deixam no máximo blobs órfãos.
 */
export async function syncLabFiles(
  labId: number,
  files: readonly LabFileInput[],
  {
    repository = labFileRepository,
    storage = vercelBlobStorage,
  }: { repository?: LabFileRepository; storage?: LabFileStorage } = {},
): Promise<void> {
  const existing = new Map(
    (await repository.list(labId)).map((file) => [file.name, file]),
  );

  const next: StoredLabFile[] = [];
  const uploaded: string[] = [];
  const replaced: string[] = [];

  try {
    for (const file of files) {
      const content = normalizeFileContent(file);
      const sha256 = createHash("sha256").update(content).digest("hex");
      const previous = existing.get(file.name);

      if (
        previous &&
        previous.sha256 === sha256 &&
        previous.kind === file.kind
      ) {
        next.push(previous);
        continue;
      }

      const blobPathname = await storage.write(
        `lab-files/${labId}/${file.name}`,
        content,
      );
      uploaded.push(blobPathname);
      if (previous) replaced.push(previous.blobPathname);
      next.push({
        blobPathname,
        kind: file.kind,
        name: file.name,
        sha256,
        size: Buffer.byteLength(content),
      });
    }

    await repository.upsert(
      labId,
      next.filter((file) => uploaded.includes(file.blobPathname)),
    );
    await repository.deleteExcept(
      labId,
      next.map((file) => file.name),
    );
  } catch (error) {
    await removeBlobs(uploaded, storage);
    throw error;
  }

  const keptNames = new Set(next.map((file) => file.name));
  const removed = [...existing.values()]
    .filter((file) => !keptNames.has(file.name))
    .map((file) => file.blobPathname);
  await removeBlobs([...replaced, ...removed], storage);
}
