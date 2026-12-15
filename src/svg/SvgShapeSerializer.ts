import type { ShapeFactory } from "../application/ShapeFactory.js";
import type { Shape } from "../domain/Shape.js";

export class SvgShapeSerializer {
  public constructor(private readonly shapes: ShapeFactory) {}

  public serialize(shape: Shape, depth: number): string {
    const { tag, attributes, text } = this.shapes.toSvg(shape);
    const indent = "  ".repeat(depth);
    const attrs = Object.entries(attributes)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => `${name}="${this.escapeAttribute(String(value))}"`)
      .join(" ");

    if (shape.children.length > 0) {
      const children = shape.children.map((child) => this.serialize(child, depth + 1));
      return `${indent}<${tag} ${attrs}>\n${children.join("\n")}\n${indent}</${tag}>`;
    }
    if (text !== undefined) {
      return `${indent}<${tag} ${attrs}>${this.escapeText(text)}</${tag}>`;
    }
    return `${indent}<${tag} ${attrs}/>`;
  }

  private escapeText(value: string): string {
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }

  private escapeAttribute(value: string): string {
    return this.escapeText(value).replaceAll('"', "&quot;").replaceAll("'", "&apos;");
  }
}
