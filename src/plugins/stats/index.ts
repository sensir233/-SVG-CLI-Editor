import type { Plugin, PluginContext } from "../../application/plugin-api.js";
import { StatsCommand } from "./StatsCommand.js";

class StatsPlugin implements Plugin {
  public activate(context: PluginContext): void {
    context.register("commands", new StatsCommand());
  }
}

export default new StatsPlugin();
