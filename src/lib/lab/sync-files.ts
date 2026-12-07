import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { createHash } from "node:crypto";

import { database } from "@/lib/database";
import { createLogger } from "@/lib/logger";
import { labFile } from "@/schema";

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

export type LoadedLabFile = {
  content: string;
  kind: LabFileKind;
  name: string;
};

/** Pathnames dos arquivos afetados por exclusões em cascata (coletar antes do DELETE). */
export async function labFilePathnames(labIds: readonly number[]) {
  if (labIds.length === 0) return [];
  const rows = await database
    .select({ blobPathname: labFile.blobPathname })
    .from(labFile)
    .where(inArray(labFile.labId, [...labIds]));
  return rows.map((row) => row.blobPathname);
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
