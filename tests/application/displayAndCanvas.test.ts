import { describe, expect, it } from "vitest";
import { TestEditor } from "./TestEditor.js";

describe("tree and show commands", () => {
  function createDisplayDocument(): TestEditor {
    const editor = new TestEditor();
    editor.execute("init", "800", "600");
    editor.execute("create", "g", "outer");
    editor.execute("create", "rect", "rect", "10", "20", "30", "40", "red", "in", "outer");
    editor.execute("create", "g", "inner", "in", "outer");
    editor.execute("create", "text", "label", "20", "30", "hello", "in", "inner");
    return editor;
  }

  it("formats a complete tree with geometry, styles, text, and connectors", () => {
    const editor = createDisplayDocument();
    const tree = editor.execute("tree");

    expect(tree).toContain("svg (800x600)");
    expect(tree).toContain(
      "└── g#outer\n    ├── rect#rect  x=10 y=20 w=30 h=40  fill=red\n    └── g#inner\n        └── text#label  (20,30) \"hello\""
    );
  });

  it("formats a specified group subtree and a leaf subtree", () => {
    const editor = createDisplayDocument();

    const groupTree = editor.execute("tree", "inner");
    expect(groupTree).toBe(
      'g#inner\n└── text#label  (20,30) "hello"'
    );
    expect(editor.execute("tree", "rect")).toContain(
      "rect#rect  x=10 y=20 w=30 h=40  fill=red"
    );
  });

  it("shows parent, geometry, styles, and text for nested and root shapes", () => {
    const editor = createDisplayDocument();

    const textDetails = editor.execute("show", "label");
    expect(textDetails).toContain("text#label  parent=g#inner");
    expect(textDetails).toContain("x=20 y=30");
    expect(textDetails).toContain('text="hello"');

    const outerDetails = editor.execute("show", "outer");
    expect(outerDetails).toContain("g#outer  parent=svg");

    expect(() => editor.execute("show", "missing")).toThrow(
      "no such shape: missing"
    );
  });

  it("does not change history or IO barrier state for tree/show", () => {
    const editor = new TestEditor();
    editor.execute("init");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");
    editor.execute("create", "circle", "b", "5", "5", "2");
    editor.execute("undo");

    editor.execute("tree");
    editor.execute("show", "a");
    editor.execute("canvas");
    editor.execute("redo");

    expect(editor.document.findById("a")).toBeDefined();
    expect(editor.document.findById("b")).toBeDefined();
  });
});

describe("canvas command", () => {
  it("queries dimensions without changing history", () => {
    const editor = new TestEditor();
    editor.execute("init", "800", "600");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");

    expect(editor.execute("canvas")).toBe("canvas 800x600");
    editor.execute("undo");
    expect(editor.document.shapeCount).toBe(0);
    expect([editor.document.width, editor.document.height]).toEqual([800, 600]);
  });

  it("updates dimensions while preserving child geometry and sets IO barrier", () => {
    const editor = new TestEditor();
    editor.execute("init", "800", "600");
    editor.execute("create", "rect", "a", "10", "20", "30", "40");

    expect(editor.execute("canvas", "400", "300")).toBe(
      "canvas 400x300 updated"
    );
    expect([editor.document.width, editor.document.height]).toEqual([400, 300]);
    expect(editor.document.findById("a")).toMatchObject({
      x: 10,
      y: 20,
      width: 30,
      height: 40
    });
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );
  });

  it("treats unchanged dimensions as a read-only no-op", () => {
    const editor = new TestEditor();
    editor.execute("init", "800", "600");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");

    expect(editor.execute("canvas", "800", "600")).toBe(
      "canvas 800x600 unchanged"
    );
    editor.execute("undo");
    expect(editor.document.shapeCount).toBe(0);
  });

  it("does not clear an IO barrier for canvas query, tree, or help", () => {
    const editor = new TestEditor();
    editor.execute("init");

    expect(editor.execute("canvas")).toBe("canvas 800x600");
    expect(editor.execute("tree")).toBe("svg (800x600)");
    expect(editor.execute("help")).toContain("Available commands:");
    expect(() => editor.execute("undo")).toThrow(
      "undo not allowed after io command"
    );
  });

  it.each([
    [["400"], "usage: canvas [w] [h]"],
    [["0", "300"], "invalid width: 0"],
    [["400", "-1"], "invalid height: -1"],
    [["abc", "300"], "invalid width: abc"]
  ])("rejects invalid canvas arguments without side effects", (arguments_, message) => {
    const editor = new TestEditor();
    editor.execute("init", "800", "600");
    editor.execute("create", "rect", "a", "0", "0", "1", "1");
    const document = editor.document;

    expect(() => editor.execute("canvas", ...arguments_)).toThrow(message);
    expect(editor.document).toBe(document);
    expect([editor.document.width, editor.document.height]).toEqual([800, 600]);
    editor.execute("undo");
    expect(editor.document.shapeCount).toBe(0);
  });
});
