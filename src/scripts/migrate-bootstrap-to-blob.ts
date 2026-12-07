import { and, eq, isNotNull, ne } from "drizzle-orm";

import { database } from "@/lib/database";
import { syncLabFiles } from "@/lib/lab/sync-files";
import { lab, labFile } from "@/schema";

/**
 * Migração única: copia `Lab.bootstrap` para o Blob como `bootstrap.sh`
 * (registrando a referência em `LabFile`). Idempotente: laboratórios que já
 * têm arquivos são ignorados. Não altera nem apaga a coluna `bootstrap`.
 */
async function main() {
  const labs = await database
    .select({ bootstrap: lab.bootstrap, id: lab.id })
    .from(lab)
    .where(and(isNotNull(lab.bootstrap), ne(lab.bootstrap, "")));

  let migrated = 0;
  let skipped = 0;
  for (const row of labs) {
    const existing = await database
      .select({ id: labFile.id })
      .from(labFile)
      .where(eq(labFile.labId, row.id))
      .limit(1);
    if (existing.length > 0 || !row.bootstrap) {
      skipped++;
      continue;
    }
    await syncLabFiles(row.id, [
      { content: row.bootstrap, kind: "bash", name: "bootstrap.sh" },
    ]);
    migrated++;
    console.info(`Lab ${row.id}: bootstrap.sh enviado.`);
  }
  console.info(`Concluído: ${migrated} migrados, ${skipped} ignorados.`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
