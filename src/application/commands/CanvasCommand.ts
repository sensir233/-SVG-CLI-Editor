import { CommandArguments } from "../CommandArguments.js";
import type { CommandContext } from "../CommandContext.js";
import { CommandResult } from "../CommandResult.js";
import type { EditorCommand } from "../EditorCommand.js";

export class CanvasCommand implements EditorCommand {
  public readonly name = "canvas";
  public readonly usage = "canvas [w] [h]";
  public readonly description = "Show or change the canvas dimensions.";
  public readonly category = "readOnly";

  public execute(
    context: CommandContext,
    arguments_: readonly string[]
  ): CommandResult {
    const commandArguments = new CommandArguments(arguments_, this.usage);
    commandArguments.requireRange(0, 2);
    const document = context.requireDocument();

    if (arguments_.length === 0) {
      return new CommandResult(
        `canvas ${document.width}x${document.height}`,
        "none"
      );
    }

    if (arguments_.length !== 2) {
      commandArguments.rejectUsage();
    }

    const width = commandArguments.finiteNumber(0, "width");
    const height = commandArguments.finiteNumber(1, "height");

    if (width === document.width && height === document.height) {
      return new CommandResult(
        `canvas ${width}x${height} unchanged`,
        "none"
      );
    }

    document.setCanvasSize(width, height);
    return new CommandResult(
      `canvas ${document.width}x${document.height} updated`,
      "document"
    );
  }
}
