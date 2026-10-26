import { readFileSync } from "node:fs";
import { DOMParser } from "@xmldom/xmldom";
import type { Element, Node } from "@xmldom/xmldom";
import { ApplicationError } from "../application/ApplicationError.js";
import type { DocumentReader } from "../application/io/DocumentReader.js";
import { SvgReadResult } from "../application/io/SvgReadResult.js";
import type { ShapeFactory } from "../application/ShapeFactory.js";
import { GroupShape } from "../domain/shapes/GroupShape.js";
import type { Shape } from "../domain/Shape.js";
import { SvgDocument } from "../domain/SvgDocument.js";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export class SvgDocumentReader implements DocumentReader {
  public constructor(private readonly shapeFactory: ShapeFactory) {}

  public read(path: string): SvgReadResult {
    let source: string;

    try {
      source = readFileSync(path, "utf8");
    } catch {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `cannot read file: ${path}`
      );
    }

    if (/<!DOCTYPE|<!ENTITY/i.test(source)) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `unsafe XML declaration in file: ${path}`
      );
    }

    let xmlDocument;

    try {
      xmlDocument = new DOMParser({
        onError: (_level, message) => {
          throw new Error(message);
        }
      }).parseFromString(source, "application/xml");
    } catch (error) {
      throw this.invalidXml(path, error);
    }

    const root = xmlDocument.documentElement;

    if (root === null || this.localNameOf(root) !== "svg") {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `invalid SVG root in file: ${path}`
      );
    }

    this.assertSvgNamespace(root, path);
    this.assertRootAttributes(root);
    const width = this.parseCanvasDimension(root, "width");
    const height = this.parseCanvasDimension(root, "height");
    const explicitIds = new Set<string>();
    const elements = this.collectShapeElements(root);

    for (const element of elements) {
      this.assertSvgNamespace(element, path);
      const id = element.getAttribute("id");

      if (id !== null && id.length > 0) {
        if (explicitIds.has(id)) {
          throw new ApplicationError(
            "INVALID_ARGUMENT",
            `id already exists: ${id}`
          );
        }

        explicitIds.add(id);
      }
    }

    const usedIds = new Set(explicitIds);
    const counters = new Map<string, number>();
    const warnings: string[] = [];
    const document = new SvgDocument(width, height);

    for (const element of this.directShapeElements(root)) {
      document.addShape(
        this.buildShape(element, usedIds, counters, warnings)
      );
    }

    return new SvgReadResult(document, warnings);
  }

  private buildShape(
    element: Element,
    usedIds: Set<string>,
    counters: Map<string, number>,
    warnings: string[]
  ): Shape {
    const tag = this.localNameOf(element);
    const explicitId = element.getAttribute("id");
    const id =
      explicitId !== null && explicitId.length > 0
        ? explicitId
        : this.assignId(tag, usedIds, counters, warnings);
    const attributes = new Map<string, string>();

    for (const name of this.attributeNamesOf(element)) {
      if (name !== "id" && !this.isNamespaceAttribute(name)) {
        attributes.set(name, element.getAttribute(name) ?? "");
      }
    }

    const shape = this.shapeFactory.createFromSvg(
      tag,
      id,
      attributes,
      tag === "text" ? (element.textContent ?? "") : ""
    );
    const children = this.directShapeElements(element);

    if (shape instanceof GroupShape) {
      for (const child of children) {
        shape.appendChild(
          this.buildShape(child, usedIds, counters, warnings)
        );
      }
    } else if (children.length > 0) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `unsupported child element in <${tag}>`
      );
    }

    return shape;
  }

  private collectShapeElements(root: Element): Element[] {
    const elements: Element[] = [];

    for (const child of this.directShapeElements(root)) {
      this.collectElement(child, elements);
    }

    return elements;
  }

  private collectElement(element: Element, elements: Element[]): void {
    elements.push(element);

    for (const child of this.directShapeElements(element)) {
      this.collectElement(child, elements);
    }
  }

  private assignId(
    tag: string,
    usedIds: Set<string>,
    counters: Map<string, number>,
    warnings: string[]
  ): string {
    let next = counters.get(tag) ?? 1;
    let id = `${tag}${next}`;

    while (usedIds.has(id)) {
      next += 1;
      id = `${tag}${next}`;
    }

    counters.set(tag, next + 1);
    usedIds.add(id);
    warnings.push(`warning: assigned id ${id} to unnamed <${tag}>`);
    return id;
  }

  private parseCanvasDimension(root: Element, name: string): number {
    const raw = root.getAttribute(name);

    if (raw === null) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `missing SVG canvas ${name}`
      );
    }

    const value = Number(raw);

    if (!Number.isFinite(value) || value <= 0) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `invalid ${name}: ${raw}`
      );
    }

    return value;
  }

  private assertRootAttributes(root: Element): void {
    const allowed = new Set(["width", "height", "viewBox", "version"]);

    for (const name of this.attributeNamesOf(root)) {
      if (!allowed.has(name) && !this.isNamespaceAttribute(name)) {
        throw new ApplicationError(
          "INVALID_ARGUMENT",
          `unsupported SVG attribute: ${name} on <svg>`
        );
      }
    }
  }

  private assertSvgNamespace(element: Element, path: string): void {
    const namespace = element.namespaceURI;

    if (namespace !== null && namespace !== "" && namespace !== SVG_NAMESPACE) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `unsupported SVG namespace in file: ${path}`
      );
    }
  }

  private localNameOf(element: Element): string {
    return element.localName ?? element.tagName.split(":").pop() ?? "";
  }

  private isNamespaceAttribute(name: string): boolean {
    return name === "xmlns" || name.startsWith("xmlns:");
  }

  private attributeNamesOf(element: Element): string[] {
    const names: string[] = [];

    for (let index = 0; index < element.attributes.length; index += 1) {
      const attribute = element.attributes.item(index);

      if (attribute !== null) {
        names.push(attribute.name);
      }
    }

    return names;
  }

  private directShapeElements(parent: Element): Element[] {
    const elements: Element[] = [];

    for (let index = 0; index < parent.childNodes.length; index += 1) {
      const child: Node | null = parent.childNodes.item(index);

      if (child !== null && child.nodeType === 1) {
        elements.push(child as Element);
      }
    }

    return elements;
  }

  private invalidXml(path: string, error: unknown): ApplicationError {
    const message = error instanceof Error ? error.message : "unknown parse error";
    return new ApplicationError(
      "INVALID_ARGUMENT",
      `invalid XML in file ${path}: ${message}`
    );
  }
}
