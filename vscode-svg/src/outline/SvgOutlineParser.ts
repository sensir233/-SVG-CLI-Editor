export interface SvgOutlineNode {
  readonly tag: string;
  readonly id?: string;
  readonly startOffset: number;
  endOffset: number;
  readonly nameStartOffset: number;
  readonly nameEndOffset: number;
  readonly children: SvgOutlineNode[];
}

export function outlineLabel(node: SvgOutlineNode): string {
  return node.id === undefined || node.id.length === 0
    ? node.tag
    : `${node.tag}#${node.id}`;
}

const ATTRIBUTE_PATTERN =
  /([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

/**
 * A deliberately small, tolerant SVG tag scanner.
 *
 * It only needs to recover the element tree and source offsets for the
 * Outline view. It is not an SVG validator: text content is ignored, and
 * incomplete input yields the part that could be recovered (or no roots),
 * never an exception.
 */
export class SvgOutlineParser {
  public parse(source: string): SvgOutlineNode[] {
    const roots: SvgOutlineNode[] = [];
    const stack: SvgOutlineNode[] = [];
    let index = 0;

    while (index < source.length) {
      const lt = source.indexOf("<", index);

      if (lt === -1) {
        break;
      }

      if (source.startsWith("<!--", lt)) {
        const end = source.indexOf("-->", lt + 4);

        if (end === -1) {
          break;
        }

        index = end + 3;
        continue;
      }

      if (source.startsWith("<![CDATA[", lt)) {
        const end = source.indexOf("]]>", lt + 9);

        if (end === -1) {
          break;
        }

        index = end + 3;
        continue;
      }

      if (source.startsWith("<?", lt)) {
        const end = source.indexOf("?>", lt + 2);

        if (end === -1) {
          break;
        }

        index = end + 2;
        continue;
      }

      if (source.startsWith("<!", lt)) {
        const end = findTagEnd(source, lt + 2);

        if (end === -1) {
          break;
        }

        index = end;
        continue;
      }

      const marker = source[lt + 1];

      if (marker === "/") {
        const end = findTagEnd(source, lt + 2);

        if (end === -1) {
          break;
        }

        const nameStart = skipWhitespace(source, lt + 2, end - 1);
        const nameEnd = readNameEnd(source, nameStart, end - 1);
        closeTag(stack, source.slice(nameStart, nameEnd), end);
        index = end;
        continue;
      }

      if (marker === undefined || !isNameStart(marker)) {
        index = lt + 1;
        continue;
      }

      const end = findTagEnd(source, lt + 1);

      if (end === -1) {
        break;
      }

      const nameStart = lt + 1;
      const nameEnd = readNameEnd(source, nameStart, end - 1);
      const tag = source.slice(nameStart, nameEnd);

      if (tag.length === 0) {
        index = end;
        continue;
      }

      const selfClosing = isSelfClosingTag(source, lt, end);
      const node: SvgOutlineNode = {
        tag,
        id: readId(source, nameEnd, end),
        startOffset: lt,
        endOffset: end,
        nameStartOffset: nameStart,
        nameEndOffset: nameEnd,
        children: []
      };

      const parent = stack[stack.length - 1];

      if (parent === undefined) {
        roots.push(node);
      } else {
        parent.children.push(node);
      }

      if (!selfClosing) {
        stack.push(node);
      }

      index = end;
    }

    for (const node of stack) {
      node.endOffset = Math.max(node.endOffset, source.length);
    }

    return roots;
  }
}

function closeTag(
  stack: SvgOutlineNode[],
  tag: string,
  end: number
): void {
  let matchIndex = -1;

  for (let index = stack.length - 1; index >= 0; index -= 1) {
    if (stack[index]?.tag === tag) {
      matchIndex = index;
      break;
    }
  }

  if (matchIndex === -1) {
    return;
  }

  for (let index = stack.length - 1; index >= matchIndex; index -= 1) {
    const node = stack[index];

    if (node !== undefined) {
      node.endOffset = end;
    }
  }

  stack.length = matchIndex;
}

function findTagEnd(source: string, from: number): number {
  let quote: string | undefined;

  for (let index = from; index < source.length; index += 1) {
    const character = source[index];

    if (quote !== undefined) {
      if (character === quote) {
        quote = undefined;
      }

      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }

    if (character === ">") {
      return index + 1;
    }
  }

  return -1;
}

function isSelfClosingTag(source: string, start: number, end: number): boolean {
  return source.slice(start, end - 1).trimEnd().endsWith("/");
}

function readId(source: string, from: number, end: number): string | undefined {
  const content = source.slice(from, end - 1);
  ATTRIBUTE_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null;

  while ((match = ATTRIBUTE_PATTERN.exec(content)) !== null) {
    if (match[1] === "id") {
      const value = match[2] ?? match[3] ?? match[4] ?? "";

      return value.length === 0 ? undefined : decodeXmlEntities(value);
    }
  }

  return undefined;
}

function decodeXmlEntities(value: string): string {
  const named: Record<string, string> = {
    quot: '"', apos: "'", lt: "<", gt: ">", amp: "&"
  };

  // Decode once: an escaped ampersand must not expose another entity.
  return value.replace(/&(quot|apos|lt|gt|amp|#\d+|#x[0-9a-fA-F]+);/g,
    (entity: string, reference: string) => {
      if (!reference.startsWith("#")) {
        return named[reference]!;
      }

      const codePoint = reference.startsWith("#x")
        ? Number.parseInt(reference.slice(2), 16)
        : Number(reference.slice(1));
      const isXmlCharacter = codePoint === 9 || codePoint === 10 || codePoint === 13
        || (codePoint >= 0x20 && codePoint <= 0xd7ff)
        || (codePoint >= 0xe000 && codePoint <= 0xfffd)
        || (codePoint >= 0x10000 && codePoint <= 0x10ffff);

      // Preserve invalid/incomplete references while the user is editing.
      return isXmlCharacter ? String.fromCodePoint(codePoint) : entity;
    });
}

function skipWhitespace(source: string, from: number, end: number): number {
  let index = from;

  while (index < end && /\s/.test(source[index] ?? "")) {
    index += 1;
  }

  return index;
}

function readNameEnd(source: string, from: number, end: number): number {
  let index = from;

  while (index < end && isNameCharacter(source[index] ?? "")) {
    index += 1;
  }

  return index;
}

function isNameStart(character: string): boolean {
  return /[A-Za-z_]/.test(character);
}

function isNameCharacter(character: string): boolean {
  return /[A-Za-z0-9_.:-]/.test(character);
}
