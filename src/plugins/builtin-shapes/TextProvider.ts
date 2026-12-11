import { CommandArguments } from "../../application/plugin-api.js";
import type { ShapeInput, SvgAttributes } from "../../application/plugin-api.js";
import { TextShape } from "../../domain/shapes/TextShape.js";
import { BuiltinShapeProvider } from "./BuiltinShapeProvider.js";

export class TextProvider extends BuiltinShapeProvider<TextShape> {
  public readonly name = "text";
  protected readonly model = TextShape;
  protected readonly geometry = ["x", "y"];

  public create(id: string, parameters: readonly string[]): TextShape {
    const args = new CommandArguments(parameters, "create text <id> <x> <y> \"<content>\" [in <containerId>]");
    args.requireExactCount(3);
    return new TextShape(
      id,
      args.finiteNumber(0, "x"),
      args.finiteNumber(1, "y"),
      args.optional(2) ?? ""
    );
  }

  protected fromSvg(input: ShapeInput, attrs: SvgAttributes): TextShape {
    return new TextShape(
      input.id,
      attrs.number("x"),
      attrs.number("y"),
      input.text,
      ...attrs.style()
    );
  }

  protected measure(shape: TextShape): Readonly<Record<string, number>> {
    return { x: shape.x, y: shape.y };
  }

  protected summaryGeometry(shape: TextShape): string {
    return `(${shape.x},${shape.y}) ${JSON.stringify(shape.text)}`;
  }
  protected override textOf(shape: TextShape): string {
    return shape.text;
  }

}
