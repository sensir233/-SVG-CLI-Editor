import type { Plugin, PluginContext } from "../../application/plugin-api.js";
import { BoxTypeLabel } from "./BoxTypeLabel.js";

class BoxTypeLabelPlugin implements Plugin {
  public activate(context: PluginContext): void {
    context.register("decorators", new BoxTypeLabel());
  }
}

export default new BoxTypeLabelPlugin();
