import { CommandArguments } from "../CommandArguments.js";
import type { CommandContext } from "../CommandContext.js";
import { CommandResult } from "../CommandResult.js";
import type { EditorCommand } from "../EditorCommand.js";
import type { AttributeHandlers } from "../extensions/AttributeHandlers.js";

export class SetAttributeCommand implements EditorCommand {
  public readonly name = "set";
  public readonly usage = "set <id> <attribute> <value>";
  public readonly description = "Set an allowed shape attribute.";
  public readonly category = "edit";

  public constructor(private readonly handlers: AttributeHandlers) {}

  public execute(
    context: CommandContext,
    arguments_: readonly string[]
  ): CommandResult {
    const commandArguments = new CommandArguments(arguments_, this.usage);
    commandArguments.requireExactCount(3);
    const id = commandArguments.required(0);
    const attribute = commandArguments.required(1);
    const value = commandArguments.required(2);

    const shape = context.requireShape(id);
    const feedback = this.handlers.apply(shape, attribute, value);
    return new CommandResult(
      feedback ?? `${shape.kind}#${id} updated: ${attribute}="${value}"`
    );
  }
}
