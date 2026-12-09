import { describe, expect, it } from "vitest";
import { validateJsonSchemaValue } from "@deepseek-ai/dsh-tools";
import { apply, inject, name } from "../src/index";

describe("dsh plugin entry", () => {
  it.each([
    '<svg/>',
    '<svg width="10"/>',
    '<svg height="10"/>',
    '<svg width="0" height="-1"/>',
    '<svg width="bad" height="10"/>',
    '<svg width="420px" height="220px"/>'
  ])("returns lossless JSON matching the output schema for %s", async (source) => {
    let registered: any;
    apply({ tools: { register(tool: unknown) { registered = tool; } } } as never);

    const args = { source };
    const result = await registered.execute(args);

    // The dsh pipeline rejects undefined object properties before schema/render.
    expect(JSON.parse(JSON.stringify(result))).toStrictEqual(result);
    expect(validateJsonSchemaValue(registered.output.schema, result)).toEqual([]);
    expect(registered.output.render(args, result)[0].text).toMatch(
      result.ok ? /^SVG is valid:/ : /^SVG is invalid: missing or invalid/
    );
  });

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
