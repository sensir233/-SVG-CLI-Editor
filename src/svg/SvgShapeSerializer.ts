import type { CircleShape } from "../domain/shapes/CircleShape.js";
import type { EllipseShape } from "../domain/shapes/EllipseShape.js";
import type { GroupShape } from "../domain/shapes/GroupShape.js";
import type { LineShape } from "../domain/shapes/LineShape.js";
import type { RectShape } from "../domain/shapes/RectShape.js";
import type { StyledShape } from "../domain/shapes/StyledShape.js";
import type { TextShape } from "../domain/shapes/TextShape.js";
import type { Shape } from "../domain/Shape.js";
import type { ShapeVisitor } from "../domain/ShapeVisitor.js";

export class SvgShapeSerializer implements ShapeVisitor<string> {
  public constructor(private readonly depth = 0) {}

  public serialize(shape: Shape): string {
    return shape.accept(this);
  }

  public visitRect(shape: RectShape): string {
    return this.element("rect", [
      ["id", shape.id],
      ["x", shape.x],
      ["y", shape.y],
      ["width", shape.width],
      ["height", shape.height],
      ...this.styleAttributes(shape)
    ]);
  }

  public visitCircle(shape: CircleShape): string {
    return this.element("circle", [
      ["id", shape.id],
      ["cx", shape.cx],
      ["cy", shape.cy],
      ["r", shape.r],
      ...this.styleAttributes(shape)
    ]);
  }

  public visitEllipse(shape: EllipseShape): string {
    return this.element("ellipse", [
      ["id", shape.id],
      ["cx", shape.cx],
      ["cy", shape.cy],
      ["rx", shape.rx],
      ["ry", shape.ry],
      ...this.styleAttributes(shape)
    ]);
  }

  public visitLine(shape: LineShape): string {
    return this.element("line", [
      ["id", shape.id],
      ["x1", shape.x1],
      ["y1", shape.y1],
      ["x2", shape.x2],
      ["y2", shape.y2],
      ...this.styleAttributes(shape)
    ]);
  }

  public visitText(shape: TextShape): string {
    const attributes = this.attributes([
      ["id", shape.id],
      ["x", shape.x],
      ["y", shape.y],
      ...this.styleAttributes(shape)
    ]);
    const indent = "  ".repeat(this.depth);
    return `${indent}<text ${attributes}>${this.escapeText(shape.text)}</text>`;
  }

  public visitGroup(shape: GroupShape): string {
    const indent = "  ".repeat(this.depth);
    const attributes = this.attributes([
      ["id", shape.id],
      ...this.styleAttributes(shape)
    ]);

    if (shape.children.length === 0) {
      return `${indent}<g ${attributes}/>`;
    }

    const children = shape.children
      .map((child) => new SvgShapeSerializer(this.depth + 1).serialize(child))
      .join("\n");

    return `${indent}<g ${attributes}>\n${children}\n${indent}</g>`;
  }

  private element(
    tag: string,
    values: ReadonlyArray<readonly [string, string | number | undefined]>
  ): string {
    const indent = "  ".repeat(this.depth);
    return `${indent}<${tag} ${this.attributes(values)}/>`;
  }

  private attributes(
    values: ReadonlyArray<readonly [string, string | number | undefined]>
  ): string {
    return values
      .filter((entry): entry is readonly [string, string | number] =>
        entry[1] !== undefined
      )
      .map(
        ([name, value]) =>
          `${name}="${this.escapeAttribute(String(value))}"`
      )
      .join(" ");
  }

  private styleAttributes(
    shape: StyledShape
  ): ReadonlyArray<readonly [string, string | number | undefined]> {
    return [
      ["fill", shape.fill],
      ["stroke", shape.stroke],
      ["stroke-width", shape.strokeWidth]
    ];
  }

  private escapeText(value: string): string {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  private escapeAttribute(value: string): string {
    return this.escapeText(value)
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&apos;");
  }
}
