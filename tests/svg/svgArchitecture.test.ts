import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const projectRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const svgFiles = [
  "src/svg/SvgDocumentReader.ts",
  "src/svg/SvgDocumentWriter.ts",
  "src/svg/SvgShapeSerializer.ts"
];

describe("SVG adapter architecture", () => {
  it("depends inward and never imports the CLI layer", () => {
    for (const relativePath of svgFiles) {
      const source = readFileSync(join(projectRoot, relativePath), "utf8");
      expect(source, relativePath).not.toMatch(
        /from\s+["'][^"']*(?:\/cli\/|\.\.\/cli)/
      );
    }
  });

  it("keeps read/write responsibilities separate and provider-based", () => {
    const reader = readFileSync(
      join(projectRoot, "src/svg/SvgDocumentReader.ts"),
      "utf8"
    );
    const writer = readFileSync(
      join(projectRoot, "src/svg/SvgDocumentWriter.ts"),
      "utf8"
    );
    const serializer = readFileSync(
      join(projectRoot, "src/svg/SvgShapeSerializer.ts"),
      "utf8"
    );

    expect(reader).toContain("ShapeFactory");
    expect(writer).toContain("SvgShapeSerializer");
    expect(serializer).toContain("this.shapes.toSvg(shape)");

    for (const source of [reader, writer, serializer]) {
      expect(source).not.toMatch(/switch\s*\(/);
    }
  });
});
