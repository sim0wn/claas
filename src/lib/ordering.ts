import type { PgTable } from "drizzle-orm/pg-core";

import { type AnyColumn, inArray, sql } from "drizzle-orm";

import { database } from "./database";

/** `true` quando `requested` tem exatamente os mesmos ids de `current`, sem repetições. */
export function hasSameIds(
  current: readonly number[],
  requested: readonly number[],
): boolean {
  if (current.length !== requested.length) return false;
  const known = new Set(current);
  return (
    new Set(requested).size === requested.length &&
    requested.every((id) => known.has(id))
  );
}

/**
 * Grava `orderIndex = posição + 1` para cada id em um único `UPDATE … CASE`
 * (sem transação, que o driver HTTP do Neon não suporta de forma confiável).
 */
export async function persistOrder(
  table: PgTable & { orderIndex: AnyColumn },
  idColumn: AnyColumn,
  ids: readonly number[],
): Promise<void> {
  const cases = sql.join(
    ids.map((id, position) => sql`WHEN ${id} THEN ${position + 1}::integer`),
    sql` `,
  );
  await database
    .update(table)
    .set({ orderIndex: sql`CASE ${idColumn} ${cases} END` })
    .where(inArray(idColumn, [...ids]));
}
