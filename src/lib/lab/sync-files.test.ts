import { expect, mock, test } from "bun:test";

mock.module("@/lib/database", () => ({ database: {} }));

const { syncLabFiles } = await import("./sync-files");
type Repo = import("./sync-files").LabFileRepository;
type Storage = import("./file-storage").LabFileStorage;
type Stored = import("./sync-files").StoredLabFile;

function setup(initial: Stored[] = [], options: { failUpload?: string } = {}) {
  const rows = new Map(initial.map((file) => [file.name, file]));
  const blobs = new Map(initial.map((file) => [file.blobPathname, "old"]));
  let counter = 0;

  const repository: Repo = {
    async deleteExcept(_labId, keepNames) {
      for (const name of [...rows.keys()]) {
        if (!keepNames.includes(name)) rows.delete(name);
      }
    },
    async list() {
      return [...rows.values()];
    },
    async upsert(_labId, files) {
      for (const file of files) rows.set(file.name, file);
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
      if (options.failUpload && pathname.endsWith(options.failUpload)) {
        throw new Error("upload failed");
      }
      const stored = `${pathname}-${++counter}`;
      blobs.set(stored, content);
      return stored;
    },
  };
  return { blobs, repository, rows, storage };
}

const bash = (name: string, content: string) => ({
  content,
  kind: "bash" as const,
  name,
});

test("uploads new files and records references only", async () => {
  const { blobs, repository, rows, storage } = setup();
  await syncLabFiles(1, [bash("a.sh", "echo a")], { repository, storage });
  expect(rows.get("a.sh")?.blobPathname).toStartWith("lab-files/1/a.sh");
  expect(rows.get("a.sh")?.size).toBe(6);
  expect(blobs.size).toBe(1);
});

test("unchanged content is not uploaded again", async () => {
  const first = setup();
  await syncLabFiles(1, [bash("a.sh", "echo a")], first);
  const pathname = first.rows.get("a.sh")!.blobPathname;
  await syncLabFiles(1, [bash("a.sh", "echo a")], first);
  expect(first.rows.get("a.sh")!.blobPathname).toBe(pathname);
  expect(first.blobs.size).toBe(1);
});

test("changed, renamed and removed files clean the old blobs", async () => {
  const state = setup();
  await syncLabFiles(1, [bash("a.sh", "1"), bash("b.sh", "2")], state);
  await syncLabFiles(1, [bash("a.sh", "changed"), bash("c.sh", "3")], state);
  expect([...state.rows.keys()].sort()).toEqual(["a.sh", "c.sh"]);
  expect(state.blobs.size).toBe(2);
  expect([...state.blobs.values()].sort()).toEqual(["3", "changed"]);
});

test("normalizes bash line endings before hashing and storing", async () => {
  const state = setup();
  await syncLabFiles(1, [bash("a.sh", "a\r\nb")], state);
  expect([...state.blobs.values()]).toEqual(["a\nb"]);
});

test("upload failure leaves rows untouched and cleans new blobs", async () => {
  const state = setup([], { failUpload: "b.sh" });
  await syncLabFiles(1, [bash("a.sh", "1")], state);
  const before = [...state.rows.values()];
  expect(
    syncLabFiles(1, [bash("a.sh", "changed"), bash("b.sh", "2")], state),
  ).rejects.toThrow("upload failed");
  await Promise.resolve();
  expect([...state.rows.values()]).toEqual(before);
  expect(state.blobs.size).toBe(1);
});

test("cleanup failure does not fail the save", async () => {
  const state = setup();
  await syncLabFiles(1, [bash("a.sh", "1")], state);
  state.storage.remove = async () => {
    throw new Error("blob unavailable");
  };
  await syncLabFiles(1, [], state);
  expect(state.rows.size).toBe(0);
});
