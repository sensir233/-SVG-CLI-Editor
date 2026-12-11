import { CommandArguments } from "../../application/plugin-api.js";
import type { ShapeInput, SvgAttributes } from "../../application/plugin-api.js";
import { EllipseShape } from "../../domain/shapes/EllipseShape.js";
import { BuiltinShapeProvider } from "./BuiltinShapeProvider.js";

export class EllipseProvider extends BuiltinShapeProvider<EllipseShape> {
  public readonly name = "ellipse";
  protected readonly model = EllipseShape;
  protected readonly geometry = ["cx", "cy", "rx", "ry"];

  public create(id: string, parameters: readonly string[]): EllipseShape {
    const args = new CommandArguments(parameters, "create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <containerId>]");
    args.requireRange(4, 5);
    return new EllipseShape(
      id,
      args.finiteNumber(0, "cx"),
      args.finiteNumber(1, "cy"),
      args.finiteNumber(2, "rx"),
      args.finiteNumber(3, "ry"),
      args.optional(4)
    );
  }

  protected fromSvg(input: ShapeInput, attrs: SvgAttributes): EllipseShape {
    return new EllipseShape(
      input.id,
      attrs.number("cx"),
      attrs.number("cy"),
      attrs.number("rx"),
      attrs.number("ry"),
      ...attrs.style()
    );
  }

  protected measure(shape: EllipseShape): Readonly<Record<string, number>> {
    return { cx: shape.cx, cy: shape.cy, rx: shape.rx, ry: shape.ry };
  }

  protected summaryGeometry(shape: EllipseShape): string {
    return `cx=${shape.cx} cy=${shape.cy} rx=${shape.rx} ry=${shape.ry}`;
  }
}
