import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createLessonValidation,
  deleteLessonValidation,
  updateLessonValidation,
} from "./course.validation";

const courseId = "00000000-0000-4000-8000-000000000001";

describe("module action validations", () => {
  it("requires a valid course reference when creating a module", () => {
    const valid = createLessonValidation.safeParse({
      courseId,
      orderIndex: "2",
      title: "Networking",
    });
    const invalid = createLessonValidation.safeParse({
      courseId: "not-a-uuid",
      orderIndex: "2",
      title: "Networking",
    });

    assert.equal(valid.success, true);
    assert.equal(invalid.success, false);
  });

  it("requires an integer order when updating a module", () => {
    const valid = updateLessonValidation.safeParse({
      lessonId: "7",
      orderIndex: "2",
      title: "Networking",
    });
    const invalid = updateLessonValidation.safeParse({
      lessonId: "7",
      orderIndex: "2.5",
      title: "Networking",
    });

    assert.equal(valid.success, true);
    assert.equal(invalid.success, false);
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
    assert.equal(parsed.orderIndex, 0);
  });
});
