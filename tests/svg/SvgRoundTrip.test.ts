import { createTestEditor } from "../application/TestEditor.js";
import {
  mkdtempSync,
  rmSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DocumentSnapshotter } from "../../src/application/history/DocumentSnapshotter.js";
import { CircleShape } from "../../src/domain/shapes/CircleShape.js";
import { EllipseShape } from "../../src/domain/shapes/EllipseShape.js";
import { GroupShape } from "../../src/domain/shapes/GroupShape.js";
import { LineShape } from "../../src/domain/shapes/LineShape.js";
import { RectShape } from "../../src/domain/shapes/RectShape.js";
import { TextShape } from "../../src/domain/shapes/TextShape.js";
import { SvgDocument } from "../../src/domain/SvgDocument.js";
import { SvgDocumentReader } from "../../src/svg/SvgDocumentReader.js";
import { SvgDocumentWriter } from "../../src/svg/SvgDocumentWriter.js";

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("SVG round-trip", () => {
  it("preserves complete document semantics through save and read", () => {
    const directory = mkdtempSync(join(tmpdir(), "svg-roundtrip-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "round trip.svg");
    const document = new SvgDocument(800, 600);
    const outer = new GroupShape("outer", "black", undefined, 2);
    const inner = new GroupShape("inner");
    const rect = new RectShape("rect", 10, 20, 30, 40, "red", "black", 1);
    const text = new TextShape("text", 20, 30, 'R&D <ok> "quoted"', "white");
    const circle = new CircleShape("circle", 50, 60, 7, undefined, "blue");
    document.addShape(outer);
    document.addShape(new EllipseShape("ellipse", 1, 2, 3, 4));
    document.addShape(new LineShape("line", 5, 6, 7, 8, undefined, "green"));
    document.addShape(circle);
    document.addShape(inner, outer);
    document.addShape(rect, inner);
    document.addShape(text, inner);
    const factory = createTestEditor().shapes;
    const snapshotter = new DocumentSnapshotter(factory);
    const before = snapshotter.capture(document);

    new SvgDocumentWriter(createTestEditor().shapes).write(document, path);
    const result = new SvgDocumentReader(factory).read(path);
    const after = snapshotter.capture(result.document);

    expect(result.warnings).toEqual([]);
    expect(after.hasSameState(before)).toBe(true);
    expect(result.document.parentOf("rect")).toBe(
      result.document.findById("inner")
    );
    expect(result.document.parentOf("inner")).toBe(
      result.document.findById("outer")
    );
    expect(result.document.rootChildren.map((shape) => shape.id)).toEqual([
      "outer",
      "ellipse",
      "line",
      "circle"
    ]);
  });
});
