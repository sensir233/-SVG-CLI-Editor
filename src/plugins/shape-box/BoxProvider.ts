import { ApplicationError, CommandArguments, RectShape, SvgAttributes, TextShape } from "../../application/plugin-api.js";
import type { Shape, ShapeInput, ShapeProvider, ShapeState } from "../../application/plugin-api.js";
import { BOX_KIND, BoxShape } from "./BoxShape.js";

export class BoxProvider implements ShapeProvider {
  public readonly name = BOX_KIND;
  public readonly svgTag = "g";
  public readonly isContainer = true;

  public constructor(private readonly fill = "#4a90d9") {}

  public create(id: string, parameters: readonly string[]): BoxShape {
    const args = new CommandArguments(parameters, 'create box <id> <x> <y> <w> <h> "<title>" [in <containerId>]');
    args.requireExactCount(5);
    const x = args.finiteNumber(0, "x");
    const y = args.finiteNumber(1, "y");
    const w = args.finiteNumber(2, "width");
    const h = args.finiteNumber(3, "height");
    return new BoxShape(id, [
      new RectShape(BoxShape.frameId(id), x, y, w, h, this.fill),
      new TextShape(BoxShape.labelId(id), x + 20, y + h / 2 + 5, args.required(4))
    ]);
  }

  public read(input: ShapeInput): BoxShape {
    const attrs = new SvgAttributes(this.svgTag, input.attributes, []);
    return new BoxShape(input.id, input.children, ...attrs.style());
  }

  public write(shape: Shape): ShapeState {
    if (!(shape instanceof BoxShape)) {
      throw new ApplicationError("INVALID_ARGUMENT", `invalid shape for provider: ${this.name}`);
    }
    return { attributes: SvgAttributes.styleOf(shape) };
  }

  public summary(shape: Shape): string {
    const style = this.style(shape);
    return `g#${shape.id}${style.length === 0 ? "" : "  " + style.join(" ")}`;
  }

  public details(shape: Shape, parentLabel: string): string {
    return [`box#${shape.id}  parent=${parentLabel}`, ...this.style(shape).map((style) => `  ${style}`)]
      .join("\n");
  }

  public describeCreation(shape: Shape): string {
    return `box#${shape.id} created (g#${shape.id} + rect#${BoxShape.frameId(shape.id)} + text#${BoxShape.labelId(shape.id)})`;
  }

  private style(shape: Shape): string[] {
    return Object.entries(this.write(shape).attributes).flatMap(([name, value]) =>
      value === undefined ? [] : [`${name}=${value}`]);
  }
}
