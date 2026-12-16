import { ApplicationError, CommandArguments, CommandResult } from "../../application/plugin-api.js";
import type { Command, CommandContext } from "../../application/plugin-api.js";
import type { DirectoryAccess, DirectoryEntry } from "./DirectoryAccess.js";

export class DirCommand implements Command {
  public readonly name = "dir";
  public readonly usage = "dir";
  public readonly description = "List direct entries in the current working directory.";
  public readonly category = "readOnly";

  public constructor(private readonly access: DirectoryAccess) {}

  public execute(_context: CommandContext, parameters: readonly string[]): CommandResult {
    new CommandArguments(parameters, this.usage).requireExactCount(0);

    let path = ".";
    let entries: readonly DirectoryEntry[];
    try {
      path = this.access.currentDirectory();
      entries = this.access.list(path);
    } catch {
      throw new ApplicationError("INVALID_ARGUMENT", `cannot read directory: ${path}`);
    }

    const visible = entries.filter(({ name }) => name !== "." && name !== "..");
    visible.sort((left, right) => {
      if (left.directory !== right.directory) {
        return left.directory ? -1 : 1;
      }
      if (left.name === right.name) {
        return 0;
      }
      return left.name < right.name ? -1 : 1;
    });
    const lines = visible.map(({ name, directory }) => {
      const displayName = name.replaceAll("\r", "\\r").replaceAll("\n", "\\n");
      return `${directory ? "[DIR]" : "[FILE]"}  ${displayName}`;
    });
    return new CommandResult(lines.length === 0 ? "(empty directory)" : lines.join("\n"));
  }
}
