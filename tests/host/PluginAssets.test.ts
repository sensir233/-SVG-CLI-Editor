import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { createEditor } from "../../src/host/createEditor.js";

it("keeps external plugins reachable when moving the config into dist", async () => {
  const root = mkdtempSync(join(tmpdir(), "svg-build-"));
  const project = join(root, "project");
  try {
    for (const directory of ["src/plugins", "dist", "scripts"]) {
      mkdirSync(join(project, directory), { recursive: true });
    }
    copyFileSync("scripts/build-plugin-assets.mjs", join(project, "scripts/build-plugin-assets.mjs"));
    for (const [dir, name] of [["plugins/local sample", "local"], ["../shared", "shared"]] as const) {
      const folder = join(project, dir);
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, "package.json"), JSON.stringify({
        name, type: "module", main: "./index.js", contributes: { commands: [name] }
      }));
      writeFileSync(join(folder, "index.js"), `export default { activate(context, options) {
        context.register("commands", { name: "${name}", category: "readOnly", usage: "", description: "",
          execute() { return { message: options.text, effect: "none" }; }
        });
      } };`);
    }
    const plugins = [
      { module: "./plugins/local sample", options: { text: "one" } },
      { module: "../shared", options: { text: "two" } },
      { module: "./src/plugins/stats", enabled: false },
      { module: "@test/disabled", enabled: false },
      { module: join(root, "absolute"), enabled: false }
    ];
    const input = join(project, "plugins.config.json");
    const output = join(project, "dist/plugins.config.json");
    writeFileSync(input, JSON.stringify({ plugins }));
    execFileSync(process.execPath, ["scripts/build-plugin-assets.mjs"], { cwd: project });
    expect(JSON.parse(readFileSync(output, "utf8")).plugins).toEqual([
      { ...plugins[0], module: "../plugins/local sample" },
      { ...plugins[1], module: "../../shared" },
      { ...plugins[2], module: "./plugins/stats" },
      ...plugins.slice(3)
    ]);
    for (const file of [input, output]) {
      const log: string[] = [];
      const { loader, session } = createEditor(message => log.push(message));
      await loader.loadConfig(file);
      expect(log).toEqual([]);
      expect(session.execute("local", []).message).toBe("one");
      expect(session.execute("shared", []).message).toBe("two");
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
