import type { Plugin, PluginContext } from "../../application/plugin-api.js";
import { RectProvider } from "./RectProvider.js";
import { CircleProvider } from "./CircleProvider.js";
import { EllipseProvider } from "./EllipseProvider.js";
import { LineProvider } from "./LineProvider.js";
import { TextProvider } from "./TextProvider.js";
import { GroupProvider } from "./GroupProvider.js";

class BuiltinShapes implements Plugin {
  public activate(context: PluginContext): void {
    for (const shape of [new RectProvider(), new CircleProvider(), new EllipseProvider(), new LineProvider(), new TextProvider(), new GroupProvider()]) {
      context.register("shapes", shape);
    }
  }
}

export default new BuiltinShapes();
