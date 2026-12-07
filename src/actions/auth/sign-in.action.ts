"use server";

import { headers as nextHeaders } from "next/headers";

import { ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { definePublicAction } from "@/lib/define-action";
import { signInValidation } from "@/validations";

export const signInAction = definePublicAction(
  "signIn",
  signInValidation,
  async ({ callbackURL, email }) => {
    await auth.api.signInMagicLink({
      body: { callbackURL: callbackURL ?? "/organizations", email },
      headers: await nextHeaders(),
    });
    return ok({ email });
  },
);
