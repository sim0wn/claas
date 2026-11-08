"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { forbidden } from "next/navigation";
import { ZodError } from "zod";

import { auth } from "@/lib";
import { database } from "@/lib/database";
import { member, organization } from "@/schema";
import {
  createOrganizationValidation,
  updateBudgetValidation,
} from "@/validations";

type State = { errors?: Record<string, string>; success?: boolean };

export async function addOrganizationAction(
  _prevState: State,
  formData: FormData,
) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (session?.user.role !== "admin") forbidden();

  try {
    const { description, maxConcurrentLabs, monthlyBudget, name, slug } =
      createOrganizationValidation.parse(formData);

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
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) forbidden();

  const { role } = await auth.api.getActiveMemberRole({ headers: reqHeaders });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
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

  revalidatePath(`/organizations/${organizationId}`);
  revalidatePath(`/organizations/${organizationId}/settings`);

  return { success: true };
}
