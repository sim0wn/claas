import { expect, test } from "bun:test";

import { formatMailDate, formatTimeLeft } from "./mail-format";

const now = new Date("2026-12-07T12:00:00Z");

test("formats the time left in hours or days", () => {
  expect(formatTimeLeft(new Date("2026-12-07T12:20:00Z"), now)).toBe(
    "menos de 1 hora",
  );
  expect(formatTimeLeft(new Date("2026-12-07T13:00:00Z"), now)).toBe("1 hora");
  expect(formatTimeLeft(new Date("2026-12-09T12:00:00Z"), now)).toBe(
    "48 horas",
  );
  expect(formatTimeLeft(new Date("2026-12-14T12:00:00Z"), now)).toBe("7 dias");
});

test("formats dates in Brasília time", () => {
  const text = formatMailDate(new Date("2026-12-09T21:30:00Z"));
  expect(text).toContain("18:30");
  expect(text).toContain("horário de Brasília");
});
