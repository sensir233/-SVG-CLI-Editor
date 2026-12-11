import type { GroupShape } from "../domain/shapes/GroupShape.js";
import type { Shape } from "../domain/Shape.js";
import type { SvgDocument } from "../domain/SvgDocument.js";

import type { DocumentSnapshot } from "./history/DocumentSnapshot.js";

export interface CommandContext {
  readonly savedDocument: DocumentSnapshot | undefined;
  readonly document: SvgDocument | undefined;
  readonly loadedPath: string | undefined;
  setDocument(document: SvgDocument): void;
  setLoadedPath(path: string | undefined): void;
  requireDocument(): SvgDocument;
  requireShape(id: string): Shape;
  requireContainer(id: string): GroupShape;
  undo(): void;
  redo(): void;
}
