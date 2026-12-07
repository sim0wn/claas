import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";

import { database } from "@/lib/database";
import { createLogger } from "@/lib/logger";
import { lab, labBlueprint } from "@/schema";

import { type LabFileStorage, vercelBlobStorage } from "./file-storage";
import { LAB_FILE_LIMITS } from "./files";
import { removeBlobs } from "./sync-files";

const log = createLogger("lab-blueprint");

export type BlueprintContent = {
  pathname: string;
  sha256: string;
  size: number;
};

/** Acesso à tabela `LabBlueprint` e ao ponteiro `Lab.blueprintId`; separado para permitir testes sem banco. */
export interface BlueprintRepository {
  /** Insere a linha e aponta `Lab.blueprintId` para ela. */
  create(labId: number, content: BlueprintContent): Promise<void>;
  get(labId: number): Promise<null | StoredBlueprint>;
  /** Desfaz o ponteiro de `Lab.blueprintId` e apaga a linha. */
  remove(labId: number, blueprintId: number): Promise<void>;
  update(blueprintId: number, content: BlueprintContent): Promise<void>;
}

export type StoredBlueprint = BlueprintContent & { id: number };

export const blueprintRepository: BlueprintRepository = {
  async create(labId, content) {
    const [row] = await database
      .insert(labBlueprint)
      .values({
        blobPathname: content.pathname,
        sha256: content.sha256,
        size: content.size,
      })
      .returning();
    try {
      await database
        .update(lab)
        .set({ blueprintId: row.id })
        .where(eq(lab.id, labId));
    } catch (error) {
      await database.delete(labBlueprint).where(eq(labBlueprint.id, row.id));
      throw error;
    }
  },
  async get(labId) {
    const [row] = await database
      .select({
        id: labBlueprint.id,
        pathname: labBlueprint.blobPathname,
        sha256: labBlueprint.sha256,
        size: labBlueprint.size,
      })
      .from(lab)
      .innerJoin(labBlueprint, eq(labBlueprint.id, lab.blueprintId))
      .where(eq(lab.id, labId));
    return row ?? null;
  },
  async remove(labId, blueprintId) {
    await database
      .update(lab)
      .set({ blueprintId: null })
      .where(eq(lab.id, labId));
    await database.delete(labBlueprint).where(eq(labBlueprint.id, blueprintId));
  },
  async update(blueprintId, content) {
    await database
      .update(labBlueprint)
      .set({
        blobPathname: content.pathname,
        sha256: content.sha256,
        size: content.size,
      })
      .where(eq(labBlueprint.id, blueprintId));
  },
};

type Dependencies = {
  repository?: BlueprintRepository;
  storage?: LabFileStorage;
};

const sha256 = (content: string) =>
  createHash("sha256").update(content).digest("hex");

/** Lê o blueprint do armazenamento conferindo a integridade; `null` se não houver. */
export async function loadLabBlueprint(
  labId: number,
  {
    repository = blueprintRepository,
    storage = vercelBlobStorage,
  }: Dependencies = {},
): Promise<null | string> {
  const stored = await repository.get(labId);
  if (!stored) return null;
  const content = await storage.read(stored.pathname);
  if (sha256(content) !== stored.sha256) {
    log.error({ labId }, "blueprint integrity mismatch");
    throw new Error("Integridade do blueprint não confere.");
  }
  return content;
}

/**
 * Grava o blueprint no armazenamento e guarda só a referência em `LabBlueprint`.
 * Conteúdo em branco remove blueprint e blob. O banco nunca aponta para um blob
 * inexistente: envia, atualiza a referência e só então apaga o blob anterior
 * (best-effort).
 */
export async function syncLabBlueprint(
  labId: number,
  source: string,
  {
    repository = blueprintRepository,
    storage = vercelBlobStorage,
  }: Dependencies = {},
): Promise<void> {
  const content = source.replaceAll("\r\n", "\n");
  const current = await repository.get(labId);

  if (!content.trim()) {
    if (!current) return;
    await repository.remove(labId, current.id);
    await removeBlobs([current.pathname], storage);
    return;
  }

  const hash = sha256(content);
  if (current?.sha256 === hash) return;

  const size = Buffer.byteLength(content);
  if (size > LAB_FILE_LIMITS.blueprintBytes) {
    throw new Error("Blueprint maior que o limite permitido.");
  }

  const pathname = await storage.write(
    `lab-blueprints/${labId}/main.tf`,
    content,
  );
  const next = { pathname, sha256: hash, size };
  try {
    if (current) await repository.update(current.id, next);
    else await repository.create(labId, next);
  } catch (error) {
    await removeBlobs([pathname], storage);
    throw error;
  }
  if (current) await removeBlobs([current.pathname], storage);
}
