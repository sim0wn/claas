import { del, get, put } from "@vercel/blob";

import { LAB_FILE_LIMITS } from "./files";

/** Onde o conteúdo dos arquivos de um laboratório é guardado (o banco só tem a referência). */
export interface LabFileStorage {
  read(pathname: string): Promise<string>;
  remove(pathnames: readonly string[]): Promise<void>;
  /** Grava o conteúdo e devolve o pathname definitivo. */
  write(pathname: string, content: string): Promise<string>;
}

export class LabFileStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LabFileStorageError";
  }
}

/** Vercel Blob em modo privado: nunca há URL pública para os scripts. */
export const vercelBlobStorage: LabFileStorage = {
  async read(pathname) {
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) {
      throw new LabFileStorageError("Arquivo não encontrado no armazenamento.");
    }
    if (result.blob.size > LAB_FILE_LIMITS.blueprintBytes) {
      throw new LabFileStorageError("Conteúdo maior que o limite permitido.");
    }
    return new Response(result.stream).text();
  },

  async remove(pathnames) {
    if (pathnames.length > 0) await del([...pathnames]);
  },

  async write(pathname, content) {
    const blob = await put(pathname, content, {
      access: "private",
      addRandomSuffix: true,
      contentType: "text/plain; charset=utf-8",
    });
    return blob.pathname;
  },
};
