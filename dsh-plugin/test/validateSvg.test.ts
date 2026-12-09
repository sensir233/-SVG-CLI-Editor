import { describe, expect, it } from "vitest";
import { validateSvg } from "../src/core/validateSvg";

const VALID_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220" viewBox="0 0 420 220">
  <g id="flow">
    <rect id="start" x="20" y="40" width="150" height="60"/>
    <text x="245" y="76">no id</text>
  </g>
</svg>`;

describe("validateSvg", () => {
  it("accepts a well-formed SVG and reports structure", () => {
    const result = validateSvg(VALID_SVG);

    expect(result.ok).toBe(true);
    expect(result.width).toBe(420);
    expect(result.height).toBe(220);
    expect(result.elements).toBe(4);
    expect(result.ids).toEqual(["flow", "start"]);
    expect(result.errors).toEqual([]);
  });

  it("reports duplicate ids", () => {
    const result = validateSvg(
      `<svg width="10" height="10"><rect id="a"/><rect id="a"/></svg>`
    );

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("duplicate id: a");
  });

  it("rejects malformed XML without throwing", () => {
    const result = validateSvg(`<svg width="10" height="10"><g></svg`);

    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatch(/invalid XML/);
  });

  it("rejects a non-SVG root", () => {
    const result = validateSvg(`<html width="10" height="10"/>`);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("root element must be <svg>");
  });

  it("rejects empty input", () => {
    const result = validateSvg("   ");

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("empty SVG source");
  });

  it("rejects unsafe XML declarations", () => {
    const result = validateSvg(
      `<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg width="10" height="10"/>`
    );

    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatch(/unsafe XML declaration/);
  });

  it("reports missing or invalid dimensions", () => {
    const result = validateSvg(`<svg><rect id="a"/></svg>`);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("missing or invalid width");
    expect(result.errors).toContain("missing or invalid height");
  });
});