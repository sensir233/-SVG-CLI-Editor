import type { Shape } from "../domain/Shape.js";
import { CircleShape } from "../domain/shapes/CircleShape.js";
import { EllipseShape } from "../domain/shapes/EllipseShape.js";
import { GroupShape } from "../domain/shapes/GroupShape.js";
import { LineShape } from "../domain/shapes/LineShape.js";
import { RectShape } from "../domain/shapes/RectShape.js";
import { TextShape } from "../domain/shapes/TextShape.js";
import { ApplicationError } from "./ApplicationError.js";
import { CommandArguments } from "./CommandArguments.js";
import type {
  ShapeSnapshot,
  ShapeSnapshotKind
} from "./history/ShapeSnapshot.js";

type ShapeCreator = (id: string, parameters: readonly string[]) => Shape;
type ShapeRestorer = (snapshot: ShapeSnapshot) => Shape;

export class ShapeFactory {
  private readonly creators = new Map<string, ShapeCreator>();
  private readonly restorers = new Map<ShapeSnapshotKind, ShapeRestorer>();
  private readonly svgCreators = new Map<
    string,
    (
      id: string,
      attributes: ReadonlyMap<string, string>,
      text: string
    ) => Shape
  >();

  public constructor() {
    this.creators.set("rect", (id, parameters) => {
      const arguments_ = new CommandArguments(
        parameters,
        "create rect <id> <x> <y> <width> <height> [fill] [in <containerId>]"
      );
      arguments_.requireRange(4, 5);
      return new RectShape(
        id,
        arguments_.finiteNumber(0, "x"),
        arguments_.finiteNumber(1, "y"),
        arguments_.finiteNumber(2, "width"),
        arguments_.finiteNumber(3, "height"),
        arguments_.optional(4)
      );
    });

    this.creators.set("circle", (id, parameters) => {
      const arguments_ = new CommandArguments(
        parameters,
        "create circle <id> <cx> <cy> <r> [fill] [in <containerId>]"
      );
      arguments_.requireRange(3, 4);
      return new CircleShape(
        id,
        arguments_.finiteNumber(0, "cx"),
        arguments_.finiteNumber(1, "cy"),
        arguments_.finiteNumber(2, "r"),
        arguments_.optional(3)
      );
    });

    this.creators.set("ellipse", (id, parameters) => {
      const arguments_ = new CommandArguments(
        parameters,
        "create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <containerId>]"
      );
      arguments_.requireRange(4, 5);
      return new EllipseShape(
        id,
        arguments_.finiteNumber(0, "cx"),
        arguments_.finiteNumber(1, "cy"),
        arguments_.finiteNumber(2, "rx"),
        arguments_.finiteNumber(3, "ry"),
        arguments_.optional(4)
      );
    });

    this.creators.set("line", (id, parameters) => {
      const arguments_ = new CommandArguments(
        parameters,
        "create line <id> <x1> <y1> <x2> <y2> [stroke] [in <containerId>]"
      );
      arguments_.requireRange(4, 5);
      return new LineShape(
        id,
        arguments_.finiteNumber(0, "x1"),
        arguments_.finiteNumber(1, "y1"),
        arguments_.finiteNumber(2, "x2"),
        arguments_.finiteNumber(3, "y2"),
        undefined,
        arguments_.optional(4)
      );
    });

    this.creators.set("text", (id, parameters) => {
      const arguments_ = new CommandArguments(
        parameters,
        'create text <id> <x> <y> "<content>" [in <containerId>]'
      );
      arguments_.requireExactCount(3);
      return new TextShape(
        id,
        arguments_.finiteNumber(0, "x"),
        arguments_.finiteNumber(1, "y"),
        arguments_.optional(2) ?? ""
      );
    });

    this.creators.set("g", (id, parameters) => {
      const arguments_ = new CommandArguments(
        parameters,
        "create g <id> [in <containerId>]"
      );
      arguments_.requireExactCount(0);
      return new GroupShape(id);
    });

    this.restorers.set("rect", (snapshot) => {
      if (snapshot.kind !== "rect") {
        throw this.invalidSnapshot(snapshot.kind);
      }

      return new RectShape(
        snapshot.id,
        snapshot.x,
        snapshot.y,
        snapshot.width,
        snapshot.height,
        snapshot.fill,
        snapshot.stroke,
        snapshot.strokeWidth
      );
    });

    this.restorers.set("circle", (snapshot) => {
      if (snapshot.kind !== "circle") {
        throw this.invalidSnapshot(snapshot.kind);
      }

      return new CircleShape(
        snapshot.id,
        snapshot.cx,
        snapshot.cy,
        snapshot.r,
        snapshot.fill,
        snapshot.stroke,
        snapshot.strokeWidth
      );
    });

    this.restorers.set("ellipse", (snapshot) => {
      if (snapshot.kind !== "ellipse") {
        throw this.invalidSnapshot(snapshot.kind);
      }

      return new EllipseShape(
        snapshot.id,
        snapshot.cx,
        snapshot.cy,
        snapshot.rx,
        snapshot.ry,
        snapshot.fill,
        snapshot.stroke,
        snapshot.strokeWidth
      );
    });

    this.restorers.set("line", (snapshot) => {
      if (snapshot.kind !== "line") {
        throw this.invalidSnapshot(snapshot.kind);
      }

      return new LineShape(
        snapshot.id,
        snapshot.x1,
        snapshot.y1,
        snapshot.x2,
        snapshot.y2,
        snapshot.fill,
        snapshot.stroke,
        snapshot.strokeWidth
      );
    });

    this.restorers.set("text", (snapshot) => {
      if (snapshot.kind !== "text") {
        throw this.invalidSnapshot(snapshot.kind);
      }

      return new TextShape(
        snapshot.id,
        snapshot.x,
        snapshot.y,
        snapshot.text,
        snapshot.fill,
        snapshot.stroke,
        snapshot.strokeWidth
      );
    });

    this.restorers.set("g", (snapshot) => {
      if (snapshot.kind !== "g") {
        throw this.invalidSnapshot(snapshot.kind);
      }

      const group = new GroupShape(
        snapshot.id,
        snapshot.fill,
        snapshot.stroke,
        snapshot.strokeWidth
      );

      for (const childSnapshot of snapshot.children) {
        group.appendChild(this.restore(childSnapshot));
      }

      return group;
    });

    this.svgCreators.set("rect", (id, attributes) => {
      this.assertSvgAttributes("rect", attributes, [
        "x",
        "y",
        "width",
        "height",
        "fill",
        "stroke",
        "stroke-width"
      ]);
      return new RectShape(
        id,
        this.svgNumber("rect", attributes, "x"),
        this.svgNumber("rect", attributes, "y"),
        this.svgNumber("rect", attributes, "width"),
        this.svgNumber("rect", attributes, "height"),
        attributes.get("fill"),
        attributes.get("stroke"),
        this.optionalSvgNumber("rect", attributes, "stroke-width")
      );
    });

    this.svgCreators.set("circle", (id, attributes) => {
      this.assertSvgAttributes("circle", attributes, [
        "cx",
        "cy",
        "r",
        "fill",
        "stroke",
        "stroke-width"
      ]);
      return new CircleShape(
        id,
        this.svgNumber("circle", attributes, "cx"),
        this.svgNumber("circle", attributes, "cy"),
        this.svgNumber("circle", attributes, "r"),
        attributes.get("fill"),
        attributes.get("stroke"),
        this.optionalSvgNumber("circle", attributes, "stroke-width")
      );
    });

    this.svgCreators.set("ellipse", (id, attributes) => {
      this.assertSvgAttributes("ellipse", attributes, [
        "cx",
        "cy",
        "rx",
        "ry",
        "fill",
        "stroke",
        "stroke-width"
      ]);
      return new EllipseShape(
        id,
        this.svgNumber("ellipse", attributes, "cx"),
        this.svgNumber("ellipse", attributes, "cy"),
        this.svgNumber("ellipse", attributes, "rx"),
        this.svgNumber("ellipse", attributes, "ry"),
        attributes.get("fill"),
        attributes.get("stroke"),
        this.optionalSvgNumber("ellipse", attributes, "stroke-width")
      );
    });

    this.svgCreators.set("line", (id, attributes) => {
      this.assertSvgAttributes("line", attributes, [
        "x1",
        "y1",
        "x2",
        "y2",
        "fill",
        "stroke",
        "stroke-width"
      ]);
      return new LineShape(
        id,
        this.svgNumber("line", attributes, "x1"),
        this.svgNumber("line", attributes, "y1"),
        this.svgNumber("line", attributes, "x2"),
        this.svgNumber("line", attributes, "y2"),
        attributes.get("fill"),
        attributes.get("stroke"),
        this.optionalSvgNumber("line", attributes, "stroke-width")
      );
    });

    this.svgCreators.set("text", (id, attributes, text) => {
      this.assertSvgAttributes("text", attributes, [
        "x",
        "y",
        "fill",
        "stroke",
        "stroke-width"
      ]);
      return new TextShape(
        id,
        this.svgNumber("text", attributes, "x"),
        this.svgNumber("text", attributes, "y"),
        text,
        attributes.get("fill"),
        attributes.get("stroke"),
        this.optionalSvgNumber("text", attributes, "stroke-width")
      );
    });

    this.svgCreators.set("g", (id, attributes) => {
      this.assertSvgAttributes("g", attributes, [
        "fill",
        "stroke",
        "stroke-width"
      ]);
      return new GroupShape(
        id,
        attributes.get("fill"),
        attributes.get("stroke"),
        this.optionalSvgNumber("g", attributes, "stroke-width")
      );
    });
  }

