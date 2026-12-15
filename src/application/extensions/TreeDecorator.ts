import type { Shape } from "../../domain/Shape.js";
import type { DocumentSnapshot } from "../history/DocumentSnapshot.js";

export interface TreeDecorationContext {
  readonly current: DocumentSnapshot;
  readonly saved: DocumentSnapshot | undefined;
}

export interface TreeDecorator {
  readonly name: string;
  /** Prepare an annotator once per render. A null node represents the SVG root. */
  prepare(context: TreeDecorationContext): (node: Shape | null) => string | undefined;
}
