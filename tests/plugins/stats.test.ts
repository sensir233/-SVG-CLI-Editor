import { describe, expect, it } from "vitest";
import { SvgDocument } from "../../src/domain/SvgDocument.js";
import { GroupShape } from "../../src/domain/shapes/GroupShape.js";
import { RectShape } from "../../src/domain/shapes/RectShape.js";
import stats from "../../src/plugins/stats/index.js";
import manifest from "../../src/plugins/stats/package.json" with { type: "json" };
import { createTestEditor } from "../application/TestEditor.js";

describe("stats plugin", () => {
  it("registers independently and counts leaves depth first in first-seen type order", () => {
    const { loader, session } = createTestEditor();
    expect(() => session.execute("stats", [])).toThrow("unknown command: stats");
    expect(session.execute("help", []).message).not.toContain("  stats —");
    expect(loader.activateCode({ manifest, implementation: stats })).toBe(true);
    expect(session.execute("help", []).message).toContain("  stats —");
    expect(() => session.execute("dir", [])).toThrow("unknown command: dir");
    session.execute("init", []);
    expect(session.execute("stats", []).message).toBe("(total 0, containers 0)");
    session.execute("create", ["g", "nested"]);
    session.execute("create", ["rect", "r1", "0", "0", "10", "10", "in", "nested"]);
    session.execute("create", ["circle", "c1", "0", "0", "5"]);
    session.execute("create", ["g", "empty", "in", "nested"]);
    session.execute("create", ["rect", "r2", "0", "0", "10", "10"]);
    expect(session.execute("stats", []).message).toBe("rect: 2  circle: 1  (total 3, containers 2)");
    session.execute("undo", []);
    expect(session.execute("stats", []).message).toBe("rect: 1  circle: 1  (total 2, containers 2)");
    session.execute("redo", []);
    expect(session.execute("stats", []).message).toBe("rect: 2  circle: 1  (total 3, containers 2)");
    expect(() => session.execute("stats", ["extra"])).toThrow("usage: stats");
  });

  it("uses current sibling order after reordering, undoing and redoing", () => {
    const { loader, session } = createTestEditor();
    loader.activateCode({ manifest, implementation: stats });
    session.execute("init", []);
    session.execute("create", ["g", "scene"]);
    session.execute("create", ["rect", "r1", "0", "0", "10", "10", "in", "scene"]);
    session.execute("create", ["circle", "c1", "10", "10", "5", "in", "scene"]);
    const originalOrder = "rect: 1  circle: 1  (total 2, containers 1)";
    const updatedOrder = "circle: 1  rect: 1  (total 2, containers 1)";

    expect(session.execute("stats", []).message).toBe(originalOrder);
    session.execute("back", ["c1"]);
    expect(session.execute("stats", []).message).toBe(updatedOrder);
    session.execute("undo", []);
    expect(session.execute("stats", []).message).toBe(originalOrder);
    session.execute("redo", []);
    expect(session.execute("stats", []).message).toBe(updatedOrder);
  });

  it("counts valid trees deeper than the JavaScript call stack", () => {
    const { loader, session } = createTestEditor();
    loader.activateCode({ manifest, implementation: stats });
    const depth = 12_000;
    const root = new GroupShape("g0");
    let group = root;

    for (let index = 1; index < depth; index += 1) {
      const child = new GroupShape(`g${index}`);
      group.appendChild(child);
      group = child;
    }
    group.appendChild(new RectShape("r1", 0, 0, 10, 10));
    const document = new SvgDocument(800, 600);
    document.addShape(root);
    session.setDocument(document);

    expect(session.execute("stats", []).message).toBe(`rect: 1  (total 1, containers ${depth})`);
  });
});
