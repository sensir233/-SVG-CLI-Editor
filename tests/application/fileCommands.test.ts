import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { TestEditor } from "./TestEditor.js";

const temporaryDirectories: string[] = [];

function temporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "svg-commands-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("read and save commands", () => {
  it("reads a path with spaces, reports warnings, and sets loadedPath", () => {
    const directory = temporaryDirectory();
    const path = join(directory, "folder with spaces", "input file.svg");
    mkdirSync(join(directory, "folder with spaces"));
    writeFileSync(
      path,
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect x="0" y="0" width="1" height="1"/></svg>',
      "utf8"
    );
    const editor = new TestEditor();

    const message = editor.execute("read", path);

    expect(message).toContain(
      "warning: assigned id rect1 to unnamed <rect>"
    );
    expect(message).toContain(`read ${path} (1 elements)`);
    expect(editor.session.loadedPath).toBe(path);
    expect(editor.document.findById("rect1")).toBeDefined();
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );
  });

  it("keeps document, path, redo stack, and barrier on failed read", () => {
    const editor = new TestEditor();
    editor.execute("init", "800", "600");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");
    editor.execute("undo");
    const document = editor.document;
    editor.session.setLoadedPath("existing.svg");

    expect(() =>
      editor.execute("read", "definitely-missing.svg")
    ).toThrow("cannot read file: definitely-missing.svg");
    expect(editor.document).toBe(document);
    expect(editor.session.loadedPath).toBe("existing.svg");
    editor.execute("redo");
    expect(editor.document.findById("a")).toBeDefined();
  });

  it("clears pre-read history so later undo only returns to the read state", () => {
    const directory = temporaryDirectory();
    const path = join(directory, "read.svg");
    writeFileSync(
      path,
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect id="loaded" x="1" y="2" width="3" height="4"/></svg>',
      "utf8"
    );
    const editor = new TestEditor();
    editor.execute("init");
    editor.execute("create", "rect", "old", "0", "0", "1", "1");
    editor.execute("read", path);
    editor.execute("create", "circle", "new", "5", "5", "2");

    editor.execute("undo");

    expect(editor.document.findById("loaded")).toBeDefined();
    expect(editor.document.findById("old")).toBeUndefined();
    expect(editor.document.findById("new")).toBeUndefined();
  });

  it("requires an explicit path for save before any read establishes one", () => {
    const editor = new TestEditor();
    editor.execute("init");

    expect(() => editor.execute("save")).toThrow(
      "cannot save: no source path; provide a file name"
    );
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );
  });

  it("keeps an existing IO barrier when read or save fails", () => {
    const directory = temporaryDirectory();
    const targetDirectory = join(directory, "target");
    mkdirSync(targetDirectory);
    const editor = new TestEditor();
    editor.execute("init");

    expect(() =>
      editor.execute("read", "missing-file.svg")
    ).toThrow("cannot read file: missing-file.svg");
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );
    expect(() => editor.execute("save", targetDirectory)).toThrow(
      `cannot write file: ${targetDirectory}`
    );
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );
  });

  it("clears pre-save history so later undo only returns to the saved state", () => {
    const directory = temporaryDirectory();
    const path = join(directory, "saved.svg");
    const editor = new TestEditor();
    editor.execute("init");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");
    editor.execute("save", path);
    editor.execute("create", "circle", "b", "5", "5", "2");

    editor.execute("undo");

    expect(editor.document.findById("a")).toBeDefined();
    expect(editor.document.findById("b")).toBeUndefined();
  });

  it("uses the read path for no-argument save and does not replace it on explicit save", () => {
    const directory = temporaryDirectory();
    const sourcePath = join(directory, "source.svg");
    const explicitPath = join(directory, "explicit.svg");
    writeFileSync(
      sourcePath,
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>',
      "utf8"
    );
    const editor = new TestEditor();
    editor.execute("read", sourcePath);
    editor.execute("create", "rect", "r", "1", "2", "3", "4");

    expect(editor.execute("save", explicitPath)).toBe(
      `saved to ${explicitPath} (1 elements)`
    );
    expect(editor.session.loadedPath).toBe(sourcePath);
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );

    editor.execute("create", "circle", "c", "5", "6", "2");
    editor.execute("save");
    expect(readFileSync(sourcePath, "utf8")).toContain('id="c"');
  });

  it("does not reset history when save fails", () => {
    const directory = temporaryDirectory();
    const targetDirectory = join(directory, "target");
    mkdirSync(targetDirectory);
    const editor = new TestEditor();
    editor.execute("init");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");
    const document = editor.document;

    expect(() => editor.execute("save", targetDirectory)).toThrow(
      `cannot write file: ${targetDirectory}`
    );
    expect(editor.document).toBe(document);
    editor.execute("undo");
    expect(editor.document.shapeCount).toBe(0);
  });

  it("activates the IO barrier after a successful save without changing the document", () => {
    const directory = temporaryDirectory();
    const path = join(directory, "saved.svg");
    const editor = new TestEditor();
    editor.execute("init");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");
    const document = editor.document;

    editor.execute("save", path);

    expect(editor.document).toBe(document);
    expect(existsSync(path)).toBe(true);
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );
  });
});
