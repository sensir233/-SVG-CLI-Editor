import { describe, expect, it } from "vitest";
import { isSvgPath } from "../src/shared/svgPath";

describe("isSvgPath", () => {
  it("accepts .svg paths case-insensitively", () => {
    expect(isSvgPath("/tmp/demo.svg")).toBe(true);
    expect(isSvgPath("C:\\work\\demo.SVG")).toBe(true);
    expect(isSvgPath("demo.svg")).toBe(true);
  });

  it("rejects non-SVG files and directories that merely contain .svg", () => {
    expect(isSvgPath("/tmp/demo.txt")).toBe(false);
    expect(isSvgPath("/tmp/demo.svg.txt")).toBe(false);
    expect(isSvgPath("/tmp/svg")).toBe(false);
    expect(isSvgPath("")).toBe(false);
  });
});