import { expect, mock, test } from "bun:test";

mock.module("@/lib/database", () => ({ database: {} }));

const { loadLabBlueprint, syncLabBlueprint } = await import("./sync-blueprint");
type Content = import("./sync-blueprint").BlueprintContent;
type Repo = import("./sync-blueprint").BlueprintRepository;
type Storage = import("./file-storage").LabFileStorage;
type Stored = import("./sync-blueprint").StoredBlueprint;

function setup() {
  // Uma linha de LabBlueprint por lab (o ponteiro Lab.blueprintId é implícito).
  let row: null | Stored = null;
  let nextId = 0;
  const blobs = new Map<string, string>();
  let counter = 0;
  const options = { failDatabase: false, failWrite: false };

  const guard = () => {
    if (options.failDatabase) throw new Error("db down");
  };
  const repository: Repo = {
    async create(_labId, content: Content) {
      guard();
      row = { ...content, id: ++nextId };
    },
    async get() {
      return row;
    },
    async remove() {
      guard();
      row = null;
    },
    async update(id, content: Content) {
      guard();
      row = { ...content, id };
    },
  };
  const storage: Storage = {
    async read(pathname) {
      return blobs.get(pathname) ?? "";
    },
    async remove(pathnames) {
      for (const pathname of pathnames) blobs.delete(pathname);
    },
    async write(pathname, content) {
      if (options.failWrite) throw new Error("upload failed");
      const stored = `${pathname}-${++counter}`;
      blobs.set(stored, content);
      return stored;
    },
  };
  return { blobs, options, repository, row: () => row, storage };
}

test("creating a blueprint stores the content in the blob and only metadata in the row", async () => {
  const ctx = setup();
  await syncLabBlueprint(1, "resource {}\r\n", ctx);
  expect(ctx.row()?.pathname).toStartWith("lab-blueprints/1/main.tf");
  expect(ctx.row()?.size).toBe(12);
  expect([...ctx.blobs.values()]).toEqual(["resource {}\n"]);
});

test("unchanged content is not uploaded again; changes update the same row", async () => {
  const ctx = setup();
  await syncLabBlueprint(1, "a", ctx);
  const first = ctx.row()!;
  await syncLabBlueprint(1, "a", ctx);
  expect(ctx.row()).toEqual(first);

  await syncLabBlueprint(1, "b", ctx);
  expect(ctx.row()?.id).toBe(first.id);
  expect(ctx.row()?.pathname).not.toBe(first.pathname);
  expect(ctx.blobs.size).toBe(1);
});

test("blank content removes the row and the blob", async () => {
  const ctx = setup();
  await syncLabBlueprint(1, "a", ctx);
  await syncLabBlueprint(1, "  \n", ctx);
  expect(ctx.row()).toBeNull();
  expect(ctx.blobs.size).toBe(0);
});

test("a failed upload or database write keeps the previous state", async () => {
  const ctx = setup();
  await syncLabBlueprint(1, "a", ctx);
  const before = ctx.row();

  ctx.options.failWrite = true;
  await expect(syncLabBlueprint(1, "b", ctx)).rejects.toThrow();
  ctx.options.failWrite = false;
  ctx.options.failDatabase = true;
  await expect(syncLabBlueprint(1, "c", ctx)).rejects.toThrow();

  expect(ctx.row()).toEqual(before);
  expect(ctx.blobs.size).toBe(1);
});

test("a failed create leaves no blob behind", async () => {
  const ctx = setup();
  ctx.options.failDatabase = true;
  await expect(syncLabBlueprint(1, "a", ctx)).rejects.toThrow();
  expect(ctx.row()).toBeNull();
  expect(ctx.blobs.size).toBe(0);
});

test("oversized blueprints are rejected before upload", async () => {
  const ctx = setup();
  await expect(
    syncLabBlueprint(1, "x".repeat(256 * 1024 + 1), ctx),
  ).rejects.toThrow(/limite/);
  expect(ctx.blobs.size).toBe(0);
});

test("load verifies integrity", async () => {
  const ctx = setup();
  await syncLabBlueprint(1, "a", ctx);
  expect(await loadLabBlueprint(1, ctx)).toBe("a");
  ctx.blobs.set(ctx.row()!.pathname, "tampered");
  await expect(loadLabBlueprint(1, ctx)).rejects.toThrow(/Integridade/);
});
