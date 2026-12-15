import { packagedPlugin } from "./PluginLoader.js";
import stats from "../plugins/stats/index.js";
import dir from "../plugins/dir/index.js";
import box from "../plugins/shape-box/index.js";
import star from "../plugins/modified-star/index.js";

export const codePlugins = [
  packagedPlugin(stats, new URL("../plugins/stats/package.json", import.meta.url)),
  packagedPlugin(dir, new URL("../plugins/dir/package.json", import.meta.url)),
  packagedPlugin(box, new URL("../plugins/shape-box/package.json", import.meta.url)),
  packagedPlugin(star, new URL("../plugins/modified-star/package.json", import.meta.url))
];
