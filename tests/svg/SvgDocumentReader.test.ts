import { createTestEditor } from "../application/TestEditor.js";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ApplicationError } from "../../src/application/ApplicationError.js";
import { CircleShape } from "../../src/domain/shapes/CircleShape.js";
import { EllipseShape } from "../../src/domain/shapes/EllipseShape.js";
import { GroupShape } from "../../src/domain/shapes/GroupShape.js";
import { LineShape } from "../../src/domain/shapes/LineShape.js";
import { RectShape } from "../../src/domain/shapes/RectShape.js";
import { TextShape } from "../../src/domain/shapes/TextShape.js";
import { SvgDocumentReader } from "../../src/svg/SvgDocumentReader.js";

const temporaryDirectories: string[] = [];

function createSvgFile(content: string, path = "input.svg"): string {
  const directory = mkdtempSync(join(tmpdir(), "svg-reader-"));
  temporaryDirectories.push(directory);
  const filePath = join(directory, path);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, "utf8");
  return filePath;
}

function reader(): SvgDocumentReader {
  return new SvgDocumentReader(createTestEditor().shapes);
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("SvgDocumentReader", () => {
  it("reads all six shape types, nested groups, styles, text, and order", () => {
    const path = createSvgFile(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <g id="outer" fill="black" stroke-width="2">
    <rect id="rect" x="10" y="20" width="30" height="40" fill="red"/>
    <g id="inner">
      <circle id="circle" cx="50" cy="60" r="7" stroke="blue"/>
      <text id="text" x="20" y="30">hello &amp; &lt;world&gt;</text>
    </g>
  </g>
  <ellipse id="ellipse" cx="1" cy="2" rx="3" ry="4"/>
  <line id="line" x1="5" y1="6" x2="7" y2="8" stroke-width="3"/>
</svg>`);

    const result = reader().read(path);
    const document = result.document;

    expect(result.warnings).toEqual([]);
    expect([document.width, document.height]).toEqual([800, 600]);
    expect(document.rootChildren.map((shape) => shape.id)).toEqual([
      "outer",
      "ellipse",
      "line"
    ]);
    expect(document.shapeCount).toBe(7);
    expect(document.findById("rect")).toBeInstanceOf(RectShape);
    expect(document.findById("circle")).toBeInstanceOf(CircleShape);
    expect(document.findById("ellipse")).toBeInstanceOf(EllipseShape);
    expect(document.findById("line")).toBeInstanceOf(LineShape);
    expect(document.findById("text")).toBeInstanceOf(TextShape);
    expect(document.findById("inner")).toBeInstanceOf(GroupShape);
    expect(document.findById("outer")?.children.map((shape) => shape.id)).toEqual([
      "rect",
      "inner"
    ]);
    expect(document.findById("inner")?.children.map((shape) => shape.id)).toEqual([
      "circle",
      "text"
    ]);
    expect(document.parentOf("text")).toBe(document.findById("inner"));
    expect(document.findById("text")).toMatchObject({
      text: "hello & <world>",
      strokeWidth: undefined
    });
    expect(document.findById("outer")).toMatchObject({
      fill: "black",
      stroke: undefined,
      strokeWidth: 2
    });
    expect(document.findById("line")).toMatchObject({
      fill: undefined,
      stroke: undefined,
      strokeWidth: 3
    });
  });

  it("assigns globally unique ids in document order and warns", () => {
    const path = createSvgFile(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <g>
    <rect x="0" y="0" width="1" height="1"/>
    <circle cx="1" cy="1" r="1"/>
  </g>
  <rect id="rect1" x="0" y="0" width="1" height="1"/>
  <rect x="0" y="0" width="1" height="1"/>
</svg>`);

    const result = reader().read(path);

    expect(result.document.rootChildren.map((shape) => shape.id)).toEqual([
      "g1",
      "rect1",
      "rect3"
    ]);
    expect(result.document.findById("g1")?.children.map((shape) => shape.id)).toEqual([
      "rect2",
      "circle1"
    ]);
    expect(result.warnings).toEqual([
      "warning: assigned id g1 to unnamed <g>",
      "warning: assigned id rect2 to unnamed <rect>",
      "warning: assigned id circle1 to unnamed <circle>",
      "warning: assigned id rect3 to unnamed <rect>"
    ]);
  });

  it("reads paths containing spaces", () => {
    const path = createSvgFile(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20"/>',
      "folder with spaces/input file.svg"
    );

    const result = reader().read(path);
    expect([result.document.width, result.document.height]).toEqual([10, 20]);
  });

  it("rejects duplicate explicit ids", () => {
    const path = createSvgFile(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <rect id="same" x="0" y="0" width="1" height="1"/>
  <circle id="same" cx="0" cy="0" r="1"/>
</svg>`);

    expect(() => reader().read(path)).toThrow("id already exists: same");
  });

  it.each([
    ["malformed XML", "<svg><rect></svg>", "invalid XML"],
    ["missing width", "<svg height=\"100\"/>", "missing SVG canvas width"],
    ["missing height", "<svg width=\"100\"/>", "missing SVG canvas height"],
    ["invalid width", "<svg width=\"0\" height=\"100\"/>", "invalid width: 0"],
    ["invalid geometry", "<svg width=\"10\" height=\"10\"><rect x=\"abc\"/></svg>", "invalid x on <rect>: abc"],
    ["unsupported transform", "<svg width=\"10\" height=\"10\"><g transform=\"scale(2)\"/></svg>", "unsupported SVG attribute: transform on <g>"],
    ["unknown element", "<svg width=\"10\" height=\"10\"><path/></svg>", "unknown SVG element: path"],
    ["nested leaf element", "<svg width=\"10\" height=\"10\"><text id=\"t\"><tspan>bad</tspan></text></svg>", "unsupported child element in <text>"],
    ["unsafe declaration", "<!DOCTYPE svg [<!ENTITY xxe SYSTEM \"file:///etc/passwd\">]><svg/>", "unsafe XML declaration"]
  ])("rejects %s", (_label, content, message) => {
    const path = createSvgFile(content);
    expect(() => reader().read(path)).toThrow(message);
  });

  it("reports a missing file with the course error", () => {
    const directory = mkdtempSync(join(tmpdir(), "svg-reader-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "missing.svg");

    expect(() => reader().read(path)).toThrowError(ApplicationError);
    expect(() => reader().read(path)).toThrow(
      `cannot read file: ${path}`
    );
  });
});
