import { DomainError, GroupShape, RectShape, TextShape } from "../../application/plugin-api.js";
import type { Shape } from "../../application/plugin-api.js";

export const BOX_KIND = "box";

export class BoxShape extends GroupShape {
  public override readonly kind = BOX_KIND;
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

    // A provider may also restore a detached snapshot, without the SVG reader's ID check.
    const direct = new Map<string, Shape>();
    for (const child of children) {
      if (child.id === id || direct.has(child.id)) {
        throw new DomainError("DUPLICATE_ID", `id already exists: ${child.id}`);
      }
      direct.set(child.id, child);
    }
    const frame = direct.get(BoxShape.frameId(id));
    const label = direct.get(BoxShape.labelId(id));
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
