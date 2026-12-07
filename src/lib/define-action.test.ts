import { expect, mock, test } from "bun:test";
import * as z from "zod";

mock.module("server-only", () => ({}));
mock.module("./authorization", () => ({ requireSession: async () => ({}) }));
mock.module("next/navigation", () => ({
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
  },
}));

const { definePublicAction, GENERIC_ERROR } = await import("./define-action");
const { ok } = await import("./action-result");

const schema = z.object({ name: z.string().min(2, "Nome muito curto.") });

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

test("returns the handler data on success", async () => {
  const action = definePublicAction("test", schema, async ({ name }) =>
    ok({ name }),
  );
  expect(await action(null, form({ name: "Ana" }))).toEqual({
    data: { name: "Ana" },
    success: true,
  });
});

test("returns only zod messages for invalid input", async () => {
  const action = definePublicAction("test", schema, async () => ok({}));
  const result = await action(null, form({ name: "A" }));
  expect(result.success).toBe(false);
  if (!result.success) {
    expect(result.error.fieldErrors?.name).toEqual(["Nome muito curto."]);
  }
});

test("hides server error messages from the client", async () => {
  const action = definePublicAction("test", schema, async () => {
    throw new Error("connection to db-internal:5432 refused");
  });
  const result = await action(null, form({ name: "Ana" }));
  expect(result).toMatchObject({
    error: { message: GENERIC_ERROR },
    success: false,
  });
  expect(JSON.stringify(result)).not.toContain("db-internal");
});

test("rethrows framework control-flow errors", async () => {
  const action = definePublicAction("test", schema, async () => {
    throw new Error("NEXT_REDIRECT");
  });
  expect(action(null, form({ name: "Ana" }))).rejects.toThrow("NEXT_REDIRECT");
});
