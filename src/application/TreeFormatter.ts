import type { Shape } from "../domain/Shape.js";
import type { SvgDocument } from "../domain/SvgDocument.js";
import { ShapeSummaryVisitor } from "./ShapeSummaryVisitor.js";

export class TreeFormatter {
  private readonly summary = new ShapeSummaryVisitor();

  public formatDocument(document: SvgDocument): string {
    const lines = [`svg (${document.width}x${document.height})`];
    this.appendChildren(lines, document.rootChildren, "");
    return lines.join("\n");
  }

  public formatSubtree(shape: Shape): string {
    const lines = [shape.accept(this.summary)];
    this.appendChildren(lines, shape.children, "");
    return lines.join("\n");
  }

  private appendChildren(
    lines: string[],
    children: readonly Shape[],
    prefix: string
  ): void {
    children.forEach((child, index) => {
      const last = index === children.length - 1;
      lines.push(
        `${prefix}${last ? "└── " : "├── "}${child.accept(this.summary)}`
      );
      this.appendChildren(
        lines,
        child.children,
        `${prefix}${last ? "    " : "│   "}`
      );
    });
  }
}
