"use server";

import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import * as z from "zod";

import { OrganizationRole } from "@/constants";
import { auth } from "@/lib";

export type InviteActionState = {
  errors?: string[];
  success?: boolean;
};

export async function inviteAction(
  _prevState: InviteActionState,
  formData: FormData,
): Promise<InviteActionState> {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const parsed = z
    .object({
      email: z.email("Endereço de e-mail inválido."),
      role: z.enum(["admin", "user", "member", "owner"]).default("member"),
    })
    .safeParse({
      email: formData.get("email"),
      role: formData.get("role") || "member",
    });

  if (!parsed.success) {
    const errorMessages = parsed.error.issues.map((i) => i.message);
    return {
      errors: errorMessages,
      success: false,
    };
  }

  const { email, role } = parsed.data;
  const mappedRole = (role === "user" ? "member" : role) as
    "admin" | "member" | "owner";

  try {
    await auth.api.createInvitation({
      body: {
        email,
        role: mappedRole,
      },
      headers,
    });

    revalidatePath("/organizations/members");
    return { success: true };
  } catch (err: any) {
    return {
      errors: [err?.message || "Falha ao enviar o convite."],
      success: false,
    };
  }
}

export async function inviteMemberAction(formData: FormData) {
  try {
    const headers = await nextHeaders();

    const session = await auth.api.getSession({ headers });
    if (!session) unauthorized();

    const { accepted, invitationId } = z
      .object({
        accepted: z.boolean(),
        invitationId: z.string().uuid(),
      })
      .parse(formData);

    if (accepted) {
      await auth.api.acceptInvitation({ body: { invitationId }, headers });
    } else {
      await auth.api.rejectInvitation({ body: { invitationId }, headers });
    }
    return {
      success: true,
    };
  } catch (err) {
    return {
      errors: err,
      success: false,
    };
  }
}

export async function removeMemberAction(
  arg1: FormData | string,
  arg2?: string,
) {
  const headers = await nextHeaders();
  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (role !== OrganizationRole.OWNER && role !== OrganizationRole.ADMIN) {
    forbidden();
  }

  let memberId = "";
  let organizationId: string | undefined;

  if (typeof arg1 === "string") {
    organizationId = arg1;
    memberId = arg2 || "";
  } else {
    memberId = arg1.get("memberId") as string;
  }

  try {
    await auth.api.removeMember({
      body: {
        memberIdOrEmail: memberId,
        organizationId,
      },
      headers,
    });

    revalidatePath("/organizations/members");
    return { success: true };
  } catch {
    return { success: false };
  }
}

export async function revokeInviteAction(
  organizationId: string,
  invitationId: string,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  try {
    await auth.api.cancelInvitation({
      body: { invitationId },
      headers,
    });

    revalidatePath("/organizations/members");
    return { success: true };
  } catch (err: any) {
    return {
      error: err?.message || "Falha ao revogar convite.",
      success: false,
    };
  }
}

export async function updateMemberRoleAction(
  organizationId: string,
  formData: FormData,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const memberId = formData.get("memberId") as string;
  const role = formData.get("role") as string;

  if (!memberId || !role) {
    return { error: "Dados incompletos.", success: false };
  }

  const mappedRole = (role === "user" ? "member" : role) as
    "admin" | "member" | "owner";

  try {
    await auth.api.updateMemberRole({
      body: {
        memberId,
        organizationId,
        role: mappedRole,
      },
      headers,
    });

    revalidatePath("/organizations/members");
    return { success: true };
  } catch (err: any) {
    return {
      error: err?.message || "Falha ao atualizar papel do membro.",
      success: false,
    };
  }
}
