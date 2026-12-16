import { readFileSync, statSync } from "node:fs";
import { dirname, extname, isAbsolute, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve as resolveImport } from "import-meta-resolve";
import { ExtensionRegistry } from "../application/extensions/ExtensionRegistry.js";
import type {
  Contribution, ContributionCategory, Plugin, PluginContext
} from "../application/extensions/Plugin.js";

const categories = ["shapes", "commands", "decorators", "attributes"] as const;
const methods = {
  shapes: ["create", "read", "write", "summary", "details"],
  commands: ["execute"],
  decorators: ["prepare"],
  attributes: ["handles", "apply"]
} satisfies Record<ContributionCategory, readonly string[]>;

interface ConfigEntry {
  readonly module: string;
  readonly enabled?: boolean;
  readonly options?: unknown;
}

export interface CodePlugin {
  readonly manifest: unknown;
  readonly implementation: Plugin;
  readonly options?: unknown;
}

export function packagedPlugin(implementation: Plugin, manifestUrl: URL): CodePlugin {
  return { implementation, manifest: JSON.parse(readFileSync(manifestUrl, "utf8")) as unknown };
}

class DuplicateRegistration extends Error {
  public constructor(category: ContributionCategory, name: string) {
    super(`duplicate registration: ${category}/${name}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, " ");
}

function isConfigEntry(value: unknown): value is ConfigEntry {
  return isRecord(value) && typeof value.module === "string" && value.module.trim().length > 0
    && (value.enabled === undefined || typeof value.enabled === "boolean");
}

function contributionNames(value: unknown): Record<ContributionCategory, string[]> | undefined {
  if (value !== undefined && (!isRecord(value) || Object.keys(value).some(
    (key) => !categories.some((category) => category === key)
  ))) {
    return undefined;
  }
  const names = { shapes: [], commands: [], decorators: [], attributes: [] } as Record<
    ContributionCategory, string[]
  >;
  for (const category of categories) {
    const items: unknown = isRecord(value) ? value[category] : undefined;
    if (items === undefined) {
      continue;
    }
    if (!Array.isArray(items) || !items.every((item) => typeof item === "string" && item.length > 0)) {
      return undefined;
    }
    names[category] = [...new Set<string>(items)].sort();
  }
  return names;
}

function assertContribution<K extends ContributionCategory>(category: K, entry: unknown): asserts entry is Contribution[K] {
  if (!categories.includes(category) || !isRecord(entry) ||
    typeof entry.name !== "string" || entry.name.trim().length === 0 ||
    methods[category].some((method) => typeof entry[method] !== "function")) {
    throw new Error(`invalid registration: ${category}`);
  }
  if (category === "commands" && (typeof entry.usage !== "string" ||
    typeof entry.description !== "string" ||
    !["edit", "document", "readOnly", "history"].some((value) => value === entry.category))) {
    throw new Error(`invalid command contract: ${entry.name}`);
  }
  if (category === "shapes" && (typeof entry.svgTag !== "string" ||
    !/^[A-Za-z_][\w.-]*$/.test(entry.svgTag))) {
    throw new Error(`invalid shape SVG tag: ${entry.name}`);
  }
}

// Copy the public contract, not the plugin's mutable state. Methods still run on
// their original instance (including decorators with private save-point data).
function checkedEntry<K extends ContributionCategory>(category: K, entry: Contribution[K]): Contribution[K] {
  const result: Record<string, unknown> = { name: entry.name };
  const fields: string[] = [...methods[category]];
  if (category === "commands") fields.push("usage", "description", "category");
  if (category === "shapes") fields.push("svgTag", "isContainer", "allowUnknownKind", "describeCreation");
  for (const key of fields) {
    const value = Reflect.get(entry, key);
    if (value !== undefined) result[key] = typeof value === "function" ? value.bind(entry) : value;
  }
  assertContribution(category, result);
  return result;
}

export class PluginLoader {
  public constructor(
    private readonly extensions: ExtensionRegistry,
    private readonly print: (message: string) => void
  ) {}

  public activateCode(candidate: CodePlugin): boolean {
    return this.activate(candidate.implementation, candidate.manifest, candidate.options, "<code>");
  }

  public async loadConfig(path: string): Promise<void> {
    const configPath = resolve(path);
    let entries: ConfigEntry[];
    try {
      const config: unknown = JSON.parse(readFileSync(configPath, "utf8"));
      if (!isRecord(config) || !Array.isArray(config.plugins) || !config.plugins.every(isConfigEntry)) {
        throw new Error("invalid configuration");
      }
      entries = config.plugins;
    } catch {
      this.print("error: invalid plugin config");
      return;
    }

    for (const entry of entries) {
      if (entry.enabled !== false) {
        await this.loadModule(entry, configPath);
      }
    }
  }

  private activate(implementation: unknown, manifest: unknown, options: unknown, label: string): boolean {
    const name = isRecord(manifest) && typeof manifest.name === "string" ? manifest.name : label;
    const staged = new Set<string>();
    const pending: { category: ContributionCategory; entry: Contribution[ContributionCategory]; name: string }[] = [];
    let failure: Error | undefined;
    let open = true;

    const register: PluginContext["register"] = <K extends ContributionCategory>(
      category: K, entry: Contribution[K]
    ): void => {
      if (!open) {
        return;
      }

      try {
        assertContribution(category, entry);
        const registeredName = entry.name;
        const key = `${category}/${registeredName}`;
        if (staged.has(key) || this.extensions.get(category, registeredName)) {
          throw new DuplicateRegistration(category, registeredName);
        }
        staged.add(key);
        pending.push({ category, entry, name: registeredName });
      } catch (error) {
        failure ??= error instanceof Error ? error : new Error(String(error));
        throw error;
      }
    };

    try {
      if (!isRecord(implementation) || typeof implementation.activate !== "function") {
        throw new Error("default export must provide activate(context, options)");
      }
      const result: unknown = implementation.activate({ register }, options);
      open = false;
      if (result !== undefined) {
        void Promise.resolve(result).catch(() => {});
        throw new Error("activate must be synchronous and return void");
      }
      if (failure !== undefined) {
        throw failure;
      }
      for (const item of pending) {
        const { category } = item;
        const entry = checkedEntry(category, item.entry);
        if (this.extensions.get(category, entry.name) ||
            (item.name !== entry.name && staged.has(`${category}/${entry.name}`))) {
          throw new DuplicateRegistration(category, entry.name);
        }
        if (item.name !== entry.name) {
          throw new Error(`registration name changed: ${category}/${item.name}`);
        }
        item.entry = entry;
      }
    } catch (error) {
      const reason = failure ?? error;
      this.print(reason instanceof DuplicateRegistration
        ? `error: ${reason.message}`
        : `error: plugin failed to activate: ${name} (${errorMessage(reason)})`);
      return false;
    } finally {
      open = false;
    }

    const declaredRaw = isRecord(manifest) ? manifest.contributes : undefined;
    const declared = contributionNames(declaredRaw);
    const registered = Object.fromEntries(categories.map((category) => [
      category, pending.filter(item => item.category === category).map(item => item.name).sort()
    ]));
    if (declared === undefined || JSON.stringify(declared) !== JSON.stringify(registered)) {
      this.print(`error: plugin manifest mismatch: ${name} (declared: ${JSON.stringify(declared ?? declaredRaw)}, registered: ${JSON.stringify(registered)})`);
      return false;
    }

    for (const { category, entry } of pending) {
      this.extensions.register(category, entry);
    }
    return true;
  }

  private async loadModule(entry: ConfigEntry, configPath: string): Promise<void> {
    const specifier = entry.module;
    let name = specifier;

    try {
      const module = this.resolveModule(specifier, configPath);
      if (module === undefined) {
        this.print(`error: plugin not found: ${specifier}`);
        return;
      }
      const { url, manifest } = module;
      if (isRecord(manifest) && typeof manifest.name === "string") {
        name = manifest.name;
      }
      const namespace = await import(url) as Record<string, unknown>;
      if (!Object.hasOwn(namespace, "default")) {
        this.print(`error: plugin has no default export: ${specifier}`);
        return;
      }

      this.activate(namespace.default, manifest, entry.options, specifier);
    } catch (error) {
      this.print(`error: plugin failed to activate: ${name} (${errorMessage(error)})`);
    }
  }

  private resolveModule(specifier: string, configPath: string): { url: string; manifest: unknown } | undefined {
    if (isAbsolute(specifier) || specifier.startsWith("./") || specifier.startsWith("../")) {
      const requested = resolve(dirname(configPath), specifier);
      const item = statSync(requested, { throwIfNoEntry: false });
      if (item?.isDirectory()) {
        const manifest: unknown = JSON.parse(readFileSync(resolve(requested, "package.json"), "utf8"));
        const main = isRecord(manifest) && typeof manifest.main === "string" ? manifest.main : "./index.js";
        const entry = this.existingEntry(resolve(requested, main));
        if (entry === undefined) {
          throw new Error(`package entry not found: ${main}`);
        }
        return { url: pathToFileURL(entry).href, manifest };
      }

      const entry = this.existingEntry(requested);
      return entry === undefined ? undefined
        : { url: pathToFileURL(entry).href, manifest: this.findManifest(dirname(entry)) };
    }

    let url: string;
    try {
      url = resolveImport(specifier, pathToFileURL(configPath).href);
    } catch (error) {
      if (isRecord(error) && error.code === "ERR_MODULE_NOT_FOUND") {
        return undefined;
      }
      throw error;
    }
    if (!url.startsWith("file:")) {
      throw new Error("plugin must resolve to a file");
    }
    const path = fileURLToPath(url);
    return { url, manifest: this.findManifest(dirname(path)) };
  }

  private existingEntry(path: string): string | undefined {
    if (statSync(path, { throwIfNoEntry: false })?.isFile()) {
      return path;
    }
    if (extname(path) === ".js") {
      const source = path.slice(0, -3) + ".ts";
      if (statSync(source, { throwIfNoEntry: false })?.isFile()) {
        return source;
      }
    }
    return undefined;
  }

  private findManifest(start: string): unknown {
    let directory = start;
    while (true) {
      const path = resolve(directory, "package.json");
      if (statSync(path, { throwIfNoEntry: false })?.isFile()) {
        const manifest: unknown = JSON.parse(readFileSync(path, "utf8"));
        if (isRecord(manifest) && typeof manifest.name === "string") {
          return manifest;
        }
      }
      const parent = dirname(directory);
      if (parent === directory) {
        return undefined;
      }
      directory = parent;
    }
  }
}
