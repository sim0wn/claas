"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";

import { fail, ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { defineAction } from "@/lib/define-action";
import { revokeSessionValidation } from "@/validations";

export const revokeSessionAction = defineAction(
  "revokeSession",
  revokeSessionValidation,
  async ({ sessionId }, { session, user }) => {
    if (sessionId === session.session.id) {
      return fail("Não é possível encerrar a sessão atual por aqui.");
    }

    const headers = await nextHeaders();
    const sessions = await auth.api.listSessions({ headers });
    const target = sessions.find(
      (candidate) => candidate.id === sessionId && candidate.userId === user.id,
    );
    if (!target) return fail("Sessão não encontrada.");

    await auth.api.revokeSession({ body: { token: target.token }, headers });

    revalidatePath("/profile");
    return ok({ sessionId });
  },
);
