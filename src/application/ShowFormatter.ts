import type { Shape } from "../domain/Shape.js";
import type { ShapeFactory } from "./ShapeFactory.js";

export class ShowFormatter {
  public constructor(private readonly shapes: ShapeFactory) {}

  public format(shape: Shape, parentLabel: string): string {
    return this.shapes.providerOf(shape).details(shape, parentLabel);
  }
}
