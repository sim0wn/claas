"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import { ZodError } from "zod";

import { auth } from "@/lib";
import { database } from "@/lib/database";
import { member, organization } from "@/schema";
import {
  createOrganizationValidation,
  updateBudgetValidation,
  updateOrganizationSettingsValidation,
} from "@/validations";

export type OrganizationSettingsActionState = {
  errors?: Record<string, string[] | undefined>;
  success?: boolean;
};

type State = { errors?: Record<string, string>; success?: boolean };

export async function addOrganizationAction(
  _prevState: State,
  formData: FormData,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (session?.user.role !== "admin") forbidden();

  try {
    const { description, maxConcurrentLabs, monthlyBudget, name, slug } =
      createOrganizationValidation.parse({
        description: formData.get("description"),
        maxConcurrentLabs: formData.get("maxConcurrentLabs"),
        monthlyBudget: formData.get("monthlyBudget"),
        name: formData.get("name"),
        slug: formData.get("slug"),
      });

    const [newOrg] = await database
      .insert(organization)
      .values({
        description,
        maxConcurrentLabs,
        monthlyBudget,
        name,
        slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      })
      .returning();

    await database.insert(member).values({
      organizationId: newOrg.id,
      role: "owner",
      userId: session.user.id,
    });

    revalidatePath("/organizations");
    return {
      organizationId: newOrg.id,
      success: true,
    };
  } catch (error) {
    return {
      errors: (error as ZodError).flatten().fieldErrors,
      success: false,
    };
  }
}

export async function updateBudgetAction(
  organizationId: string,
  formData: FormData,
) {
  const reqHeaders = await nextHeaders();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) forbidden();

  const { role } = await auth.api.getActiveMemberRole({ headers: reqHeaders });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const activeOrganization = await auth.api.getOrganization({
    headers: reqHeaders,
  });
  if (!activeOrganization || activeOrganization.id !== organizationId) {
    forbidden();
  }

  const rawData = {
    maxConcurrentLabs: formData.get("maxConcurrentLabs"),
    monthlyBudget: formData.get("monthlyBudget"),
  };

  const parsed = updateBudgetValidation.safeParse(rawData);
  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const { maxConcurrentLabs, monthlyBudget } = parsed.data;

  await database
    .update(organization)
    .set({
      maxConcurrentLabs,
      monthlyBudget,
    })
    .where(eq(organization.id, organizationId));

  revalidatePath("/organizations");
  revalidatePath("/organizations/settings");

  return { success: true };
}

export async function updateOrganizationSettingsAction(
  _previousState: OrganizationSettingsActionState,
  formData: FormData,
): Promise<OrganizationSettingsActionState> {
  const reqHeaders = await nextHeaders();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) unauthorized();

  const { role } = await auth.api.getActiveMemberRole({ headers: reqHeaders });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const activeOrganization = await auth.api.getOrganization({
    headers: reqHeaders,
  });
  if (!activeOrganization) unauthorized();

  const parsed = updateOrganizationSettingsValidation.safeParse({
    description: formData.get("description") || undefined,
    maxConcurrentLabs: formData.get("maxConcurrentLabs"),
    monthlyBudget: formData.get("monthlyBudget"),
    name: formData.get("name"),
    slug: formData.get("slug"),
  });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      success: false,
    };
  }

  const [organizationWithSlug] = await database
    .select({ id: organization.id })
    .from(organization)
    .where(
      and(
        eq(organization.slug, parsed.data.slug),
        ne(organization.id, activeOrganization.id),
      ),
    )
    .limit(1);

  if (organizationWithSlug) {
    return {
      errors: { slug: ["Este slug já está em uso."] },
      success: false,
    };
  }

  const [updatedOrganization] = await database
    .update(organization)
    .set(parsed.data)
    .where(eq(organization.id, activeOrganization.id))
    .returning({ id: organization.id });

  if (!updatedOrganization) {
    return {
      errors: { form: ["Organização não encontrada."] },
      success: false,
    };
  }

  revalidatePath("/organizations");
  revalidatePath("/organizations/settings");

  return { success: true };
}
