import assert from "node:assert/strict";
import { test } from "node:test";

import { buildBreadcrumbs, parseSegments } from "./breadcrumbs";

const organization = { id: "org-1", name: "Instituição" };

test("organization root has only the current page crumb", () => {
  assert.deepEqual(buildBreadcrumbs(organization), [{ label: "Instituição" }]);
});

test("course, lesson, lab and tab pages are all represented", () => {
  const segments = ["courses", "c-1", "lessons", "7", "labs", "9", "terminal"];
  assert.deepEqual(
    buildBreadcrumbs(organization, segments, {
      course: "Redes",
      lab: "VPC",
      lesson: "Sub-redes",
    }),
    [
      { href: "/organizations/org-1", label: "Instituição" },
      { href: "/organizations/org-1/courses", label: "Cursos" },
      { href: "/organizations/org-1/courses/c-1", label: "Redes" },
      {
        href: "/organizations/org-1/courses/c-1/lessons/7",
        label: "Sub-redes",
      },
      {
        href: "/organizations/org-1/courses/c-1/lessons/7/labs/9",
        label: "VPC",
      },
      { label: "Terminal" },
    ],
  );
  assert.deepEqual(parseSegments(segments), {
    courseId: "c-1",
    labId: "9",
    lessonId: "7",
  });
});

test("static pages and unresolved names use readable fallbacks", () => {
  assert.deepEqual(buildBreadcrumbs(organization, ["settings"]), [
    { href: "/organizations/org-1", label: "Instituição" },
    { label: "Configurações" },
  ]);
  assert.deepEqual(buildBreadcrumbs(organization, ["courses", "c-1"]).at(-1), {
    label: "Curso",
  });
});
