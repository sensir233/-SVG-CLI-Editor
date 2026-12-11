import { DomainError, GroupShape, RectShape, TextShape } from "../../application/plugin-api.js";
import type { Shape } from "../../application/plugin-api.js";

export class BoxShape extends GroupShape {
  public override readonly kind = "box";
  private readonly frame: RectShape;
  private readonly label: TextShape;

  public static frameId(id: string): string {
    return `${id}-rect`;
  }

  public static labelId(id: string): string {
    return `${id}-label`;
  }

  public constructor(id: string, children: readonly Shape[], fill?: string, stroke?: string, strokeWidth?: number) {
    super(id, fill, stroke, strokeWidth);

    const frame = children.find((child) => child.id === BoxShape.frameId(id));
    const label = children.find((child) => child.id === BoxShape.labelId(id));
    if (!(frame instanceof RectShape) || !(label instanceof TextShape)) {
      throw new DomainError("INVALID_STRUCTURE_OPERATION",
        `invalid box ${id}: expected direct rect#${BoxShape.frameId(id)} and text#${BoxShape.labelId(id)}`);
    }
    this.frame = frame;
    this.label = label;

    for (const child of children) {
      this.appendChild(child);
    }
  }

  public setFrameFill(value: string): string {
    this.frame.setAttribute("fill", value);
    return `box#${this.id} fill propagated to ${this.frame.id}`;
  }

  public setLabel(value: string): string {
    this.label.setAttribute("text", value);
    return `box#${this.id} label updated: ${JSON.stringify(this.label.text)}`;
  }

  public override assertCanRemoveChild(child: Shape): void {
    if (child === this.frame || child === this.label) {
      throw new DomainError("INVALID_STRUCTURE_OPERATION",
        `cannot remove required child ${child.id} from box: ${this.id}`);
    }
  }

  public override assertCanUngroup(): void {
    throw new DomainError("INVALID_STRUCTURE_OPERATION", `cannot ungroup composite shape: ${this.id}`);
  }
}
