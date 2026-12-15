import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { DirectoryAccess } from "../../src/plugins/dir/DirectoryAccess.js";
import { DirCommand } from "../../src/plugins/dir/DirCommand.js";
import { DirPlugin } from "../../src/plugins/dir/index.js";
import { NodeDirectoryAccess } from "../../src/plugins/dir/NodeDirectoryAccess.js";
import manifest from "../../src/plugins/dir/package.json" with { type: "json" };
import { createTestEditor } from "../application/TestEditor.js";

describe("dir plugin", () => {
  it("sorts groups deterministically, includes hidden entries and omits . and ..", () => {
    const session = createTestEditor().session;
    const entries = [
      { name: "beta", directory: true },
      { name: "main.svg", directory: false },
      { name: "..", directory: true },
      { name: ".hidden", directory: false },
      { name: "alpha", directory: true },
      { name: ".", directory: true },
      { name: "A.svg", directory: false }
    ];
    const expected = "[DIR]  alpha\n[DIR]  beta\n[FILE]  .hidden\n[FILE]  A.svg\n[FILE]  main.svg";
    const access: DirectoryAccess = { currentDirectory: () => "/work", list: () => entries };
    const command = new DirCommand(access);
    expect(command.execute(session, []).message).toBe(expected);
    entries.reverse();
    expect(command.execute(session, []).message).toBe(expected);
    expect(() => command.execute(session, ["extra"])).toThrow("usage: dir");
    expect(new DirCommand({ ...access, list: () => [] }).execute(session, []).message)
      .toBe("(empty directory)");
  });

  it("leaves the document, save point, and history untouched after success and failure", () => {
    let fails = false;
    const { session, loader } = createTestEditor();
    expect(() => session.execute("dir", [])).toThrow("unknown command: dir");
    const access: DirectoryAccess = {
      currentDirectory: () => "/work",
      list: (path) => {
        expect(path).toBe("/work");
        if (fails) throw new Error("test read failure");
        return [{ name: "docs", directory: true }];
      }
    };
    expect(loader.activateCode({ manifest, implementation: new DirPlugin(access) })).toBe(true);
    expect(session.execute("dir", []).message).toBe("[DIR]  docs");
    expect(session.execute("help", []).message).toContain("  dir —");
    expect(() => session.execute("stats", [])).toThrow("unknown command: stats");

    session.execute("init", []);
    expect(session.execute("dir", []).message).toBe("[DIR]  docs");
    expect(() => session.execute("undo", [])).toThrow("undo not allowed after io command");
    session.execute("create", ["g", "a"]);
    session.execute("create", ["g", "b"]);
    session.execute("undo", []);
    const document = session.document;
    const savePoint = session.savedDocument;
    expect(session.execute("dir", []).message).toBe("[DIR]  docs");
    fails = true;
    expect(() => session.execute("dir", [])).toThrow("cannot read directory: /work");
    expect(session.document).toBe(document);
    expect(session.savedDocument).toBe(savePoint);
    expect(session.document?.rootChildren.map(({ id }) => id)).toEqual(["a"]);
    session.execute("redo", []);
    expect(session.document?.rootChildren.map(({ id }) => id)).toEqual(["a", "b"]);
    session.execute("undo", []);
    session.execute("undo", []);
    expect(session.document?.rootChildren).toEqual([]);
  });

  it("runs with the real Node adapter on a temporary directory without changing cwd", () => {
    const folder = mkdtempSync(join(tmpdir(), "svg-dir-"));
    try {
      const adapter = new NodeDirectoryAccess();
      const cwd = process.cwd();
      expect(adapter.currentDirectory()).toBe(cwd);
      const { session } = createTestEditor();
      const command = new DirCommand({ currentDirectory: () => folder, list: (path) => adapter.list(path) });
      expect(command.execute(session, []).message).toBe("(empty directory)");
      mkdirSync(join(folder, "docs"));
      writeFileSync(join(folder, "docs", "nested.svg"), "");
      writeFileSync(join(folder, ".gitignore"), "");
      writeFileSync(join(folder, "demo.svg"), "");
      expect(command.execute(session, []).message)
        .toBe("[DIR]  docs\n[FILE]  .gitignore\n[FILE]  demo.svg");
      expect(process.cwd()).toBe(cwd);
      const absent = join(folder, "absent");
      expect(() => new DirCommand({ currentDirectory: () => absent, list: (path) => adapter.list(path) })
        .execute(session, [])).toThrow(`cannot read directory: ${absent}`);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
