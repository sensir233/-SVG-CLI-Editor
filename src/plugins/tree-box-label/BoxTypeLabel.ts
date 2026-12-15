import type { Shape, TreeDecorator } from "../../application/plugin-api.js";

export class BoxTypeLabel implements TreeDecorator {
  public readonly name = "box-type-label";

  public prepare(): (shape: Shape | null) => string | undefined {
    return (shape) => shape?.kind === "box" && shape.isContainer ? "(box)" : undefined;
  }
}
