import type { Shape } from "../../domain/Shape.js";
import type { StyledShape } from "../../domain/shapes/StyledShape.js";
import { ApplicationError, SvgAttributes } from "../../application/plugin-api.js";
import type { ShapeInput, ShapeProvider, ShapeState } from "../../application/plugin-api.js";

export abstract class BuiltinShapeProvider<T extends StyledShape> implements ShapeProvider {
  public abstract readonly name: string;
  protected abstract readonly model: abstract new (...parameters: never[]) => T;
  protected abstract readonly geometry: readonly string[];

  public get svgTag(): string {
    return this.name;
  }

  public abstract create(id: string, parameters: readonly string[]): T;

  public read(input: ShapeInput): T {
    const attrs = new SvgAttributes(this.name, input.attributes, this.geometry);
    const shape = this.fromSvg(input, attrs);
    for (const child of input.children) {
      shape.appendChild(child);
    }
    return shape;
  }

  public write(shape: Shape): ShapeState {
    const model = this.modelOf(shape);
    const attributes = { ...this.measure(model), ...SvgAttributes.styleOf(model) };
    const text = this.textOf(model);
    return text === undefined ? { attributes } : { attributes, text };
  }

  public summary(shape: Shape): string {
    const model = this.modelOf(shape);
    const geometry = this.summaryGeometry(model);
    const style = this.styles(model);
    return [`${this.name}#${model.id}`, geometry, style.join(" ")]
      .filter(Boolean).join("  ");
  }

  public details(shape: Shape, parentLabel: string): string {
    const model = this.modelOf(shape);
    const properties = Object.entries(this.measure(model)).map(([name, value]) => `${name}=${value}`);
    const text = this.textOf(model);
    const lines = [`${this.name}#${model.id}  parent=${parentLabel}`];
    if (properties.length > 0) {
      lines.push(`  ${properties.join(" ")}`);
    }
    if (text !== undefined) {
      lines.push(`  text=${JSON.stringify(text)}`);
    }
    lines.push(...this.styles(model).map((style) => `  ${style}`));
    return lines.join("\n");
  }

  protected abstract fromSvg(input: ShapeInput, attrs: SvgAttributes): T;
  protected abstract measure(shape: T): Readonly<Record<string, number>>;
  protected abstract summaryGeometry(shape: T): string;

  protected textOf(_shape: T): string | undefined {
    return undefined;
  }

  private styles(shape: T): string[] {
    return Object.entries(SvgAttributes.styleOf(shape)).flatMap(([name, value]) =>
      value === undefined ? [] : [`${name}=${value}`]);
  }

  private modelOf(shape: Shape): T {
    if (!(shape instanceof this.model)) {
      throw new ApplicationError("INVALID_ARGUMENT", `invalid shape for provider: ${this.name}`);
    }
    return shape;
  }
}
