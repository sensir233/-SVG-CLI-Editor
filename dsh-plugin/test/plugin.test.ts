import { describe, expect, it } from "vitest";
import { apply, inject, name } from "../src/index";

describe("dsh plugin entry", () => {
  it("registers the svg_validate tool", () => {
    let registered: any;

    const ctx = {
      tools: {
        register(definition: unknown) {
          registered = definition;
          return () => {};
        }
      }
    };

    apply(ctx as never);

    expect(name).toBe("dsh-svg-validate");
    expect(inject).toEqual(["tools"]);
    expect(registered?.name).toBe("svg_validate");
  });

  it("executes through the registered definition", async () => {
    let registered: any;

    apply({
      tools: {
        register(definition: unknown) {
          registered = definition;
          return () => {};
        }
      }
    } as never);

    const result = await registered.execute({
      source: `<svg width="10" height="10"><rect id="a"/></svg>`
    });

    expect(result).toMatchObject({
      ok: true,
      width: 10,
      height: 10,
      elements: 2,
      ids: ["a"]
    });
  });
});