import type { Plugin, PluginContext } from "../../application/plugin-api.js";
import { DirCommand } from "./DirCommand.js";
import type { DirectoryAccess } from "./DirectoryAccess.js";
import { NodeDirectoryAccess } from "./NodeDirectoryAccess.js";

export class DirPlugin implements Plugin {
  public constructor(private readonly access: DirectoryAccess = new NodeDirectoryAccess()) {}

  public activate(context: PluginContext): void {
    context.register("commands", new DirCommand(this.access));
  }
}

export default new DirPlugin();
