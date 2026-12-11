import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import star from "../../src/plugins/modified-star/index.js";
import manifest from "../../src/plugins/modified-star/package.json" with { type: "json" };
import { createTestEditor } from "../application/TestEditor.js";

function setup() {
  const { session, loader } = createTestEditor();
  expect(loader.activateCode({ manifest, implementation: star })).toBe(true);
  session.execute("init", []);
  const tree = (root?: string) => session.execute("tree", root === undefined ? [] : [root]).message;
  return { session, tree };
}

describe("modified-star plugin", () => {
  it("marks new rows and ancestors, clears on save, and follows undo/redo back to the saved content", () => {
    const folder = mkdtempSync(join(tmpdir(), "svg-stars-"));
    const path = join(folder, "saved.svg");
    try {
      const { session, tree } = setup();
      expect(tree()).toBe("svg (800x600) *");
      session.execute("create", ["g", "scene"]);
      session.execute("create", ["rect", "r", "1", "2", "3", "4", "red", "in", "scene"]);
      session.execute("create", ["circle", "other", "1", "2", "3"]);
      expect(tree("scene").split("\n")[0]).toBe("g#scene *");
      expect(tree()).toMatch(/rect#r.*red \*/);
      session.execute("save", [path]);
      const clean = tree();
      expect(clean).not.toContain("*");
      session.execute("set", ["r", "fill", "blue"]);
      expect(tree()).toMatch(/^svg \(800x600\) \*/);
      expect(tree("scene").split("\n")[0]).toBe("g#scene *");
      expect(tree()).toMatch(/rect#r.*blue \*/);
      expect(tree()).not.toMatch(/circle#other.*\*/);
      expect(() => session.execute("save", [join(folder, "absent", "bad.svg")])).toThrow("cannot write file");
      expect(tree()).toMatch(/rect#r.*blue \*/);
      session.execute("undo", []);
      expect(tree()).toBe(clean);
      session.execute("redo", []);
      expect(tree()).toMatch(/rect#r.*blue \*/);
      session.execute("read", [path]);
      expect(tree()).toBe(clean);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("detects deletion, reordering, and canvas changes and isolates distinct instances", () => {
    const folder = mkdtempSync(join(tmpdir(), "svg-stars-shape-"));
    const path = join(folder, "saved.svg");
    try {
      const { session, tree } = setup();
      session.execute("create", ["g", "scene"]);
      session.execute("create", ["g", "a", "in", "scene"]);
      session.execute("create", ["g", "b", "in", "scene"]);
      session.execute("save", [path]);
      session.execute("front", ["a"]);
      expect(tree("scene")).toBe("g#scene *\n├── g#b *\n└── g#a *");
      session.execute("undo", []);
      expect(tree("scene")).toBe("g#scene\n├── g#a\n└── g#b");
      session.execute("delete", ["b"]);
      expect(tree("scene")).toBe("g#scene *\n└── g#a");
      session.execute("undo", []);
      session.execute("canvas", ["100", "200"]);
      expect(tree().split("\n")[0]).toBe("svg (100x200) *");
      expect(tree("scene")).toBe("g#scene\n├── g#a\n└── g#b");
      expect(setup().tree()).toBe("svg (800x600) *");
      expect(tree("scene")).toBe("g#scene\n├── g#a\n└── g#b");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
