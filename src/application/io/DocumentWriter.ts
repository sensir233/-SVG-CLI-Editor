import type { SvgDocument } from "../../domain/SvgDocument.js";

export interface DocumentWriter {
  write(document: SvgDocument, path: string): void;
}
