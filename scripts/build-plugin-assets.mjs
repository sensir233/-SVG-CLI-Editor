import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const project = new URL("../", import.meta.url);
const root = fileURLToPath(project);

function compiledSpecifier(specifier) {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return specifier;
  const target = resolve(root, specifier);
  const fromRoot = relative(root, target).split(sep).join("/");
  // TypeScript mirrors src/ under dist/. Other packages stay where they were.
  if (fromRoot.startsWith("src/")) return "./" + fromRoot.slice(4);
  const path = relative(resolve(root, "dist"), target).split(sep).join("/");
  return path.startsWith("../") ? path : "./" + path;
}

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
  plugin.module = compiledSpecifier(plugin.module);
}
writeFileSync(new URL("dist/plugins.config.json", project), JSON.stringify(config, null, 2) + "\n");
