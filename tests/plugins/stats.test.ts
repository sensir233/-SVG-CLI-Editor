import { describe, expect, it } from "vitest";
import stats from "../../src/plugins/stats/index.js";
import manifest from "../../src/plugins/stats/package.json" with { type: "json" };
import { createTestEditor } from "../application/TestEditor.js";

describe("stats plugin", () => {
  it("registers independently and counts leaves depth first in first-seen type order", () => {
    const { loader, session } = createTestEditor();
    expect(() => session.execute("stats", [])).toThrow("unknown command: stats");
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
});
