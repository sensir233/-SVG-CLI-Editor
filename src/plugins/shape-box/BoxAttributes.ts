import { ApplicationError } from "../../application/plugin-api.js";
import type { AttributeHandler, Shape } from "../../application/plugin-api.js";
import { BoxShape } from "./BoxShape.js";

export class BoxAttributes implements AttributeHandler {
  public readonly name = "box-attributes";

  public handles(shape: Shape, attribute: string): boolean {
    return shape instanceof BoxShape && (attribute === "fill" || attribute === "label");
  }

  public apply(shape: Shape, attribute: string, value: string): string {
    if (!(shape instanceof BoxShape) || !this.handles(shape, attribute)) {
      throw new ApplicationError("INVALID_ARGUMENT", `unsupported box attribute: ${attribute}`);
    }
    return attribute === "fill" ? shape.setFrameFill(value) : shape.setLabel(value);
  }
}
