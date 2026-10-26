import type { CircleShape } from "../domain/shapes/CircleShape.js";
import type { EllipseShape } from "../domain/shapes/EllipseShape.js";
import type { GroupShape } from "../domain/shapes/GroupShape.js";
import type { LineShape } from "../domain/shapes/LineShape.js";
import type { RectShape } from "../domain/shapes/RectShape.js";
import type { StyledShape } from "../domain/shapes/StyledShape.js";
import type { TextShape } from "../domain/shapes/TextShape.js";
import type { ShapeVisitor } from "../domain/ShapeVisitor.js";

export class ShapeDetailsVisitor implements ShapeVisitor<string> {
  public constructor(private readonly parentLabel: string) {}

  public visitRect(shape: RectShape): string {
    return this.format(
      "rect",
      shape,
      `  x=${shape.x} y=${shape.y} width=${shape.width} height=${shape.height}`,
      shape
    );
  }

  public visitCircle(shape: CircleShape): string {
    return this.format(
      "circle",
      shape,
      `  cx=${shape.cx} cy=${shape.cy} r=${shape.r}`,
      shape
    );
  }

  public visitEllipse(shape: EllipseShape): string {
    return this.format(
      "ellipse",
      shape,
      `  cx=${shape.cx} cy=${shape.cy} rx=${shape.rx} ry=${shape.ry}`,
      shape
    );
  }

  public visitLine(shape: LineShape): string {
    return this.format(
      "line",
      shape,
      `  x1=${shape.x1} y1=${shape.y1} x2=${shape.x2} y2=${shape.y2}`,
      shape
    );
  }

  public visitText(shape: TextShape): string {
    return this.format(
      "text",
      shape,
      `  x=${shape.x} y=${shape.y}\n  text=${JSON.stringify(shape.text)}`,
      shape
    );
  }

  public visitGroup(shape: GroupShape): string {
    return this.format("g", shape, undefined, shape);
  }

  private format(
    type: string,
    shape: StyledShape,
    geometry: string | undefined,
    styled: StyledShape
  ): string {
    const lines = [
      `${type}#${shape.id}  parent=${this.parentLabel}`
    ];

    if (geometry !== undefined) {
      lines.push(geometry);
    }

    if (styled.fill !== undefined) {
      lines.push(`  fill=${styled.fill}`);
    }

    if (styled.stroke !== undefined) {
      lines.push(`  stroke=${styled.stroke}`);
    }

    if (styled.strokeWidth !== undefined) {
      lines.push(`  stroke-width=${styled.strokeWidth}`);
    }

    return lines.join("\n");
  }
}
