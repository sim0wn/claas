"use server";

import { and, eq, notExists } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { collectLabBlobs, purgeLabBlobs } from "@/lib/lab/sync-files";
import { lessonPath } from "@/lib/paths";
import { deployment, lab, labSubmission } from "@/schema";
import { deleteLabValidation } from "@/validations";

export const deleteLabAction = defineAction(
  "deleteLab",
  deleteLabValidation,
  async ({ labId }) => {
    const scope = await requireLabAccess(labId, { staff: true });

    const blobs = await collectLabBlobs([labId]);

    const [deleted] = await database
      .delete(lab)
      .where(
        and(
          eq(lab.id, labId),
          notExists(
            database
              .select({ id: deployment.id })
              .from(deployment)
              .where(eq(deployment.labId, lab.id)),
          ),
          notExists(
            database
              .select({ id: labSubmission.id })
              .from(labSubmission)
              .where(eq(labSubmission.labId, lab.id)),
          ),
        ),
      )
      .returning();
    if (!deleted) {
      return fail(
        "Não é possível excluir um laboratório com histórico de implantações ou entregas.",
      );
    }

    await purgeLabBlobs(blobs);

    revalidatePath(lessonPath(scope), "layout");
    return ok({ labId });
  },
);
