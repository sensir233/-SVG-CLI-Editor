import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Plugin } from "../../src/application/plugin-api.js";
import box, { BOX_KIND, BoxShape } from "../../src/plugins/shape-box/index.js";
import boxManifest from "../../src/plugins/shape-box/package.json" with { type: "json" };
import star from "../../src/plugins/modified-star/index.js";
import starManifest from "../../src/plugins/modified-star/package.json" with { type: "json" };
import label from "../../src/plugins/tree-box-label/index.js";
import labelManifest from "../../src/plugins/tree-box-label/package.json" with { type: "json" };
import { createTestEditor } from "../application/TestEditor.js";

const flowchart = fileURLToPath(new URL("../../doc/transcript/fixtures/flowchart-box.svg", import.meta.url));
const starPlugin = { manifest: starManifest, implementation: star };
const labelPlugin = { manifest: labelManifest, implementation: label };
const boxPlugin = { manifest: boxManifest, implementation: box };

// This test context lets us vary the two decorators independently while retaining
// the real box provider and attribute handler. The normal CLI loads the whole package.
const boxWithoutLabels: Plugin = {
  activate(context) {
    box.activate({
      register(category, entry) {
        if (category !== "decorators") context.register(category, entry);
      }
    });
  }
};

function editorWithBox() {
  const { session, loader } = createTestEditor();
  expect(loader.activateCode(boxPlugin)).toBe(true);
  expect(loader.activateCode(starPlugin)).toBe(true);
  return session;
}

function editorWithStandaloneLabels() {
  const result = createTestEditor();
  const { shapes, attributes } = boxManifest.contributes;
  expect(result.loader.activateCode({
    manifest: { name: "test-box-no-labels", contributes: { shapes, attributes } },
    implementation: boxWithoutLabels
  })).toBe(true);
  return result;
}

describe("tree labels with the public box plugin", () => {
  it("matches the bundled label when loading the standalone decorators by config", async ({ onTestFinished }) => {
    const folder = mkdtempSync(join(tmpdir(), "svg-label-config-"));
    onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
    const config = join(folder, "plugins.json");
    writeFileSync(config, JSON.stringify({ plugins: [
      { module: fileURLToPath(new URL("../../src/plugins/tree-box-label", import.meta.url)) },
      { module: fileURLToPath(new URL("../../src/plugins/modified-star", import.meta.url)) }
    ] }));
    const configured = editorWithStandaloneLabels();
    await configured.loader.loadConfig(config);
    const bundled = editorWithBox();
    const commands = [
      ["read", flowchart], ["tree"], ["set", "n2", "label", "完成"], ["tree"],
      ["set", "n2", "fill", "gold"], ["tree", "n2"], ["undo"], ["undo"], ["tree"], ["redo"], ["tree"]
    ] as const;
    for (const [command, ...args] of commands) {
      const expected = bundled.execute(command, args).message;
      const actual = configured.session.execute(command, args).message;
      expect(Buffer.from(actual)).toEqual(Buffer.from(expected));
    }
  });

  it.each([
    [[], "g#n1"],
    [["label"], "g#n1 (box)"],
    [["star"], "g#n1 *"],
    [["label", "star"], "g#n1 (box) *"],
    [["star", "label"], "g#n1 * (box)"]
  ] as const)("renders exactly the enabled labels in order %j", (order, expected) => {
    const { session, loader } = editorWithStandaloneLabels();
    for (const key of order) {
      expect(loader.activateCode(key === "label" ? labelPlugin : starPlugin)).toBe(true);
    }
    session.execute("init", []);
    session.execute("create", ["box", "n1", "120", "100", "160", "60", "开始"]);
    expect(session.requireShape("n1")).toBeInstanceOf(BoxShape);
    expect(session.requireShape("n1").kind).toBe(BOX_KIND);
    expect(session.execute("tree", ["n1"]).message.split("\n")[0]).toBe(expected);
  });

  it("marks the affected parts and ancestors, clears at the save point and preserves redo", () => {
    const session = editorWithBox();
    session.execute("read", [flowchart]);
    const tree = () => session.execute("tree", []).message;
    const clean = tree();
    expect(clean.match(/\(box\)/g)).toHaveLength(2);
    expect(clean).not.toContain("*");

    session.execute("set", ["n2", "fill", "gold"]);
    const filled = tree();
    expect(filled.split("\n").filter(line => line.endsWith(" *"))).toEqual([
      "svg (800x600) *",
      "└── g#flowchart *",
      "    ├── g#n2 (box) *",
      "    │   ├── rect#n2-rect  x=520 y=100 w=160 h=60  fill=gold *"
    ]);
    session.execute("set", ["n2", "label", "完成"]);
    const edited = tree();
    expect(edited).toContain('text#n2-label  (540,135) "完成" *');
    expect(edited).toContain("fill=gold *");
    session.execute("undo", []);
    expect(tree()).toBe(filled);
    session.execute("undo", []);
    expect(tree()).toBe(clean);
    expect(() => session.execute("delete", ["n2-rect"])).toThrow("cannot remove required child");
    expect(tree()).toBe(clean);
    session.execute("redo", []);
    expect(tree()).toBe(filled);
    session.execute("redo", []);
    expect(tree()).toBe(edited);
    session.execute("set", ["n2", "fill", "#f5a623"]);
    session.execute("set", ["n2", "label", "处理数据"]);
    expect(tree()).toBe(clean);
  });

  it("tracks nested boxes across save, read, an ordinary group fallback and reinitialization", ({ onTestFinished }) => {
    const folder = mkdtempSync(join(tmpdir(), "svg-labels-"));
    onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
    const path = join(folder, "nested.svg");
    const session = editorWithBox();
    session.execute("init", []);
    session.execute("create", ["g", "box"]);
    session.execute("create", ["box", "a", "0", "0", "100", "50", "外", "in", "box"]);
    session.execute("create", ["box", "b", "0", "0", "40", "20", "内", "in", "a"]);
    session.execute("save", [path]);
    const clean = session.execute("tree", []).message;
    expect(clean).toContain("g#box\n");
    expect(clean.match(/\(box\)/g)).toHaveLength(2);
    session.execute("set", ["b", "label", "修改"]);
    const subtree = session.execute("tree", ["a"]).message;
    expect(subtree.split("\n").filter(line => line.endsWith(" *"))).toEqual([
      "g#a (box) *", "└── g#b (box) *", '    └── text#b-label  (20,15) "修改" *'
    ]);
    session.execute("read", [path]);
    expect(session.execute("tree", []).message).toBe(clean);
    session.execute("init", []);
    expect(session.execute("tree", []).message).toBe("svg (800x600) *");
    session.execute("create", ["g", "box"]);
    expect(session.execute("tree", ["box"]).message).toBe("g#box *");

    const fallback = createTestEditor();
    expect(fallback.loader.activateCode(labelPlugin)).toBe(true);
    expect(fallback.loader.activateCode(starPlugin)).toBe(true);
    fallback.session.execute("read", [path]);
    expect(fallback.session.requireShape("a").kind).toBe("g");
    expect(fallback.session.execute("tree", []).message).toBe(clean.replaceAll(" (box)", ""));
  });
});
