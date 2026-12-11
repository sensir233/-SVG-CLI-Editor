import { createTestEditor } from "../application/TestEditor.js";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CircleShape } from "../../src/domain/shapes/CircleShape.js";
import { EllipseShape } from "../../src/domain/shapes/EllipseShape.js";
import { GroupShape } from "../../src/domain/shapes/GroupShape.js";
import { LineShape } from "../../src/domain/shapes/LineShape.js";
import { RectShape } from "../../src/domain/shapes/RectShape.js";
import { TextShape } from "../../src/domain/shapes/TextShape.js";
import { SvgDocument } from "../../src/domain/SvgDocument.js";
import { SvgDocumentWriter } from "../../src/svg/SvgDocumentWriter.js";

const temporaryDirectories: string[] = [];

function temporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "svg-writer-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("SvgDocumentWriter", () => {
  it("writes all supported shapes with nesting and escaped XML", () => {
    const directory = temporaryDirectory();
    const path = join(directory, "output.svg");
    const document = new SvgDocument(400, 300);
    const group = new GroupShape("group", 'a"b&c', undefined, 2);
    document.addShape(group);
    document.addShape(new RectShape("rect", 1, 2, 3, 4, "<red>"));
    document.addShape(
      new CircleShape("circle", 5, 6, 7, undefined, "blue")
    );
    document.addShape(new EllipseShape("ellipse", 8, 9, 10, 11));
    document.addShape(new LineShape("line", 1, 2, 3, 4));
    document.addShape(
      new TextShape("text", 20, 30, 'A & <B> "C"', "white"),
      group
    );

    new SvgDocumentWriter(createTestEditor().shapes).write(document, path);
    const xml = readFileSync(path, "utf8");

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(xml).toContain('width="400" height="300" viewBox="0 0 400 300"');
    expect(xml).toContain('<g id="group" fill="a&quot;b&amp;c" stroke-width="2">');
    expect(xml).toContain('<rect id="rect" x="1" y="2" width="3" height="4" fill="&lt;red&gt;"/>');
    expect(xml).toContain('<circle id="circle" cx="5" cy="6" r="7" stroke="blue"/>');
    expect(xml).toContain('<ellipse id="ellipse" cx="8" cy="9" rx="10" ry="11"/>');
    expect(xml).toContain('<line id="line" x1="1" y1="2" x2="3" y2="4"/>');
    expect(xml).toContain('<text id="text" x="20" y="30" fill="white">A &amp; &lt;B&gt; "C"</text>');
    expect(xml).not.toContain('id="circle" cx="5" cy="6" r="7" fill=');
  });

  it("replaces an existing file safely", () => {
    const directory = temporaryDirectory();
    const path = join(directory, "existing.svg");
    const writer = new SvgDocumentWriter(createTestEditor().shapes);
    const first = new SvgDocument(100, 100);
    first.addShape(new RectShape("first", 0, 0, 1, 1));
    const second = new SvgDocument(200, 200);
    second.addShape(new RectShape("second", 0, 0, 2, 2));

    writer.write(first, path);
    writer.write(second, path);
    const xml = readFileSync(path, "utf8");

    expect(xml).toContain('width="200"');
    expect(xml).toContain('id="second"');
    expect(xml).not.toContain('id="first"');
    expect(
      readFileSync(path, "utf8").includes(".tmp")
    ).toBe(false);
  });

  it("fails without replacing a directory and removes its temporary file", () => {
    const directory = temporaryDirectory();
    const target = join(directory, "target");
    mkdirSync(target);
    const writer = new SvgDocumentWriter(createTestEditor().shapes);
    const document = new SvgDocument(100, 100);

    expect(() => writer.write(document, target)).toThrow(
      `cannot write file: ${target}`
    );
    expect(existsSync(target)).toBe(true);
    expect(readdirSync(directory)).toEqual(["target"]);
  });

  it("fails when the parent directory does not exist", () => {
    const directory = temporaryDirectory();
    const path = join(directory, "missing", "output.svg");

    expect(() =>
      new SvgDocumentWriter(createTestEditor().shapes).write(new SvgDocument(100, 100), path)
    ).toThrow(`cannot write file: ${path}`);
  });
});
