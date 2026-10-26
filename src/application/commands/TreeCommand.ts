import { CommandArguments } from "../CommandArguments.js";
import type { CommandContext } from "../CommandContext.js";
import { CommandResult } from "../CommandResult.js";
import type { EditorCommand } from "../EditorCommand.js";
import { TreeFormatter } from "../TreeFormatter.js";

export class TreeCommand implements EditorCommand {
  public readonly name = "tree";
  public readonly usage = "tree [id]";
  public readonly description = "Show the document or subtree structure.";
  public readonly category = "readOnly";

  public constructor(private readonly formatter = new TreeFormatter()) {}

  public execute(
    context: CommandContext,
    arguments_: readonly string[]
  ): CommandResult {
    const commandArguments = new CommandArguments(arguments_, this.usage);
    commandArguments.requireRange(0, 1);
    const id = commandArguments.optional(0);

    if (id === undefined) {
      return new CommandResult(
        this.formatter.formatDocument(context.requireDocument())
      );
    }

    return new CommandResult(
      this.formatter.formatSubtree(context.requireShape(id))
    );
  }
}
