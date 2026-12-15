import type { Command } from "../EditorCommand.js";
import type { AttributeHandler } from "./AttributeHandler.js";
import type { ShapeProvider } from "./ShapeProvider.js";
import type { TreeDecorator } from "./TreeDecorator.js";

export interface Contribution {
  readonly shapes: ShapeProvider;
  readonly commands: Command;
  readonly decorators: TreeDecorator;
  readonly attributes: AttributeHandler;
}

export type ContributionCategory = keyof Contribution;

export interface PluginContext {
  register<K extends ContributionCategory>(category: K, entry: Contribution[K]): void;
}

export interface Plugin {
  activate(context: PluginContext, options?: unknown): void;
}
