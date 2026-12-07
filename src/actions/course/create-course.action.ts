"use server";

import { revalidatePath } from "next/cache";

import { ok } from "@/lib/action-result";
import { requireMembership } from "@/lib/authorization";
import { database } from "@/lib/database";
import { defineAction } from "@/lib/define-action";
import { course } from "@/schema";
import { createCourseValidation } from "@/validations";

export const createCourseAction = defineAction(
  "createCourse",
  createCourseValidation,
  async ({ code, description, organizationId, title }) => {
    await requireMembership(organizationId, true);

    const [created] = await database
      .insert(course)
      .values({ code, description, organizationId, title })
      .returning();

    revalidatePath(`/organizations/${organizationId}`, "layout");
    return ok({ courseId: created.id });
  },
);
