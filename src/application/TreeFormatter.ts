import type { Shape } from "../domain/Shape.js";
import type { SvgDocument } from "../domain/SvgDocument.js";
import type { ExtensionRegistry } from "./extensions/ExtensionRegistry.js";
import type { DocumentSnapshot } from "./history/DocumentSnapshot.js";
import type { DocumentSnapshotter } from "./history/DocumentSnapshotter.js";
import type { ShapeFactory } from "./ShapeFactory.js";

type RenderRow = (shape: Shape | null) => string;

export class TreeFormatter {
  public constructor(
    private readonly shapes: ShapeFactory,
    private readonly extensions: ExtensionRegistry,
    private readonly snapshotter: DocumentSnapshotter
  ) {}

  public format(document: SvgDocument, saved: DocumentSnapshot | undefined, root: Shape | null): string {
    const decorators = this.extensions.list("decorators");
    const context = decorators.length > 0
      ? { current: this.snapshotter.capture(document), saved }
      : undefined;
    const annotate = context === undefined ? [] : decorators.map((item) => item.prepare(context));
    const renderRow: RenderRow = (shape) => {
      const base = shape === null ? `svg (${document.width}x${document.height})`
        : this.shapes.providerOf(shape).summary(shape);
      const labels = annotate.map((decorate) => decorate(shape)).filter(Boolean);
      return [base, ...labels].join(" ");
    };
    const lines = [renderRow(root)];
    this.appendChildren(lines, root === null ? document.rootChildren : root.children, "", renderRow);
    return lines.join("\n");
  }

  private appendChildren(
    lines: string[],
    children: readonly Shape[],
    prefix: string,
    renderRow: RenderRow
  ): void {
    children.forEach((child, index) => {
      const last = index === children.length - 1;
      lines.push(`${prefix}${last ? "└── " : "├── "}${renderRow(child)}`);
      this.appendChildren(lines, child.children, `${prefix}${last ? "    " : "│   "}`, renderRow);
    });
  }
}
