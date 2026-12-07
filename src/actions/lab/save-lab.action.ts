"use server";

import { and, eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireLabAccess, requireLessonAccess } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { syncLabFiles } from "@/lib/lab/sync-files";
import { createLogger } from "@/lib/logger";
import { lessonPath } from "@/lib/paths";
import { cloudCredential, lab } from "@/schema";
import { saveLabValidation } from "@/validations";

const log = createLogger("save-lab");

/** Cria (informando `lessonId`) ou atualiza (informando `labId`) um laboratório. */
export const saveLabAction = defineAction(
  "saveLab",
  saveLabValidation,
  async ({ files, labId, lessonId, ...values }) => {
    const scope = labId
      ? await requireLabAccess(labId, { staff: true })
      : await requireLessonAccess(lessonId!, { staff: true });

    const [credential] = await database
      .select({ id: cloudCredential.id })
      .from(cloudCredential)
      .where(
        and(
          eq(cloudCredential.id, values.cloudCredentialId),
          eq(cloudCredential.organizationId, scope.organizationId),
          eq(cloudCredential.isActive, true),
        ),
      );
    if (!credential) {
      return fail("Verifique os campos informados.", {
        cloudCredentialId: [
          "A credencial selecionada não pertence à organização ou está inativa.",
        ],
      });
    }

    const [{ last }] = labId
      ? [{ last: null }]
      : await database
          .select({ last: max(lab.orderIndex) })
          .from(lab)
          .where(eq(lab.lessonId, scope.lessonId));

    const [saved] = labId
      ? await database
          .update(lab)
          .set(values)
          .where(eq(lab.id, labId))
          .returning()
      : await database
          .insert(lab)
          .values({
            ...values,
            lessonId: scope.lessonId,
            orderIndex: (last ?? 0) + 1,
          })
          .returning();
    if (!saved) return fail("Laboratório não encontrado.");

    revalidatePath(lessonPath(scope), "layout");

    try {
      await syncLabFiles(saved.id, files);
    } catch (error) {
      log.error({ err: error, labId: saved.id }, "failed to sync lab files");
      return fail(
        "O laboratório foi salvo, mas não foi possível salvar os arquivos de inicialização. Tente novamente.",
      );
    }

    return ok({ labId: saved.id });
  },
);
