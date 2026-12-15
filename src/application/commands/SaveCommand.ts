import { ApplicationError } from "../ApplicationError.js";
import { CommandArguments } from "../CommandArguments.js";
import type { CommandContext } from "../CommandContext.js";
import { CommandResult } from "../CommandResult.js";
import type { EditorCommand } from "../EditorCommand.js";
import type { DocumentWriter } from "../io/DocumentWriter.js";

export class SaveCommand implements EditorCommand {
  public readonly name = "save";
  public readonly usage = "save [file.svg]";
  public readonly description = "Save the current SVG document.";
  public readonly category = "document";

  public constructor(private readonly writer: DocumentWriter) {}

  public execute(
    context: CommandContext,
    arguments_: readonly string[]
  ): CommandResult {
    const commandArguments = new CommandArguments(arguments_, this.usage);
    commandArguments.requireRange(0, 1);
    const document = context.requireDocument();
    const path = commandArguments.optional(0) ?? context.loadedPath;

    if (path === undefined) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        "cannot save: no source path; provide a file name"
      );
    }

    this.writer.write(document, path);
    return new CommandResult(
      `saved to ${path} (${document.shapeCount} elements)`,
      "document",
      true
    );
  }
}
