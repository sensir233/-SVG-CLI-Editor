export interface DirectoryEntry {
  readonly name: string;
  readonly directory: boolean;
}

export interface DirectoryAccess {
  currentDirectory(): string;
  list(path: string): readonly DirectoryEntry[];
}
