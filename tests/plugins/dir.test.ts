import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough, Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { DocumentSnapshotter } from "../../src/application/history/DocumentSnapshotter.js";
import { CliApplication } from "../../src/cli/CliApplication.js";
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

  it("keeps a name containing a line break on one line", () => {
    const { session } = createTestEditor();
    const command = new DirCommand({
      currentDirectory: () => "/work",
      list: () => [{ name: "line\r\nbreak.svg", directory: false }]
    });

    expect(command.execute(session, []).message).toBe("[FILE]  line\\r\\nbreak.svg");
  });

  it("reports a read error for . if the absolute working directory cannot be resolved", () => {
    const { session } = createTestEditor();
    const command = new DirCommand({
      currentDirectory: () => { throw new Error("working directory unavailable"); },
      list: () => []
    });

    expect(() => command.execute(session, [])).toThrow("cannot read directory: .");
  });

  it("leaves the loaded document, save point, and history untouched after success and failure", ({ onTestFinished }) => {
    let fails = false;
    const { session, loader, shapes } = createTestEditor();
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

    const folder = mkdtempSync(join(tmpdir(), "svg-dir-document-"));
    onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
    const documentPath = join(folder, "drawing.svg");
    session.execute("create", ["g", "saved"]);
    session.execute("save", [documentPath]);
    session.execute("read", [documentPath]);
    expect(session.loadedPath).toBe(documentPath);
    const savePoint = session.savedDocument;
    expect(savePoint?.rootChildren.map(({ id }) => id)).toEqual(["saved"]);

    session.execute("create", ["g", "a"]);
    session.execute("create", ["g", "b"]);
    session.execute("undo", []);
    const document = session.requireDocument();
    const snapshotter = new DocumentSnapshotter(shapes);
    const dirtySnapshot = snapshotter.capture(document);
    expect(savePoint?.hasSameState(dirtySnapshot)).toBe(false);
    expect(document.rootChildren.map(({ id }) => id)).toEqual(["saved", "a"]);
    const tree = session.execute("tree", []).message;
    const expectUnchanged = () => {
      expect(session.document).toBe(document);
      expect(session.loadedPath).toBe(documentPath);
      expect(session.savedDocument).toBe(savePoint);
      expect(snapshotter.capture(document).hasSameState(dirtySnapshot)).toBe(true);
    };

    const cli = new CliApplication(session, Readable.from([]), new PassThrough());
    expect(cli.executeLine("dir")).toBe("[DIR]  docs");
    expectUnchanged();
    fails = true;
    expect(cli.executeLine("dir")).toBe("error: cannot read directory: /work");
    expectUnchanged();
    expect(cli.executeLine("tree")).toBe(tree);
    fails = false;
    expect(cli.executeLine("dir")).toBe("[DIR]  docs");
    session.execute("redo", []);
    expect(session.document?.rootChildren.map(({ id }) => id)).toEqual(["saved", "a", "b"]);
    session.execute("undo", []);
    expect(session.document?.rootChildren.map(({ id }) => id)).toEqual(["saved", "a"]);
    session.execute("undo", []);
    expect(savePoint?.hasSameState(snapshotter.capture(session.requireDocument()))).toBe(true);
    expect(() => session.execute("undo", [])).toThrow("nothing to undo");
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
      const docs = join(folder, "docs");
      mkdirSync(docs);
      writeFileSync(join(docs, "nested.svg"), "");
      symlinkSync(docs, join(folder, "docs-link"), process.platform === "win32" ? "junction" : "dir");
      writeFileSync(join(folder, ".gitignore"), "");
      writeFileSync(join(folder, "demo.svg"), "");
      expect(command.execute(session, []).message)
        .toBe("[DIR]  docs\n[FILE]  .gitignore\n[FILE]  demo.svg\n[FILE]  docs-link");
      expect(process.cwd()).toBe(cwd);
      const absent = join(folder, "absent");
      expect(() => new DirCommand({ currentDirectory: () => absent, list: (path) => adapter.list(path) })
        .execute(session, [])).toThrow(`cannot read directory: ${absent}`);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
