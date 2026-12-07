"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { fail, ok } from "@/lib/action-result";
import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { organization } from "@/schema";
import { updateOrganizationSettingsValidation } from "@/validations";

export const updateOrganizationSettingsAction = defineAction(
  "updateOrganizationSettings",
  updateOrganizationSettingsValidation,
  async ({ description, organizationId, ...settings }) => {
    await requireMembership(organizationId, true);

    const [slugInUse] = await database
      .select({ id: organization.id })
      .from(organization)
      .where(
        and(
          eq(organization.slug, settings.slug),
          ne(organization.id, organizationId),
        ),
      );
    if (slugInUse) {
      return fail("Verifique os campos informados.", {
        slug: ["Este identificador já está em uso."],
      });
    }

    await database
      .update(organization)
      .set({ ...settings, description: description ?? null })
      .where(eq(organization.id, organizationId));

    revalidatePath(`/organizations/${organizationId}`, "layout");
    return ok({ organizationId });
  },
);
