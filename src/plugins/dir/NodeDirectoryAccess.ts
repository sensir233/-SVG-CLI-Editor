import { readdirSync } from "node:fs";
import type { DirectoryAccess, DirectoryEntry } from "./DirectoryAccess.js";

export class NodeDirectoryAccess implements DirectoryAccess {
  public currentDirectory(): string {
    return process.cwd();
  }

  public list(path: string): readonly DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      directory: entry.isDirectory()
    }));
  }
}
