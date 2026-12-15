import { CommandArguments } from "../../application/plugin-api.js";
import type { ShapeInput, SvgAttributes } from "../../application/plugin-api.js";
import { CircleShape } from "../../domain/shapes/CircleShape.js";
import { BuiltinShapeProvider } from "./BuiltinShapeProvider.js";

export class CircleProvider extends BuiltinShapeProvider<CircleShape> {
  public readonly name = "circle";
  protected readonly model = CircleShape;
  protected readonly geometry = ["cx", "cy", "r"];

  public create(id: string, parameters: readonly string[]): CircleShape {
    const args = new CommandArguments(parameters, "create circle <id> <cx> <cy> <r> [fill] [in <containerId>]");
    args.requireRange(3, 4);
    return new CircleShape(
      id,
      args.finiteNumber(0, "cx"),
      args.finiteNumber(1, "cy"),
      args.finiteNumber(2, "r"),
      args.optional(3)
    );
  }

  protected fromSvg(input: ShapeInput, attrs: SvgAttributes): CircleShape {
    return new CircleShape(
      input.id,
      attrs.number("cx"),
      attrs.number("cy"),
      attrs.number("r"),
      ...attrs.style()
    );
  }

  protected measure(shape: CircleShape): Readonly<Record<string, number>> {
    return { cx: shape.cx, cy: shape.cy, r: shape.r };
  }

  protected summaryGeometry(shape: CircleShape): string {
    return `cx=${shape.cx} cy=${shape.cy} r=${shape.r}`;
  }
}
