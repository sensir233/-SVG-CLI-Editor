import { describe, expect, it } from "vitest";
import {
  outlineLabel,
  SvgOutlineParser
} from "../src/outline/SvgOutlineParser";

const parser = new SvgOutlineParser();

describe("SvgOutlineParser", () => {
  it("keeps nested groups and leaves", () => {
    const roots = parser.parse(`
      <svg id="root">
        <g id="flow">
          <rect id="start" x="0" y="0" width="10" height="10"/>
          <text>hello</text>
        </g>
      </svg>
    `);

    expect(roots).toHaveLength(1);
    expect(roots[0]?.tag).toBe("svg");
    expect(roots[0]?.id).toBe("root");
    expect(roots[0]?.children).toHaveLength(1);

    const group = roots[0]?.children[0];
    expect(group?.tag).toBe("g");
    expect(group?.children.map((node) => node.tag)).toEqual(["rect", "text"]);

    const text = group?.children[1];
    expect(text?.id).toBeUndefined();
    expect(outlineLabel(text!)).toBe("text");
  });

  it("reads ids with single quotes, double quotes and entities", () => {
    const roots = parser.parse(
      `<svg><g id='a&amp;b'><rect id="r1"/></g></svg>`
    );

    expect(roots[0]?.children[0]?.id).toBe("a&b");
    expect(roots[0]?.children[0]?.children[0]?.id).toBe("r1");
  });

  it("tolerates comments, CDATA, processing instructions and self-closing tags", () => {
    const roots = parser.parse(`
      <?xml version="1.0"?>
      <svg>
        <!-- <rect id="ignored"/> -->
        <![CDATA[<circle id="also-ignored"/>]]>
        <rect id="r1" />
      </svg>
    `);

    expect(roots[0]?.children.map((node) => outlineLabel(node))).toEqual(["rect#r1"]);
  });

  it("decodes numeric ids once, including supplementary Unicode characters", () => {
    const roots = parser.parse(
      `<svg><rect id="a&#98;&#x63;&#x1F600;"/><text id="&amp;#98;"/></svg>`
    );

    expect(outlineLabel(roots[0]!.children[0]!)).toBe("rect#abc😀");
    expect(roots[0]!.children[1]!.id).toBe("&#98;");
  });

  it("preserves invalid numeric references without throwing during edits", () => {
    const roots = parser.parse(
      `<svg><text id="&#0;&#xD800;&#x110000;&#999999999999999999999;&#x"/></svg>`
    );

    expect(roots[0]!.children[0]!.id).toBe(
      "&#0;&#xD800;&#x110000;&#999999999999999999999;&#x"
    );
  });

  it("does not throw on incomplete XML and keeps the recovered roots", () => {
    expect(() => parser.parse("<svg><g><rect")).not.toThrow();

    const roots = parser.parse("<svg><g><rect");

    expect(roots).toHaveLength(1);
    expect(roots[0]?.tag).toBe("svg");
    expect(roots[0]?.children[0]?.tag).toBe("g");
    expect(roots[0]?.endOffset).toBe(13);
  });

  it("recovers from mismatched closing tags", () => {
    const roots = parser.parse("<svg><g></svg>");

    expect(roots).toHaveLength(1);
    expect(roots[0]?.children).toHaveLength(1);
    expect(roots[0]?.endOffset).toBe(14);
  });

  it("updates labels when the source changes", () => {
    const before = parser.parse(`<svg><text id="old">a</text></svg>`);
    const after = parser.parse(`<svg><text id="new">a</text></svg>`);

    expect(outlineLabel(before[0]!.children[0]!)).toBe("text#old");
    expect(outlineLabel(after[0]!.children[0]!)).toBe("text#new");
  });

  it("uses the tag name for elements without an id", () => {
    const roots = parser.parse("<svg><text>hello</text></svg>");
    const text = roots[0]?.children[0];

    expect(text).toBeDefined();
    expect(outlineLabel(text!)).toBe("text");
  });
});
