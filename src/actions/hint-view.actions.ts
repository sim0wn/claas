"use server";

import { and, eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import * as z from "zod";

import { auth, database } from "@/lib";
import {
  enrollment as enrollmentTable,
  hintView as hintViewTable,
} from "@/schema";

export async function hintViewAction(formData: FormData) {
  const headers = await nextHeaders();
  const { courseId, hintId } = z
    .object({ courseId: z.uuid(), hintId: z.string().transform(Number) })
    .parse({
      courseId: formData.get("courseId"),
      hintId: formData.get("hintId"),
    });
  const member = await auth.api.getActiveMember({ headers });
  const records = await database
    .select()
    .from(enrollmentTable)
    .where(
      and(
        eq(enrollmentTable.memberId, member.id),
        eq(enrollmentTable.courseId, courseId),
      ),
    );
  if (records) {
    const [enrollment] = records;
    await database
      .insert(hintViewTable)
      .values({ enrollmentId: enrollment.id, hintId });
  }
}
