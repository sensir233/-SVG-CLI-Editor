import type { Contribution, ContributionCategory, PluginContext } from "./Plugin.js";

export class ExtensionRegistry implements PluginContext {
  private readonly entries: { [K in ContributionCategory]: Map<string, Contribution[K]> } = {
    shapes: new Map(),
    commands: new Map(),
    decorators: new Map(),
    attributes: new Map()
  };

  public register<K extends ContributionCategory>(category: K, entry: Contribution[K]): void {
    this.entries[category].set(entry.name, entry);
  }

  public get<K extends ContributionCategory>(category: K, name: string): Contribution[K] | undefined {
    return this.entries[category].get(name);
  }

  public list<K extends ContributionCategory>(category: K): readonly Contribution[K][] {
    return [...this.entries[category].values()];
  }
}
