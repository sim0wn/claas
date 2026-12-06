import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createLessonActionValidation,
  deleteLessonValidation,
  updateLessonValidation,
} from "./course.validation";

const courseId = "00000000-0000-4000-8000-000000000001";

describe("module action validations", () => {
  it("requires a valid course reference when creating a module", () => {
    const valid = createLessonActionValidation.safeParse({
      courseId,
      orderIndex: "2",
      title: "Networking",
    });
    const invalid = createLessonActionValidation.safeParse({
      courseId: "not-a-uuid",
      orderIndex: "2",
      title: "Networking",
    });

    assert.equal(valid.success, true);
    assert.equal(invalid.success, false);
  });

  it("requires an integer order when updating a module", () => {
    const valid = updateLessonValidation.safeParse({
      courseId,
      lessonId: "7",
      orderIndex: "2",
      title: "Networking",
    });
    const invalid = updateLessonValidation.safeParse({
      courseId,
      lessonId: "7",
      orderIndex: "2.5",
      title: "Networking",
    });

    assert.equal(valid.success, true);
    assert.equal(invalid.success, false);
  });

  it("requires valid course and module identifiers when deleting", () => {
    assert.equal(
      deleteLessonValidation.safeParse({ courseId, lessonId: 7 }).success,
      true,
    );
    assert.equal(
      deleteLessonValidation.safeParse({ courseId, lessonId: 0 }).success,
      false,
    );
    assert.equal(
      deleteLessonValidation.safeParse({
        courseId: "not-a-uuid",
        lessonId: 7,
      }).success,
      false,
    );
  });
});
