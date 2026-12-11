import { ExtensionRegistry } from "./extensions/ExtensionRegistry.js";
import { ApplicationError } from "./ApplicationError.js";
import type { EditorCommand } from "./EditorCommand.js";

export class CommandRegistry {
  public constructor(private readonly extensions = new ExtensionRegistry()) {}

  public register(command: EditorCommand): void {
    if (this.extensions.get("commands", command.name) !== undefined) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `duplicate command registration: ${command.name}`
      );
    }

    this.extensions.register("commands", command);
  }

  public resolve(name: string): EditorCommand {
    const command = this.extensions.get("commands", name);

    if (command === undefined) {
      throw new ApplicationError(
        "UNKNOWN_COMMAND",
        `unknown command: ${name}`
      );
    }

    return command;
  }

  public list(): readonly EditorCommand[] {
    return this.extensions.list("commands");
  }
}
