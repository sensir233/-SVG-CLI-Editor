import type { CircleShape } from "../domain/shapes/CircleShape.js";
import type { EllipseShape } from "../domain/shapes/EllipseShape.js";
import type { GroupShape } from "../domain/shapes/GroupShape.js";
import type { LineShape } from "../domain/shapes/LineShape.js";
import type { RectShape } from "../domain/shapes/RectShape.js";
import type { StyledShape } from "../domain/shapes/StyledShape.js";
import type { TextShape } from "../domain/shapes/TextShape.js";
import type { ShapeVisitor } from "../domain/ShapeVisitor.js";

export class ShapeSummaryVisitor implements ShapeVisitor<string> {
  public visitRect(shape: RectShape): string {
    return `rect#${shape.id}  x=${shape.x} y=${shape.y} w=${shape.width} h=${shape.height}${this.styleSuffix(shape)}`;
  }

  public visitCircle(shape: CircleShape): string {
    return `circle#${shape.id}  cx=${shape.cx} cy=${shape.cy} r=${shape.r}${this.styleSuffix(shape)}`;
  }

  public visitEllipse(shape: EllipseShape): string {
    return `ellipse#${shape.id}  cx=${shape.cx} cy=${shape.cy} rx=${shape.rx} ry=${shape.ry}${this.styleSuffix(shape)}`;
  }

  public visitLine(shape: LineShape): string {
    return `line#${shape.id}  (${shape.x1},${shape.y1}) -> (${shape.x2},${shape.y2})${this.styleSuffix(shape)}`;
  }

  public visitText(shape: TextShape): string {
    return `text#${shape.id}  (${shape.x},${shape.y}) ${JSON.stringify(shape.text)}${this.styleSuffix(shape)}`;
  }

  public visitGroup(shape: GroupShape): string {
    return `g#${shape.id}${this.styleSuffix(shape)}`;
  }

  private styleSuffix(shape: StyledShape): string {
    const parts: string[] = [];

    if (shape.fill !== undefined) {
      parts.push(`fill=${shape.fill}`);
    }

    if (shape.stroke !== undefined) {
      parts.push(`stroke=${shape.stroke}`);
    }

    if (shape.strokeWidth !== undefined) {
      parts.push(`stroke-width=${shape.strokeWidth}`);
    }

    return parts.length === 0 ? "" : `  ${parts.join(" ")}`;
  }
}
