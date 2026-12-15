import { CommandArguments } from "../CommandArguments.js";
import type { CommandContext } from "../CommandContext.js";
import { CommandResult } from "../CommandResult.js";
import type { EditorCommand } from "../EditorCommand.js";
import type { DocumentReader } from "../io/DocumentReader.js";

export class ReadCommand implements EditorCommand {
  public readonly name = "read";
  public readonly usage = "read <file.svg>";
  public readonly description = "Read an SVG document from a file.";
  public readonly category = "document";

  public constructor(private readonly reader: DocumentReader) {}

  public execute(
    context: CommandContext,
    arguments_: readonly string[]
  ): CommandResult {
    const commandArguments = new CommandArguments(arguments_, this.usage);
    commandArguments.requireExactCount(1);
    const path = commandArguments.required(0);
    const result = this.reader.read(path);

    context.setDocument(result.document);
    context.setLoadedPath(path);
    const lines = [
      ...result.warnings,
      `read ${path} (${result.document.shapeCount} elements)`
    ];

    return new CommandResult(lines.join("\n"), "document", true);
  }
}
