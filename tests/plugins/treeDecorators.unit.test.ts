import { describe, expect, it } from "vitest";
import { GroupShape, RectShape } from "../../src/application/plugin-api.js";
import type { ShapeSnapshot, TreeDecorator } from "../../src/application/plugin-api.js";
import { DocumentSnapshot } from "../../src/application/history/DocumentSnapshot.js";
import starPlugin from "../../src/plugins/modified-star/index.js";
import { ModifiedStar } from "../../src/plugins/modified-star/ModifiedStar.js";
import starManifest from "../../src/plugins/modified-star/package.json" with { type: "json" };
import boxPlugin from "../../src/plugins/tree-box-label/index.js";
import { BoxTypeLabel } from "../../src/plugins/tree-box-label/BoxTypeLabel.js";
import boxManifest from "../../src/plugins/tree-box-label/package.json" with { type: "json" };

function node(id: string, children: ShapeSnapshot[] = [], attributes = {}): ShapeSnapshot {
  return { id, kind: "g", attributes, children };
}

function document(...nodes: ShapeSnapshot[]): DocumentSnapshot {
  return new DocumentSnapshot(800, 600, nodes);
}

function marked(decorator: ModifiedStar, current: DocumentSnapshot, saved?: DocumentSnapshot) {
  const label = decorator.prepare({ current, saved });
  return [null, "outer", "a", "b", "other"].filter(id =>
    label(id === null ? null : new GroupShape(id)) === "*"
  );
}

describe("standalone tree decorators", () => {
  it.each([[starPlugin, starManifest], [boxPlugin, boxManifest]])(
    "registers exactly its manifest contribution with a context double",
    (plugin, manifest) => {
      const instances: TreeDecorator[] = [];
      for (let index = 0; index < 2; index += 1) {
        plugin.activate({ register(category, entry) {
          expect(category).toBe("decorators");
          expect(entry.name).toBe(manifest.contributes.decorators[0]);
          if ("prepare" in entry) instances.push(entry);
        } });
      }
      expect(instances).toHaveLength(2);
      expect(instances[0]).not.toBe(instances[1]);
    }
  );

  it("follows init, create, save, edits, undo to the save point and redo", () => {
    const star = new ModifiedStar();
    const saved = document(node("outer", [node("a")]), node("other"));
    const changed = document(node("outer", [node("a", [], { fill: "red" })]), node("other"));
    expect(marked(star, document())).toEqual([null]);
    expect(marked(star, saved)).toEqual([null, "outer", "a", "other"]);
    expect(marked(star, saved, saved)).toEqual([]);
    expect(marked(star, changed, saved)).toEqual([null, "outer", "a"]);
    expect(marked(star, saved, saved)).toEqual([]);
    expect(marked(star, changed, saved)).toEqual([null, "outer", "a"]);
    expect(marked(star, changed, changed)).toEqual([]);
  });

  it("compares values independently of attribute insertion order and includes text and type", () => {
    const star = new ModifiedStar();
    const saved = document(node("a", [], { fill: "red", x: "1" }));
    expect(marked(star, document(node("a", [], { x: "1", fill: "red" })), saved)).toEqual([]);
    expect(marked(star, document({ ...node("a"), kind: "box" }), document(node("a"))))
      .toEqual([null, "a"]);
    expect(marked(star, document({ ...node("a"), text: "新标题" }), document(node("a"))))
      .toEqual([null, "a"]);
    expect(marked(star, document(node("a", [], { fill: "red" })), saved)).toEqual([null, "a"]);
  });

  it("detects deletion, reparenting, sibling order and canvas changes", () => {
    const star = new ModifiedStar();
    const saved = document(node("outer", [node("a"), node("b")]), node("other"));
    expect(marked(star, document(node("outer", [node("a")]), node("other")), saved))
      .toEqual([null, "outer"]);
    expect(marked(star, document(node("outer", [node("b"), node("a")]), node("other")), saved))
      .toEqual([null, "outer", "a", "b"]);
    expect(marked(star, document(node("outer", [node("b")]), node("other", [node("a")])), saved))
      .toEqual([null, "outer", "a", "b", "other"]);
    expect(marked(star, document(), saved)).toEqual([null]);
    expect(marked(star, new DocumentSnapshot(400, 600, saved.rootChildren), saved)).toEqual([null]);
  });

  it("keeps previous render callbacks and different instances independent", () => {
    const star = new ModifiedStar();
    const clean = document(node("a"));
    const changed = document(node("a", [], { fill: "blue" }));
    const oldRender = star.prepare({ current: changed, saved: clean });
    expect(marked(star, clean, clean)).toEqual([]);
    expect(marked(new ModifiedStar(), clean, clean)).toEqual([]);
    expect(oldRender(new GroupShape("a"))).toBe("*");
    expect(oldRender(null)).toBe("*");
  });

  it("recognizes only public box containers, without depending on the box plugin", () => {
    class BoxDouble extends GroupShape { public override readonly kind = "box"; }
    class LeafDouble extends RectShape { public override readonly kind = "box"; }
    const label = new BoxTypeLabel().prepare();
    expect(label(new BoxDouble("n1"))).toBe("(box)");
    expect(label(new LeafDouble("n1", 0, 0, 10, 10))).toBeUndefined();
    expect(label(new GroupShape("box"))).toBeUndefined();
    expect(label(new RectShape("n1-rect", 0, 0, 10, 10))).toBeUndefined();
    expect(label(null)).toBeUndefined();
  });
});
