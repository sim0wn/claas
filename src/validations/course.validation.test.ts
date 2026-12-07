import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createLessonValidation,
  deleteLessonValidation,
  reorderLessonsValidation,
  updateLessonValidation,
} from "./course.validation";

const courseId = "00000000-0000-4000-8000-000000000001";

describe("module action validations", () => {
  it("requires a valid course reference when creating a module", () => {
    const valid = createLessonValidation.safeParse({
      courseId,
      title: "Networking",
    });
    const invalid = createLessonValidation.safeParse({
      courseId: "not-a-uuid",
      title: "Networking",
    });

    assert.equal(valid.success, true);
    assert.equal(invalid.success, false);
  });

  it("requires a module identifier and title when updating a module", () => {
    assert.equal(
      updateLessonValidation.safeParse({ lessonId: "7", title: "Networking" })
        .success,
      true,
    );
    assert.equal(
      updateLessonValidation.safeParse({ lessonId: "x", title: "Networking" })
        .success,
      false,
    );
  });

  it("accepts a single id or a list of ids when reordering", () => {
    const one = reorderLessonsValidation.parse({ courseId, lessonIds: "3" });
    const many = reorderLessonsValidation.parse({
      courseId,
      lessonIds: ["3", "1", "2"],
    });
    assert.deepEqual(one.lessonIds, [3]);
    assert.deepEqual(many.lessonIds, [3, 1, 2]);
    assert.equal(
      reorderLessonsValidation.safeParse({ courseId }).success,
      false,
    );
    assert.equal(
      reorderLessonsValidation.safeParse({ courseId, lessonIds: ["1", "x"] })
        .success,
      false,
    );
  });

  it("only needs the module identifier when deleting", () => {
    assert.equal(
      deleteLessonValidation.safeParse({ lessonId: "7" }).success,
      true,
    );
    assert.equal(
      deleteLessonValidation.safeParse({ lessonId: "0" }).success,
      false,
    );
  });

  it("turns blank optional fields into undefined", () => {
    const parsed = createLessonValidation.parse({
      courseId,
      description: "  ",
      title: "Networking",
    });
    assert.equal(parsed.description, undefined);
  });
});
