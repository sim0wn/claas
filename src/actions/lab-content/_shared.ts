import { revalidatePath } from "next/cache";

import { labPath } from "@/lib/paths";

type LabScope = Parameters<typeof labPath>[0];

/** Atualiza a página do laboratório e todas as suas abas. */
export function revalidateLab(scope: LabScope) {
  revalidatePath(labPath(scope), "layout");
}
