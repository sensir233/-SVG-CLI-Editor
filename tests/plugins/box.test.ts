import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { RectShape, TextShape } from "../../src/application/plugin-api.js";
import type { AttributeHandler, PluginContext } from "../../src/application/plugin-api.js";
import box, { BOX_KIND, BoxShape } from "../../src/plugins/shape-box/index.js";
import manifest from "../../src/plugins/shape-box/package.json" with { type: "json" };
import { BoxProvider } from "../../src/plugins/shape-box/BoxProvider.js";
import { createTestEditor } from "../application/TestEditor.js";

const flowchart = fileURLToPath(new URL("../../doc/transcript/fixtures/flowchart-box.svg", import.meta.url));
const createBox = ["box", "n1", "120", "100", "160", "60", "开始"];
function editorWithBox(handler?: AttributeHandler) {
  const editor = createTestEditor();
  expect(editor.loader.activateCode({ manifest, implementation: box })).toBe(true);
  if (handler) {
    expect(editor.loader.activateCode({
      manifest: { name: "test-attributes", contributes: { attributes: [handler.name] } },
      implementation: { activate: (context) => context.register("attributes", handler) }
    })).toBe(true);
  }
  editor.session.execute("init", []);
  return editor.session;
}

describe("box plugin", () => {
  it("registers separate contributions and can construct a box with no other plugins", () => {
    const entries = new Map<string, string>();
    const providers: BoxProvider[] = [];
    const register: PluginContext["register"] = (category, entry) => {
      entries.set(category, entry.name);
      if (entry instanceof BoxProvider) providers.push(entry);
    };
    box.activate({ register }, { fill: "gold" });
    expect(entries).toEqual(new Map([
      ["shapes", "box"], ["attributes", "box-attributes"], ["decorators", "box-type-label"]
    ]));
    expect(providers).toHaveLength(1);
    const shape = providers[0]!.create("n1", createBox.slice(2));
    expect(shape).toBeInstanceOf(BoxShape);
    expect(shape.kind).toBe(BOX_KIND);
    expect(shape.children[0]).toMatchObject({ id: "n1-rect", fill: "gold", y: 100 });
    expect(shape.children[1]).toMatchObject({ id: "n1-label", text: "开始", x: 140, y: 135 });
  });

  it("rejects duplicate IDs even when restoring detached parts directly through the provider", () => {
    const provider = new BoxProvider();
    const parts = provider.create("n1", createBox.slice(2)).children;
    for (const duplicate of [
      new RectShape("n1-rect", 1, 2, 3, 4),
      new TextShape("n1-label", 1, 2, "second"),
      new TextShape("n1", 1, 2, "parent")
    ]) {
      expect(() => provider.read({
        id: "n1", attributes: new Map(), text: "", children: [...parts, duplicate]
      })).toThrow(`id already exists: ${duplicate.id}`);
    }
  });

  it.each(["n1", "n1-rect", "n1-label"])("rejects a collision with %s in another subtree atomically", (id) => {
    const session = editorWithBox();
    session.execute("create", ["g", "host"]);
    session.execute("create", ["g", "other"]);
    session.execute("create", ["circle", id, "1", "2", "3", "in", "other"]);
    const before = session.execute("tree", []).message;
    expect(() => session.execute("create", [...createBox, "in", "host"])).toThrow(`id already exists: ${id}`);
    expect(session.execute("tree", []).message).toBe(before);
    expect(session.requireDocument().shapeCount).toBe(3);
    session.execute("undo", []);
    expect(session.document?.findById(id)).toBeUndefined();
  });

  it("supports nested creates, moves, and makes each routed attribute one undo unit", () => {
    const session = editorWithBox();
    session.execute("create", ["g", "host"]);
    session.execute("create", [...createBox, "in", "host"]);
    session.execute("create", ["box", "nested", "0", "0", "20", "30", "in", "in", "n1"]);
    expect(session.document?.parentOf("nested")?.id).toBe("n1");
    expect(session.document?.findById("nested-label")).toMatchObject({ text: "in" });
    session.execute("move", ["n1", "0", "100"]);
    expect(session.document?.findById("nested-rect")).toMatchObject({ y: 100 });
    expect(session.document?.findById("n1-label")).toMatchObject({ y: 235 });
    expect(session.execute("tree", ["n1"]).message).toContain("g#n1 (box)");

    session.execute("set", ["n1", "fill", "#f5a623"]);
    expect(session.document?.findById("n1-rect")).toMatchObject({ fill: "#f5a623" });
    session.execute("undo", []);
    expect(session.document?.findById("n1-rect")).toMatchObject({ fill: "#4a90d9" });
    session.execute("redo", []);
    expect(session.document?.findById("n1-rect")).toMatchObject({ fill: "#f5a623" });
    session.execute("set", ["n1", "label", "处理数据 v2"]);
    expect(session.document?.findById("n1-label")).toMatchObject({ text: "处理数据 v2" });
    session.execute("undo", []);
    expect(session.document?.findById("n1-label")).toMatchObject({ text: "开始" });
    session.execute("redo", []);
    expect(session.document?.findById("n1-label")).toMatchObject({ text: "处理数据 v2" });
    expect(session.document?.findById("n1")).toBeInstanceOf(BoxShape);
  });

  it("protects required parts from deletion and reparenting while allowing whole-box edits", () => {
    const session = editorWithBox();
    session.execute("create", ["g", "host"]);
    session.execute("create", ["g", "target"]);
    session.execute("create", [...createBox, "in", "host"]);
    session.execute("create", ["circle", "untouched", "1", "1", "5"]);
    const before = session.execute("tree", []).message;

    expect(() => session.execute("delete", ["n1-rect"])).toThrow("cannot remove required child n1-rect");
    expect(() => session.execute("addto", ["target", "n1-label"])).toThrow("cannot remove required child n1-label");
    expect(() => session.execute("group", ["bad", "untouched", "n1-label"])).toThrow("cannot remove required child n1-label");
    expect(() => session.execute("ungroup", ["n1"])).toThrow("cannot ungroup composite shape: n1");
    expect(session.execute("tree", []).message).toBe(before);
    session.execute("group", ["cluster", "n1", "untouched"]);
    expect(session.document?.parentOf("n1")?.id).toBe("cluster");
    expect(session.document?.parentOf("n1-label")?.id).toBe("n1");
    session.execute("delete", ["n1"]);
    expect(session.document?.findById("n1-label")).toBeUndefined();
    expect(session.document?.findById("n1-rect")).toBeUndefined();
    session.execute("undo", []);
    expect(session.document?.parentOf("n1")?.id).toBe("cluster");
    expect(session.requireShape("n1")).toBeInstanceOf(BoxShape);
    session.execute("undo", []);
    expect(session.execute("tree", []).message).toBe(before);
  });

  it("rejects competing fill handlers before either applies and retains ordinary attributes", () => {
    const apply = vi.fn();
    const session = editorWithBox({
      name: "second-fill",
      handles: (shape, attr) => shape.kind === BOX_KIND && attr === "fill",
      apply
    });
    session.execute("create", createBox);
    expect(() => session.execute("set", ["n1", "fill", "red"]))
      .toThrow("conflicting attribute handlers for box#n1.fill: box-attributes, second-fill");
    expect(apply).not.toHaveBeenCalled();
    expect(session.requireShape("n1-rect")).toMatchObject({ fill: "#4a90d9" });
    expect(session.requireShape("n1")).toMatchObject({ fill: undefined });
    session.execute("set", ["n1", "stroke", "black"]);
    session.execute("set", ["n1-rect", "fill", "blue"]);
    expect(session.requireShape("n1")).toMatchObject({ stroke: "black" });
    expect(session.requireShape("n1-rect")).toMatchObject({ fill: "blue" });
    expect(() => session.execute("set", ["n1-rect", "label", "no"])).toThrow("unknown attribute: label");
  });

  it("undoes and redoes a compound handler as one edit without touching a nested box", () => {
    const session = editorWithBox({
      name: "test-highlight",
      handles: (shape, attr) => shape instanceof BoxShape && attr === "highlight",
      apply(shape, _attr, value) {
        if (!(shape instanceof BoxShape)) throw new Error("expected a box");
        shape.setFrameFill("gold");
        shape.setLabel(value);
      }
    });
    session.execute("create", createBox);
    session.execute("create", ["box", "child", "0", "0", "20", "10", "nested", "in", "n1"]);
    const before = session.execute("tree", []).message;
    session.execute("set", ["n1", "highlight", "active"]);
    expect(session.requireShape("n1-rect")).toMatchObject({ fill: "gold" });
    expect(session.requireShape("n1-label")).toMatchObject({ text: "active" });
    expect(session.requireShape("child-rect")).toMatchObject({ fill: "#4a90d9" });
    expect(session.requireShape("child-label")).toMatchObject({ text: "nested" });
    const after = session.execute("tree", []).message;
    session.execute("undo", []);
    expect(session.execute("tree", []).message).toBe(before);
    session.execute("redo", []);
    expect(session.execute("tree", []).message).toBe(after);
  });

  it("restores both parts, the save point and history after a handler throws without falling back", () => {
    const session = editorWithBox({
      name: "broken-stroke",
      handles: (shape, attr) => shape instanceof BoxShape && attr === "stroke",
      apply(shape) {
        if (!(shape instanceof BoxShape)) throw new Error("expected a box");
        shape.setFrameFill("red");
        shape.setLabel("partial");
        throw new Error("failed after both writes");
      }
    });
    session.execute("read", [flowchart]);
    const saved = session.savedDocument;
    session.execute("set", ["n2", "fill", "gold"]);
    session.execute("set", ["n2", "label", "next"]);
    session.execute("undo", []);
    const before = session.execute("tree", []).message;
    expect(() => session.execute("set", ["n2", "stroke", "green"])).toThrow("failed after both writes");
    expect(session.execute("tree", []).message).toBe(before);
    expect(session.savedDocument).toBe(saved);
    expect(session.requireShape("n2")).toBeInstanceOf(BoxShape);
    expect(session.requireShape("n2")).toMatchObject({ stroke: undefined });
    session.execute("redo", []);
    expect(session.requireShape("n2-label")).toMatchObject({ text: "next" });
    session.execute("undo", []);
    session.execute("undo", []);
    expect(session.requireShape("n2-rect")).toMatchObject({ fill: "#f5a623" });
    expect(session.requireShape("n2-label")).toMatchObject({ text: "处理数据" });
  });

  it("keeps the Phase 1 flowchart editable as ordinary groups after degradation and re-save", ({ onTestFinished }) => {
    const path = mkdtempSync(join(tmpdir(), "box-degraded-"));
    onTestFinished(() => rmSync(path, { recursive: true, force: true }));
    const session = createTestEditor().session;
    session.execute("read", [flowchart]);
    expect(session.requireDocument().shapeCount).toBe(8);
    expect(session.requireShape("n2").kind).toBe("g");
    expect(() => session.execute("set", ["n2", "label", "new"])).toThrow("unknown attribute: label");
    session.execute("set", ["n2-label", "text", "new"]);
    session.execute("move", ["n2", "10", "20"]);
    const plain = join(path, "plain.svg");
    session.execute("save", [plain]);
    expect(readFileSync(plain, "utf8")).not.toContain("data-kind");
    const enabled = editorWithBox();
    enabled.execute("read", [plain]);
    expect(enabled.requireShape("n2").kind).toBe("g");
    expect(enabled.requireShape("n2-rect")).toMatchObject({ x: 530, y: 120, fill: "#f5a623" });
    expect(enabled.requireShape("n2-label")).toMatchObject({ x: 550, y: 155, text: "new" });
  });

  it("round-trips as a box with the plugin and as g without it; rejects malformed or duplicate parts", () => {
    const path = mkdtempSync(join(tmpdir(), "box-"));
    try {
      const good = join(path, "good.svg");
      const bad = join(path, "bad.svg");
      const session = editorWithBox();
      session.execute("create", createBox);
      session.execute("set", ["n1", "label", 'A<&"中文']);
      session.execute("save", [good]);
      expect(readFileSync(good, "utf8")).toContain('<g id="n1" data-kind="box">');
      session.execute("read", [good]);
      expect(session.document?.findById("n1")).toBeInstanceOf(BoxShape);
      expect(session.document?.findById("n1-label")).toMatchObject({ text: 'A<&"中文' });
      const baseline = createTestEditor().session;
      baseline.execute("read", [good]);
      expect(baseline.document?.findById("n1")?.kind).toBe("g");
      expect(baseline.document?.findById("n1-label")).toMatchObject({ text: 'A<&"中文' });
      expect(baseline.execute("tree", []).message).not.toContain("(box)");
      expect(() => baseline.execute("create", createBox)).toThrow("unknown shape type: box");

      session.execute("set", ["n1", "label", "unsaved"]);
      const before = session.document;
      const saved = session.savedDocument;
      const wrap = (children: string) =>
        `<svg width="800" height="600"><g id="n1" data-kind="box">${children}</g></svg>`;
      for (const [children, error] of [
        ['<rect id="n1-rect"/>', "invalid box n1"],
        ['<text id="n1-label"/>', "invalid box n1"],
        ['<rect id="n1-rect"/><rect id="n1-label"/>', "invalid box n1"],
        ['<rect id="n1-rect"/><g id="sub"><text id="n1-label"/></g>', "invalid box n1"],
        ['<circle id="n1-rect"/><text id="n1-label"/>', "invalid box n1"],
        ['<rect id="n1-rect"/><text id="n1-label"/><text id="n1-label"/>', "id already exists: n1-label"]
      ] as const) {
        writeFileSync(bad, wrap(children));
        expect(() => session.execute("read", [bad])).toThrow(error);
        expect(session.document).toBe(before);
        expect(session.savedDocument).toBe(saved);
        expect(session.loadedPath).toBe(good);
      }
      session.execute("undo", []);
      expect(session.requireShape("n1-label")).toMatchObject({ text: 'A<&"中文' });
      expect(() => baseline.execute("read", [bad])).toThrow("id already exists: n1-label");
    } finally {
      rmSync(path, { recursive: true, force: true });
    }
  });
});