  public create(
    type: string,
    id: string,
    parameters: readonly string[]
  ): Shape {
    const creator = this.creators.get(type);

    if (creator === undefined) {
      throw new ApplicationError(
        "UNKNOWN_SHAPE_TYPE",
        `unknown shape type: ${type} (is the plugin loaded?)`
      );
    }

    return creator(id, parameters);
  }

  public restore(snapshot: ShapeSnapshot): Shape {
    const restorer = this.restorers.get(snapshot.kind);

    if (restorer === undefined) {
      throw this.invalidSnapshot(snapshot.kind);
    }

    return restorer(snapshot);
  }

  public createFromSvg(
    tag: string,
    id: string,
    attributes: ReadonlyMap<string, string>,
    text = ""
  ): Shape {
    const creator = this.svgCreators.get(tag);

    if (creator === undefined) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `unknown SVG element: ${tag}`
      );
    }

    return creator(id, attributes, text);
  }

  private invalidSnapshot(kind: string): ApplicationError {
    return new ApplicationError(
      "INVALID_SNAPSHOT",
      `unknown snapshot shape type: ${kind}`
    );
  }

  private assertSvgAttributes(
    tag: string,
    attributes: ReadonlyMap<string, string>,
    allowed: readonly string[]
  ): void {
    const allowedNames = new Set(allowed);

    for (const name of attributes.keys()) {
      if (!allowedNames.has(name)) {
        throw new ApplicationError(
          "INVALID_ARGUMENT",
          `unsupported SVG attribute: ${name} on <${tag}>`
        );
      }
    }
  }

  private svgNumber(
    tag: string,
    attributes: ReadonlyMap<string, string>,
    name: string
  ): number {
    const raw = attributes.get(name);

    if (raw === undefined) {
      return 0;
    }

    return this.parseSvgNumber(tag, name, raw);
  }

  private optionalSvgNumber(
    tag: string,
    attributes: ReadonlyMap<string, string>,
    name: string
  ): number | undefined {
    const raw = attributes.get(name);
    return raw === undefined
      ? undefined
      : this.parseSvgNumber(tag, name, raw);
  }

  private parseSvgNumber(tag: string, name: string, raw: string): number {
    const normalized = raw.trim();
    const decimalPattern =
      /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

    if (normalized.length === 0 || !decimalPattern.test(normalized)) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `invalid ${name} on <${tag}>: ${raw}`
      );
    }

    const value = Number(normalized);

    if (!Number.isFinite(value)) {
      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `invalid ${name} on <${tag}>: ${raw}`
      );
    }

    return value;
  }
}
