import { ApplicationError } from "../../application/plugin-api.js";
import type { Plugin, PluginContext } from "../../application/plugin-api.js";
import { BoxAttributes } from "./BoxAttributes.js";
import { BoxProvider } from "./BoxProvider.js";
import { BoxTypeLabel } from "./BoxTypeLabel.js";

export { BOX_KIND, BoxShape } from "./BoxShape.js";

class BoxPlugin implements Plugin {
  public activate(context: PluginContext, options?: unknown): void {
    let fill: string | undefined;
    if (options !== undefined) {
      if (typeof options !== "object" || options === null || Array.isArray(options)) {
        throw new ApplicationError("INVALID_ARGUMENT", "box options must be an object");
      }
      if ("fill" in options) {
        if (typeof options.fill !== "string") {
          throw new ApplicationError("INVALID_ARGUMENT", "box fill option must be a string");
        }
        fill = options.fill;
      }
    }
    context.register("shapes", new BoxProvider(fill));
    context.register("attributes", new BoxAttributes());
    context.register("decorators", new BoxTypeLabel());
  }
}

export default new BoxPlugin();
