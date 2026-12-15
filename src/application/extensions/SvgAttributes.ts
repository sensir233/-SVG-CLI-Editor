import { ApplicationError } from "../ApplicationError.js";
import type { StyledShape } from "../../domain/shapes/StyledShape.js";

export class SvgAttributes {
  public constructor(
    private readonly tag: string,
    private readonly values: ReadonlyMap<string, string>,
    geometry: readonly string[]
  ) {
    const allowed = new Set([...geometry, "fill", "stroke", "stroke-width"]);
    for (const name of values.keys()) {
      if (!allowed.has(name)) {
        throw new ApplicationError("INVALID_ARGUMENT", `unsupported SVG attribute: ${name} on <${tag}>`);
      }
    }
  }

  public number(name: string): number {
    return this.optionalNumber(name) ?? 0;
  }

  public style(): [fill: string | undefined, stroke: string | undefined, strokeWidth: number | undefined] {
    return [this.values.get("fill"), this.values.get("stroke"), this.optionalNumber("stroke-width")];
  }

  public static styleOf(shape: StyledShape): Readonly<Record<string, string | number | undefined>> {
    return { fill: shape.fill, stroke: shape.stroke, "stroke-width": shape.strokeWidth };
  }

  private optionalNumber(name: string): number | undefined {
    const raw = this.values.get(name);
    if (raw === undefined) {
      return undefined;
    }
    const value = Number(raw);
    const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
    if (!decimal.test(raw.trim()) || !Number.isFinite(value)) {
      throw new ApplicationError("INVALID_ARGUMENT", `invalid ${name} on <${this.tag}>: ${raw}`);
    }
    return value;
  }
}
