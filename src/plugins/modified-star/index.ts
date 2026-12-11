import type { Plugin, PluginContext } from "../../application/plugin-api.js";
import { ModifiedStar } from "./ModifiedStar.js";

class ModifiedStarPlugin implements Plugin {
  public activate(context: PluginContext): void {
    context.register("decorators", new ModifiedStar());
  }
}

export default new ModifiedStarPlugin();
