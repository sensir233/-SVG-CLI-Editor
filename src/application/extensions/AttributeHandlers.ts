import type { Shape } from "../../domain/Shape.js";
import { ApplicationError } from "../ApplicationError.js";
import type { ExtensionRegistry } from "./ExtensionRegistry.js";

export class AttributeHandlers {
  public constructor(private readonly extensions: ExtensionRegistry) {}

  public apply(shape: Shape, attribute: string, value: string): string | void {
    const handlers = this.extensions.list("attributes").filter((handler) =>
      handler.handles(shape, attribute)
    );
    if (handlers.length > 1) {
      const names = handlers.map(({ name }) => name).join(", ");
      throw new ApplicationError("INVALID_ARGUMENT",
        `conflicting attribute handlers for ${shape.kind}#${shape.id}.${attribute}: ${names}`);
    }

    const handler = handlers[0];
    if (handler !== undefined) {
      return handler.apply(shape, attribute, value);
    }

    shape.setAttribute(attribute, value);
  }
}
