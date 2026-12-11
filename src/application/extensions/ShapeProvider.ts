import type { Shape } from "../../domain/Shape.js";

export interface ShapeInput {
  readonly id: string;
  readonly attributes: ReadonlyMap<string, string>;
  readonly text: string;
  readonly children: readonly Shape[];
}

/** Data shared by the SVG writer and the detached history snapshot. */
export interface ShapeState {
  readonly attributes: Readonly<Record<string, string | number | undefined>>;
  readonly text?: string;
}

export interface ShapeProvider {
  readonly name: string;
  readonly svgTag: string;
  readonly isContainer?: boolean;
  /** An unmarked provider may accept unrecognized data-kind values as its base tag. */
  readonly allowUnknownKind?: boolean;
  create(id: string, parameters: readonly string[]): Shape;
  read(input: ShapeInput): Shape;
  write(shape: Shape): ShapeState;
  summary(shape: Shape): string;
  details(shape: Shape, parentLabel: string): string;
  describeCreation?(shape: Shape): string;
}
