import type { Shape } from "../../domain/Shape.js";

export interface AttributeHandler {
  readonly name: string;
  /** Inspect only. The host queries every handler before applying any change. */
  handles(shape: Shape, attribute: string): boolean;
  /** Apply synchronously within the set transaction. May return the command feedback. */
  apply(shape: Shape, attribute: string, value: string): string | void;
}
