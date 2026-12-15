import { CommandArguments } from "../../application/plugin-api.js";
import type { ShapeInput, SvgAttributes } from "../../application/plugin-api.js";
import { RectShape } from "../../domain/shapes/RectShape.js";
import { BuiltinShapeProvider } from "./BuiltinShapeProvider.js";

export class RectProvider extends BuiltinShapeProvider<RectShape> {
  public readonly name = "rect";
  protected readonly model = RectShape;
  protected readonly geometry = ["x", "y", "width", "height"];

  public create(id: string, parameters: readonly string[]): RectShape {
    const args = new CommandArguments(parameters, "create rect <id> <x> <y> <width> <height> [fill] [in <containerId>]");
    args.requireRange(4, 5);
    return new RectShape(
      id,
      args.finiteNumber(0, "x"),
      args.finiteNumber(1, "y"),
      args.finiteNumber(2, "width"),
      args.finiteNumber(3, "height"),
      args.optional(4)
    );
  }

  protected fromSvg(input: ShapeInput, attrs: SvgAttributes): RectShape {
    return new RectShape(
      input.id,
      attrs.number("x"),
      attrs.number("y"),
      attrs.number("width"),
      attrs.number("height"),
      ...attrs.style()
    );
  }

  protected measure(shape: RectShape): Readonly<Record<string, number>> {
    return { x: shape.x, y: shape.y, width: shape.width, height: shape.height };
  }

  protected summaryGeometry(shape: RectShape): string {
    return `x=${shape.x} y=${shape.y} w=${shape.width} h=${shape.height}`;
  }
}
