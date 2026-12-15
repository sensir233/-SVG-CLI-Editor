import { CommandArguments } from "../../application/plugin-api.js";
import type { ShapeInput, SvgAttributes } from "../../application/plugin-api.js";
import { LineShape } from "../../domain/shapes/LineShape.js";
import { BuiltinShapeProvider } from "./BuiltinShapeProvider.js";

export class LineProvider extends BuiltinShapeProvider<LineShape> {
  public readonly name = "line";
  protected readonly model = LineShape;
  protected readonly geometry = ["x1", "y1", "x2", "y2"];

  public create(id: string, parameters: readonly string[]): LineShape {
    const args = new CommandArguments(parameters, "create line <id> <x1> <y1> <x2> <y2> [stroke] [in <containerId>]");
    args.requireRange(4, 5);
    return new LineShape(
      id,
      args.finiteNumber(0, "x1"),
      args.finiteNumber(1, "y1"),
      args.finiteNumber(2, "x2"),
      args.finiteNumber(3, "y2"),
      undefined,
      args.optional(4)
    );
  }

  protected fromSvg(input: ShapeInput, attrs: SvgAttributes): LineShape {
    return new LineShape(
      input.id,
      attrs.number("x1"),
      attrs.number("y1"),
      attrs.number("x2"),
      attrs.number("y2"),
      ...attrs.style()
    );
  }

  protected measure(shape: LineShape): Readonly<Record<string, number>> {
    return { x1: shape.x1, y1: shape.y1, x2: shape.x2, y2: shape.y2 };
  }

  protected summaryGeometry(shape: LineShape): string {
    return `(${shape.x1},${shape.y1}) -> (${shape.x2},${shape.y2})`;
  }
}
