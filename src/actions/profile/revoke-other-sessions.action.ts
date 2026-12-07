"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import * as z from "zod";

import { ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { defineAction } from "@/lib/define-action";

export const revokeOtherSessionsAction = defineAction(
  "revokeOtherSessions",
  z.object({}),
  async () => {
    await auth.api.revokeOtherSessions({ headers: await nextHeaders() });

    revalidatePath("/profile");
    return ok({});
  },
);
