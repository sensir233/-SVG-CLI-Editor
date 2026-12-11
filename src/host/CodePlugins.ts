import type { CodePlugin } from "./PluginLoader.js";
import stats from "../plugins/stats/index.js";
import statsManifest from "../plugins/stats/package.json" with { type: "json" };
import dir from "../plugins/dir/index.js";
import dirManifest from "../plugins/dir/package.json" with { type: "json" };

import box from "../plugins/shape-box/index.js";
import boxManifest from "../plugins/shape-box/package.json" with { type: "json" };

export const codePlugins: readonly CodePlugin[] = [
  { manifest: statsManifest, implementation: stats },
  { manifest: dirManifest, implementation: dir },
  { manifest: boxManifest, implementation: box }
];
