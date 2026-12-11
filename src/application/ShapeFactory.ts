import { ApplicationError } from "./ApplicationError.js";
import type { ExtensionRegistry } from "./extensions/ExtensionRegistry.js";
import type { ShapeProvider, ShapeState } from "./extensions/ShapeProvider.js";
import type { ShapeSnapshot } from "./history/ShapeSnapshot.js";
import type { Shape } from "../domain/Shape.js";

export class ShapeFactory {
  public constructor(private readonly extensions: ExtensionRegistry) {}

  public create(type: string, id: string, parameters: readonly string[]): Shape {
    const provider = this.extensions.get("shapes", type);
    if (provider === undefined) {
      throw new ApplicationError("UNKNOWN_SHAPE_TYPE",
        `unknown shape type: ${type} (is the plugin loaded?)`);
    }
    return this.checkShape(provider, id, provider.create(id, parameters));
  }

  public createFromSvg(
    tag: string,
    id: string,
    attributes: ReadonlyMap<string, string>,
    text = "",
    children: readonly (() => Shape)[] = []
  ): Shape {
    const marker = attributes.get("data-kind");
    const marked = marker === undefined ? undefined : this.extensions.get("shapes", marker);
    const provider = marked?.svgTag === tag && marked.name !== tag ? marked
      : this.extensions.get("shapes", tag);
    if (provider === undefined || provider.svgTag !== tag) {
      throw new ApplicationError("INVALID_ARGUMENT", `unknown SVG element: ${tag}`);
    }

    const values = new Map(attributes);
    if (provider.name !== tag || provider.allowUnknownKind) {
      values.delete("data-kind");
    }
    if (!provider.isContainer && children.length > 0) {
      throw new ApplicationError("INVALID_ARGUMENT", `unsupported child element in <${tag}>`);
    }
    return this.checkShape(provider, id, provider.read({
      id, attributes: values, text, children: children.map((build) => build())
    }));
  }

  public providerOf(shape: Shape): ShapeProvider {
    const provider = this.extensions.get("shapes", shape.kind);
    if (provider === undefined) {
      throw new ApplicationError("UNKNOWN_SHAPE_TYPE", `unknown shape type: ${shape.kind}`);
    }
    return provider;
  }

  public capture(shape: Shape): ShapeSnapshot {
    const state = this.providerOf(shape).write(shape);
    const attributes = Object.freeze(Object.fromEntries(
      Object.entries(state.attributes).flatMap(([key, value]) =>
        value === undefined ? [] : [[key, String(value)]]
      )
    ));
    return Object.freeze({
      kind: shape.kind,
      id: shape.id,
      attributes,
      ...(state.text === undefined ? {} : { text: state.text }),
      children: Object.freeze(shape.children.map((child) => this.capture(child)))
    });
  }

  public restore(snapshot: ShapeSnapshot): Shape {
    const provider = this.extensions.get("shapes", snapshot.kind);
    if (provider === undefined) {
      throw new ApplicationError("INVALID_SNAPSHOT", `unknown snapshot shape type: ${snapshot.kind}`);
    }
    const shape = provider.read({
      id: snapshot.id,
      attributes: new Map(Object.entries(snapshot.attributes)),
      text: snapshot.text ?? "",
      children: snapshot.children.map((child) => this.restore(child))
    });
    return this.checkShape(provider, snapshot.id, shape);
  }

  public toSvg(shape: Shape): ShapeState & { readonly tag: string } {
    const provider = this.providerOf(shape);
    const state = provider.write(shape);
    return {
      ...state,
      tag: provider.svgTag,
      attributes: {
        id: shape.id,
        ...(provider.svgTag === provider.name ? {} : { "data-kind": provider.name }),
        ...state.attributes
      }
    };
  }

  private checkShape(provider: ShapeProvider, id: string, shape: Shape): Shape {
    if (shape.kind !== provider.name || shape.id !== id || shape.isContainer !== Boolean(provider.isContainer)) {
      throw new ApplicationError("INVALID_ARGUMENT", `invalid shape returned by provider: ${provider.name}`);
    }
    return shape;
  }
}
