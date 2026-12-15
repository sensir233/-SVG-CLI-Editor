import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const project = new URL("../", import.meta.url);

function copyManifests(source, target) {
  for (const child of readdirSync(source, { withFileTypes: true })) {
    if (child.isDirectory()) {
      copyManifests(new URL(child.name + "/", source), new URL(child.name + "/", target));
    } else if (child.name === "package.json") {
      mkdirSync(target, { recursive: true });
      copyFileSync(new URL(child.name, source), new URL(child.name, target));
    }
  }
}

copyManifests(new URL("src/plugins/", project), new URL("dist/plugins/", project));
const config = JSON.parse(readFileSync(new URL("plugins.config.json", project), "utf8"));
for (const plugin of config.plugins) {
  if (plugin.module.startsWith("./src/")) {
    plugin.module = "./" + plugin.module.slice("./src/".length);
  }
}
writeFileSync(new URL("dist/plugins.config.json", project), JSON.stringify(config, null, 2) + "\n");
