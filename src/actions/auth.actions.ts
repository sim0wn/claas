"use server";

import { headers as nextHeaders } from "next/headers";
import { redirect } from "next/navigation";
import * as z from "zod";

import { auth } from "@/lib/auth";
import { ValidationResult } from "@/types";

export type SignInFormState = ValidationResult & {
  error?: string;
  success?: boolean;
};

export async function signInAction(
  _prevState: SignInFormState,
  formData: FormData,
): Promise<SignInFormState> {
  const headers = await nextHeaders();
  const parsed = z
    .object({
      email: z.email("Informe um endereço de e-mail válido."),
    })
    .safeParse({ email: formData.get("email") });

  if (!parsed.success) {
    return {
      success: false,
      validation: z.flattenError(parsed.error),
    };
  }

  const { email } = parsed.data;

  try {
    await auth.api.signInMagicLink({
      body: {
        callbackURL: "/organizations",
        email,
      },
      headers,
    });

    return {
      success: true,
    };
  } catch {
    return {
      error: "Ocorreu um erro ao enviar o link mágico.",
      success: false,
    };
  }
}

export async function signOutAction() {
  const headers = await nextHeaders();
  await auth.api.signOut({ headers });
  redirect("/");
}
