"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { unauthorized } from "next/navigation";
import * as z from "zod";

import { auth } from "@/lib";

const profileSchema = z.object({
  image: z
    .union([z.url("Informe uma URL válida."), z.literal("")])
    .refine((value) => {
      if (!value) return true;
      const protocol = new URL(value).protocol;
      return protocol === "http:" || protocol === "https:";
    }, "A URL deve usar http ou https.")
    .transform((value) => value || null),
  name: z.string().trim().min(1, "Informe seu nome.").max(120),
});

export type PersonalSettingsState = {
  errors?: Record<string, string[]>;
  success?: boolean;
};

export async function revokeOtherPersonalSessionsAction(
  previousState: PersonalSettingsState,
  formData: FormData,
): Promise<PersonalSettingsState> {
  void previousState;
  void formData;
  const { requestHeaders } = await getCurrentUser();
  await auth.api.revokeOtherSessions({ headers: requestHeaders });
  revalidatePath("/settings");
  return { success: true };
}

export async function revokePersonalSessionAction(formData: FormData) {
  const { requestHeaders, session } = await getCurrentUser();
  const sessionId = z.string().uuid().safeParse(formData.get("sessionId"));
  if (!sessionId.success || sessionId.data === session.session.id) {
    return { success: false };
  }

  const sessions = await auth.api.listSessions({ headers: requestHeaders });
  const selected = sessions.find(
    (candidate) =>
      candidate.id === sessionId.data && candidate.userId === session.user.id,
  );
  if (!selected) return { success: false };

  await auth.api.revokeSession({
    body: { token: selected.token },
    headers: requestHeaders,
  });
  revalidatePath("/settings");
  return { success: true };
}

export async function revokePersonalSessionFormAction(
  _previousState: PersonalSettingsState,
  formData: FormData,
): Promise<PersonalSettingsState> {
  return revokePersonalSessionAction(formData);
}

export async function updatePersonalProfileAction(
  _previousState: PersonalSettingsState,
  formData: FormData,
): Promise<PersonalSettingsState> {
  const { requestHeaders } = await getCurrentUser();
  const parsed = profileSchema.safeParse({
    image: formData.get("image"),
    name: formData.get("name"),
  });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, success: false };
  }

  await auth.api.updateUser({
    body: { image: parsed.data.image, name: parsed.data.name },
    headers: requestHeaders,
  });
  revalidatePath("/settings");
  revalidatePath("/organizations");
  return { success: true };
}

async function getCurrentUser() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) unauthorized();
  return { requestHeaders, session };
}
