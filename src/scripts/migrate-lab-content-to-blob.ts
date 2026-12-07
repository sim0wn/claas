import { eq } from "drizzle-orm";

import { database } from "@/lib/database";
import { syncLabBlueprint } from "@/lib/lab/sync-blueprint";
import { syncLabFiles } from "@/lib/lab/sync-files";
import { lab, labFile } from "@/schema";

/**
 * Migração única: copia as colunas legadas `Lab.blueprint` e `Lab.bootstrap` para
 * o Blob (referência em `LabBlueprint` e `LabFile`). Idempotente: o que já
 * tem referência é ignorado. Não apaga as colunas legadas.
 */
async function main() {
  const labs = await database
    .select({
      blueprint: lab.blueprint,
      blueprintId: lab.blueprintId,
      bootstrap: lab.bootstrap,
      id: lab.id,
    })
    .from(lab);

  let blueprints = 0;
  let scripts = 0;
  for (const row of labs) {
    if (!row.blueprintId && row.blueprint?.trim()) {
      await syncLabBlueprint(row.id, row.blueprint);
      blueprints++;
      console.info(`Lab ${row.id}: blueprint enviado.`);
    }

    if (!row.bootstrap?.trim()) continue;
    const existing = await database
      .select({ id: labFile.id })
      .from(labFile)
      .where(eq(labFile.labId, row.id))
      .limit(1);
    if (existing.length > 0) continue;
    await syncLabFiles(row.id, [
      { content: row.bootstrap, kind: "bash", name: "bootstrap.sh" },
    ]);
    scripts++;
    console.info(`Lab ${row.id}: bootstrap.sh enviado.`);
  }
  console.info(`Concluído: ${blueprints} blueprints, ${scripts} scripts.`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
