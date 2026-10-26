import type { SvgReadResult } from "./SvgReadResult.js";

export interface DocumentReader {
  read(path: string): SvgReadResult;
}
