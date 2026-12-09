import { DOMParser, type Element, type Node } from "@xmldom/xmldom";

export interface SvgValidationResult {
  ok: boolean;
  width?: number;
  height?: number;
  elements: number;
  ids: string[];
  errors: string[];
}

/**
 * Validate a small/medium SVG document without touching the filesystem.
 *
 * The tool is intentionally read-only: it parses source text and reports
 * structural problems. It does not render the SVG or normalize its markup.
 */
export function validateSvg(source: string): SvgValidationResult {
  if (source.trim().length === 0) {
    return invalid("empty SVG source");
  }

  if (/<!DOCTYPE|<!ENTITY/i.test(source)) {
    return invalid("unsafe XML declaration (DOCTYPE/ENTITY is not allowed)");
  }

  let document;

  try {
    document = new DOMParser({
      onError: (_level, message) => {
        throw new Error(message);
      }
    }).parseFromString(source, "application/xml");
  } catch (error) {
    return invalid(`invalid XML: ${messageOf(error)}`);
  }

  const root = document.documentElement;

  if (root === null || localNameOf(root) !== "svg") {
    return invalid("root element must be <svg>");
  }

  const width = parseDimension(root.getAttribute("width"));
  const height = parseDimension(root.getAttribute("height"));
  const errors: string[] = [];

  if (width === undefined) {
    errors.push("missing or invalid width");
  }

  if (height === undefined) {
    errors.push("missing or invalid height");
  }

  const elements = collectElements(root);
  const ids: string[] = [];
  const seenIds = new Set<string>();

  for (const element of elements) {
    const id = element.getAttribute("id");

    if (id === null || id.length === 0) {
      continue;
    }

    if (seenIds.has(id)) {
      errors.push(`duplicate id: ${id}`);
    } else {
      seenIds.add(id);
      ids.push(id);
    }
  }

  return {
    ok: errors.length === 0,
    ...(width === undefined ? {} : { width }),
    ...(height === undefined ? {} : { height }),
    elements: elements.length,
    ids,
    errors
  };
}

function invalid(message: string): SvgValidationResult {
  return {
    ok: false,
    elements: 0,
    ids: [],
    errors: [message]
  };
}

function collectElements(root: Element): Element[] {
  const elements: Element[] = [];
  const pending: Element[] = [root];

  while (pending.length > 0) {
    const element = pending.pop();

    if (element === undefined) {
      continue;
    }

    elements.push(element);

    for (let index = element.childNodes.length - 1; index >= 0; index -= 1) {
      const child: Node | null = element.childNodes.item(index);

      if (child !== null && child.nodeType === 1) {
        pending.push(child as Element);
      }
    }
  }

  return elements;
}

function parseDimension(raw: string | null): number | undefined {
  if (raw === null) {
    return undefined;
  }

  const match = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:px)?\s*$/.exec(raw);

  if (match === null) {
    return undefined;
  }

  const value = Number(match[1]);

  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function localNameOf(element: Element): string {
  return element.localName ?? element.tagName.split(":").pop() ?? "";
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
