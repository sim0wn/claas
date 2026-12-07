"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";

import { fail, ok } from "@/lib/action-result";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { member, organization } from "@/schema";
import { createOrganizationValidation } from "@/validations";

export const createOrganizationAction = defineAction(
  "createOrganization",
  createOrganizationValidation,
  async (input, { isGlobalAdmin, user }) => {
    if (!isGlobalAdmin) forbidden();

    const slug =
      input.slug ?? input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const [existing] = await database
      .select({ id: organization.id })
      .from(organization)
      .where(eq(organization.slug, slug));
    if (existing) {
      return fail("Verifique os campos informados.", {
        slug: ["Este identificador já está em uso."],
      });
    }

    const created = await database.transaction(async (tx) => {
      const [created] = await tx
        .insert(organization)
        .values({
          description: input.description,
          maxConcurrentLabs: input.maxConcurrentLabs,
          monthlyBudget: input.monthlyBudget,
          name: input.name,
          slug,
        })
        .returning();
      await tx
        .insert(member)
        .values({ organizationId: created.id, role: "owner", userId: user.id });
      return created;
    });

    revalidatePath("/organizations");
    return ok({ organizationId: created.id });
  },
);
