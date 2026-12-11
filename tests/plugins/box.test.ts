import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PluginContext } from "../../src/application/plugin-api.js";
import box from "../../src/plugins/shape-box/index.js";
import manifest from "../../src/plugins/shape-box/package.json" with { type: "json" };
import { BoxProvider } from "../../src/plugins/shape-box/BoxProvider.js";
import { BoxShape } from "../../src/plugins/shape-box/BoxShape.js";
import { createTestEditor } from "../application/TestEditor.js";

const createBox = ["box", "n1", "120", "100", "160", "60", "开始"];
function editorWithBox() {
  const editor = createTestEditor();
  expect(editor.loader.activateCode({ manifest, implementation: box })).toBe(true);
  editor.session.execute("init", []);
  return editor.session;
}

describe("box plugin", () => {
  it("registers separate contributions and can construct a box with no other plugins", () => {
    const register: PluginContext["register"] = (category, entry) => entries.set(category, entry.name);
    const entries = new Map<string, string>();
    box.activate({ register }, { fill: "gold" });
    expect(entries).toEqual(new Map([
      ["shapes", "box"], ["attributes", "box-attributes"], ["decorators", "box-type-label"]
    ]));
    const provider = new BoxProvider("gold");
    const shape = provider.create("n1", createBox.slice(2));
    expect(shape.children[0]).toMatchObject({ id: "n1-rect", fill: "gold", y: 100 });
    expect(shape.children[1]).toMatchObject({ id: "n1-label", text: "开始", x: 140, y: 135 });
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

  it("rejects whole-subtree collisions and direct removal, movement, and regrouping of required parts", () => {
    const session = editorWithBox();
    session.execute("create", ["g", "host"]);
    session.execute("create", ["g", "target"]);
    session.execute("create", ["circle", "n1-label", "1", "1", "5"]);
    expect(() => session.execute("create", createBox)).toThrow("id already exists: n1-label");
    expect(session.document?.findById("n1")).toBeUndefined();
    expect(session.document?.findById("n1-rect")).toBeUndefined();
    session.execute("delete", ["n1-label"]);
    session.execute("create", [...createBox, "in", "host"]);
    session.execute("create", ["circle", "untouched", "1", "1", "5"]);
    const before = session.execute("tree", []).message;

    expect(() => session.execute("delete", ["n1-rect"])).toThrow("cannot remove required child n1-rect");
    expect(() => session.execute("addto", ["target", "n1-label"])).toThrow("cannot remove required child n1-label");
    expect(() => session.execute("group", ["bad", "untouched", "n1-label"])).toThrow("cannot remove required child n1-label");
    expect(() => session.execute("ungroup", ["n1"])).toThrow("cannot ungroup composite shape: n1");
    expect(session.execute("tree", []).message).toBe(before);
    session.execute("delete", ["n1"]);
    expect(session.document?.findById("n1-label")).toBeUndefined();
    session.execute("undo", []);
    expect(session.execute("tree", []).message).toBe(before);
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

      const before = session.document;
      const wrap = (children: string) =>
        `<svg width="800" height="600"><g id="n1" data-kind="box">${children}</g></svg>`;
      for (const [children, error] of [
        ['<rect id="n1-rect"/>', "invalid box n1"],
        ['<circle id="n1-rect"/><text id="n1-label"/>', "invalid box n1"],
        ['<rect id="n1-rect"/><text id="n1-label"/><text id="n1-label"/>', "id already exists: n1-label"]
      ] as const) {
        writeFileSync(bad, wrap(children));
        expect(() => session.execute("read", [bad])).toThrow(error);
        expect(session.document).toBe(before);
      }
      expect(() => baseline.execute("read", [bad])).toThrow("id already exists: n1-label");
    } finally {
      rmSync(path, { recursive: true, force: true });
    }
  });
});
