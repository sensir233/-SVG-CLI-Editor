import type { Shape } from "../domain/Shape.js";
import { ShapeDetailsVisitor } from "./ShapeDetailsVisitor.js";

export class ShowFormatter {
  public format(shape: Shape, parentLabel: string): string {
    return shape.accept(new ShapeDetailsVisitor(parentLabel));
  }
}
