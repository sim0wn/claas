import "server-only";
import { and, eq } from "drizzle-orm";

import {
  course as courseTable,
  lab as labTable,
  lesson as lessonTable,
  organization as organizationTable,
} from "@/schema";

import type { EntityNames } from "./breadcrumbs";

import { database } from "./database";

const NO_UUID = "00000000-0000-0000-0000-000000000000";

/**
 * Resolve, numa única consulta, os nomes exibidos no breadcrumb. Cada entidade
 * só é resolvida se pertencer à cadeia da organização informada.
 */
export async function getBreadcrumbNames(
  organizationId: string,
  ids: { courseId?: string; labId?: string; lessonId?: string },
): Promise<{ names: EntityNames; organizationName: null | string }> {
  const [row] = await database
    .select({
      course: courseTable.title,
      lab: labTable.title,
      lesson: lessonTable.title,
      organization: organizationTable.name,
    })
    .from(organizationTable)
    .leftJoin(
      courseTable,
      and(
        eq(courseTable.id, toUuid(ids.courseId)),
        eq(courseTable.organizationId, organizationTable.id),
      ),
    )
    .leftJoin(
      lessonTable,
      and(
        eq(lessonTable.id, toInteger(ids.lessonId)),
        eq(lessonTable.courseId, courseTable.id),
      ),
    )
    .leftJoin(
      labTable,
      and(
        eq(labTable.id, toInteger(ids.labId)),
        eq(labTable.lessonId, lessonTable.id),
      ),
    )
    .where(eq(organizationTable.id, organizationId));

  return {
    names: {
      course: row?.course,
      lab: row?.lab,
      lesson: row?.lesson,
    },
    organizationName: row?.organization ?? null,
  };
}

function toInteger(value?: string): number {
  return value && /^\d+$/.test(value) ? Number(value) : -1;
}

function toUuid(value?: string): string {
  return value && /^[0-9a-f-]{36}$/i.test(value) ? value : NO_UUID;
}
