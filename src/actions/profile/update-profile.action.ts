"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";

import { ok } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { defineAction } from "@/lib/define-action";
import { updateProfileValidation } from "@/validations";

export const updateProfileAction = defineAction(
  "updateProfile",
  updateProfileValidation,
  async ({ image, name }) => {
    await auth.api.updateUser({
      body: { image, name },
      headers: await nextHeaders(),
    });

    revalidatePath("/", "layout");
    return ok({ name });
  },
);
