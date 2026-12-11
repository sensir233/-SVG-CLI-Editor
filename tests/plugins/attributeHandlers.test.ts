import { describe, expect, it } from "vitest";
import type { AttributeHandler } from "../../src/application/plugin-api.js";
import { createTestEditor } from "../application/TestEditor.js";

function withHandlers(handlers: readonly AttributeHandler[]) {
  const { loader, session } = createTestEditor();
  expect(loader.activateCode({
    manifest: { name: "test-handlers", contributes: { attributes: handlers.map(({ name }) => name) } },
    implementation: { activate: (context) => {
      for (const handler of handlers) context.register("attributes", handler);
    } }
  })).toBe(true);
  session.execute("init", []);
  session.execute("create", ["rect", "r", "1", "2", "3", "4", "red"]);
  return session;
}

describe("attribute extension contract", () => {
  it("rejects multiple matches without applying any handler and preserves fallback", () => {
    const handler = (name: string): AttributeHandler => ({
      name, handles: (_shape, attr) => attr === "label",
      apply: () => { throw new Error("must not run"); }
    });
    const session = withHandlers([handler("first"), handler("second")]);
    session.execute("set", ["r", "fill", "blue"]);
    expect(session.document?.findById("r")).toMatchObject({ fill: "blue" });
    const before = session.document;
    expect(() => session.execute("set", ["r", "label", "oops"]))
      .toThrow("conflicting attribute handlers for rect#r.label: first, second");
    expect(session.document).toBe(before);
    expect(() => session.execute("set", ["r", "unknown", "oops"])).toThrow("unknown attribute: unknown");
    expect(() => withHandlers([]).execute("set", ["r", "label", "bad"])).toThrow("unknown attribute: label");
  });

  it("rolls back all partial changes and preserves undo and redo after a throwing handler", () => {
    const session = withHandlers([{
      name: "partial",
      handles: (_shape, attr) => attr === "stroke",
      apply: (shape) => {
        shape.setAttribute("fill", "wrong");
        shape.setAttribute("x", "500");
        throw new Error("failure after two writes");
      }
    }]);
    session.execute("set", ["r", "fill", "blue"]);
    session.execute("undo", []);
    const before = session.execute("tree", []).message;
    expect(() => session.execute("set", ["r", "stroke", "pink"])).toThrow("failure after two writes");
    expect(session.execute("tree", []).message).toBe(before);
    session.execute("redo", []);
    expect(session.document?.findById("r")).toMatchObject({ fill: "blue", x: 1, stroke: undefined });
    session.execute("undo", []);
    session.execute("undo", []);
    expect(session.document?.rootChildren).toEqual([]);
  });

  it("records multiple successful writes as a single undo and redo unit", () => {
    const session = withHandlers([{
      name: "compound",
      handles: (_shape, attr) => attr === "position",
      apply: (shape, _attr, value) => {
        shape.setAttribute("x", value);
        shape.setAttribute("y", value);
      }
    }]);
    session.execute("set", ["r", "position", "50"]);
    expect(session.document?.findById("r")).toMatchObject({ x: 50, y: 50 });
    session.execute("undo", []);
    expect(session.document?.findById("r")).toMatchObject({ x: 1, y: 2 });
    session.execute("redo", []);
    expect(session.document?.findById("r")).toMatchObject({ x: 50, y: 50 });
  });
});
