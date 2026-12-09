import type { Context } from "@deepseek-ai/cordis";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { validateSvg } from "./core/validateSvg.js";

export const name = "dsh-svg-validate";
export const inject = ["tools"];

export function apply(ctx: Context): void {
  console.log("[dsh-svg-validate] plugin loaded");

  ctx.tools.register(
    defineTool({
      name: "svg_validate",
      description:
        "Validate SVG source text without touching the filesystem. Returns canvas size, element count, ids and errors.",
      parameters: {
        source: {
          type: "string",
          required: true,
          description: "SVG document source text."
        }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            ok: { type: "boolean", required: true },
            width: { type: "number" },
            height: { type: "number" },
            elements: { type: "number", required: true },
            ids: {
              type: "array",
              items: { type: "string" },
              required: true
            },
            errors: {
              type: "array",
              items: { type: "string" },
              required: true
            }
          }
        },
        render: (_args, value) => {
          if (value.ok) {
            const size = `${value.width ?? "?"}x${value.height ?? "?"}`;
            const idList = value.ids.length > 0 ? value.ids.join(", ") : "(none)";
            return [
              {
                type: "text",
                text: `SVG is valid: ${size}, ${value.elements} elements, ids: ${idList}`
              }
            ];
          }

          return [
            {
              type: "text",
              text: `SVG is invalid: ${value.errors.join("; ")}`
            }
          ];
        }
      },
      async execute(args) {
        return validateSvg(args.source);
      }
    })
  );
}