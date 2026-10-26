import { CommandArguments } from "../CommandArguments.js";
import type { CommandContext } from "../CommandContext.js";
import { CommandResult } from "../CommandResult.js";
import type { EditorCommand } from "../EditorCommand.js";
import { ShowFormatter } from "../ShowFormatter.js";

export class ShowCommand implements EditorCommand {
  public readonly name = "show";
  public readonly usage = "show <id>";
  public readonly description = "Show detailed properties of a shape.";
  public readonly category = "readOnly";

  public constructor(private readonly formatter = new ShowFormatter()) {}

  public execute(
    context: CommandContext,
    arguments_: readonly string[]
  ): CommandResult {
    const commandArguments = new CommandArguments(arguments_, this.usage);
    commandArguments.requireExactCount(1);
    const id = commandArguments.required(0);
    const shape = context.requireShape(id);
    const parent = context.requireDocument().parentOf(id);
    const parentLabel =
      parent === null ? "svg" : `g#${parent?.id ?? "unknown"}`;

    return new CommandResult(this.formatter.format(shape, parentLabel));
  }
}
