export interface ShapeSnapshot {
  readonly kind: string;
  readonly id: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly text?: string;
  readonly children: readonly ShapeSnapshot[];
}
