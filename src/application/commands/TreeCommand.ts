import { CommandArguments } from "../CommandArguments.js";
import type { CommandContext } from "../CommandContext.js";
import { CommandResult } from "../CommandResult.js";
import type { EditorCommand } from "../EditorCommand.js";
import type { TreeFormatter } from "../TreeFormatter.js";

export class TreeCommand implements EditorCommand {
  public readonly name = "tree";
  public readonly usage = "tree [id]";
  public readonly description = "Show the document or subtree structure.";
  public readonly category = "readOnly";

  public constructor(private readonly formatter: TreeFormatter) {}

  public execute(
    context: CommandContext,
    arguments_: readonly string[]
  ): CommandResult {
    const commandArguments = new CommandArguments(arguments_, this.usage);
    commandArguments.requireRange(0, 1);
    const id = commandArguments.optional(0);

    const document = context.requireDocument();
    const root = id === undefined ? null : context.requireShape(id);
    return new CommandResult(this.formatter.format(document, context.savedDocument, root));
  }
}
