import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createEditor } from "../../src/host/createEditor.js";
import type { Command, PluginContext } from "../../src/application/plugin-api.js";
import { CommandResult } from "../../src/application/CommandResult.js";

const directories: string[] = [];

function fixturePath(): string {
  const path = mkdtempSync(join(tmpdir(), "svg-plugin-loader-"));
  directories.push(path);
  return path;
}

function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, "utf8");
}

function plugin(root: string, path: string, name: string, declared: unknown, code: string): void {
  write(join(root, path, "package.json"), JSON.stringify({
    name, type: "module", exports: { import: "./index.js" }, contributes: declared
  }));
  write(join(root, path, "index.js"), code);
}

function command(name: string): Command {
  return {
    name, usage: name, description: name, category: "readOnly",
    execute: () => new CommandResult(name)
  };
}

function commandCode(name: string): string {
  return `context.register("commands", {
    name: "${name}", usage: "${name}", description: "plugin command", category: "readOnly",
    execute() { return { message: options?.message ?? "${name}", effect: "none" }; }
  });`;
}

function activate(code: string): string {
  return `export default { activate(context, options) { ${code} } };`;
}

afterEach(() => {
  for (const path of directories.splice(0)) {
    rmSync(path, { recursive: true, force: true });
  }
});

describe("PluginLoader", () => {
  it("rejects a staged rename to help without publishing earlier contributions", () => {
    const log: string[] = [];
    const { loader, session } = createEditor(message => log.push(message));
    const help = session.execute("help", []).message;
    const item = { ...command("temporary") };
    expect(loader.activateCode({
      manifest: { name: "rename", contributes: { commands: ["first", "help"] } },
      implementation: { activate(context) {
        context.register("commands", command("first"));
        context.register("commands", item);
        item.name = "help";
      } }
    })).toBe(false);
    expect(log).toEqual(["error: duplicate registration: commands/help"]);
    expect(session.execute("help", []).message).toBe(help);
    for (const name of ["first", "temporary"]) {
      expect(() => session.execute(name, [])).toThrow("unknown command");
    }
  });

  it("validates the contract again before publishing any of the staged entries", () => {
    const log: string[] = [];
    const { loader, session } = createEditor(message => log.push(message));
    const item = command("broken");
    expect(loader.activateCode({
      manifest: { name: "bad", contributes: { commands: ["first", "broken"] } },
      implementation: { activate(context) {
        context.register("commands", command("first"));
        context.register("commands", item);
        Object.assign(item, { execute: null });
      } }
    })).toBe(false);
    expect(log).toEqual(["error: plugin failed to activate: bad (invalid registration: commands)"]);
    expect(() => session.execute("first", [])).toThrow("unknown command");
  });

  it("preserves built-ins, rejects all four module failures, and continues in config order", async () => {
    const root = fixturePath();
    const log: string[] = [];
    const editor = createEditor((message) => log.push(message));
    plugin(root, "first", "first", { commands: ["first"] }, activate(commandCode("first")));
    plugin(root, "no-default", "no-default", {}, "export const version = 1;");
    plugin(root, "mismatch", "mismatch", { commands: ["declared"] }, activate(commandCode("staged")));
    plugin(root, "throws", "throws", { commands: ["temp"] }, activate(commandCode("temp") + 'throw new Error("activation failed");'));
    plugin(root, "jserror", "jserror", {}, 'import "./absent-dependency.js"; export default {};');
    plugin(root, "node_modules/@local/last", "@local/last", { commands: ["last"] }, activate(commandCode("last")));
    const configPath = join(root, "plugins.config.json");
    write(configPath, JSON.stringify({ plugins: [
      { module: "./first" },
      { module: "./missing" },
      { module: "absent-package" },
      { module: "./no-default" },
      { module: "./mismatch" },
      { module: "./throws" },
      { module: "./jserror" },
      { module: "./also-missing", enabled: false },
      { module: "@local/last", options: { message: "custom message" } }
    ] }));

    await editor.loader.loadConfig(configPath);

    expect(log).toHaveLength(6);
    expect(log[0]).toBe("error: plugin not found: ./missing");
    expect(log[1]).toBe("error: plugin not found: absent-package");
    expect(log[2]).toBe("error: plugin has no default export: ./no-default");
    expect(log[3]).toMatch(/^error: plugin manifest mismatch: mismatch \(declared: .*declared.*registered: .*staged/);
    expect(log[4]).toBe("error: plugin failed to activate: throws (activation failed)");
    expect(log[5]).toMatch(/^error: plugin failed to activate: jserror .*absent-dependency/);
    expect(editor.registry.list().map(({ name }) => name).slice(-2)).toEqual(["first", "last"]);
    expect(editor.session.execute("last", []).message).toBe("custom message");
    for (const name of ["staged", "temp"]) {
      expect(() => editor.session.execute(name, [])).toThrow(`unknown command: ${name}`);
    }
    expect(editor.session.execute("init", []).message).toBe("canvas 800x600 created");
  });

  it("rolls back every staged category on duplicate, including a caught registration error", () => {
    const log: string[] = [];
    const editor = createEditor((message) => log.push(message));
    const activate = (context: PluginContext): void => {
      context.register("commands", command("unpublished"));
      context.register("decorators", { name: "tag", prepare: () => () => "unpublished" });
      try {
        context.register("commands", command("help"));
      } catch {
        // Catching a registration error cannot commit any staged contributions.
      }
    };

    expect(editor.loader.activateCode({
      manifest: { name: "duplicate", contributes: { commands: ["unpublished"], decorators: ["tag"] } },
      implementation: { activate }
    })).toBe(false);
    expect(log).toEqual(["error: duplicate registration: commands/help"]);
    expect(() => editor.session.execute("unpublished", [])).toThrow("unknown command: unpublished");
    editor.session.execute("init", []);
    expect(editor.session.execute("tree", []).message).toBe("svg (800x600)");
  });

  it("applies the same duplicate and manifest checks to config and code", async () => {
    const root = fixturePath();
    plugin(root, "dupe", "dupe", { commands: ["pending", "help"] }, activate(commandCode("pending") + commandCode("help")));
    const config = join(root, "settings.json");
    write(config, '{"plugins":[{"module":"./dupe"}]}');
    const log: string[] = [];
    const editor = createEditor((message) => log.push(message));
    await editor.loader.loadConfig(config);
    expect(editor.loader.activateCode({
      manifest: { name: "code-mismatch", contributes: { attributes: ["missing"] } },
      implementation: { activate() {} }
    })).toBe(false);
    expect(log[0]).toBe("error: duplicate registration: commands/help");
    expect(log[1]).toMatch(/^error: plugin manifest mismatch: code-mismatch/);
    expect(() => editor.session.execute("pending", [])).toThrow("unknown command: pending");
  });

  it.each(['{', '{"plugins":[{"module":42}]}', '{"plugins":[{"module":"./x","enabled":1}]}'])(
    "starts with built-ins after invalid config %s", async (json) => {
      const path = join(fixturePath(), "bad.json");
      write(path, json);
      const log: string[] = [];
      const editor = createEditor((message) => log.push(message));
      await editor.loader.loadConfig(path);
      expect(log).toEqual(["error: invalid plugin config"]);
      expect(editor.session.execute("help", []).message).toContain("create <type>");
    }
  );
});
