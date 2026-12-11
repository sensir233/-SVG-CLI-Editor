import type {
  Shape, ShapeSnapshot, TreeDecorationContext, TreeDecorator
} from "../../application/plugin-api.js";

interface Row {
  readonly node: ShapeSnapshot;
  readonly parentId: string | null;
  readonly index: number;
}

export class ModifiedStar implements TreeDecorator {
  public readonly name = "modified-star";
  private modifiedIds = new Set<string>();
  private rootModified = false;

  public prepare({ current, saved }: TreeDecorationContext): (shape: Shape | null) => string | undefined {
    const savedRows = new Map<string, Row>();
    this.visit(saved?.rootChildren ?? [], null, (row) => {
      savedRows.set(row.node.id, row);
      return false;
    });

    this.modifiedIds = new Set<string>();
    const descendantModified = this.visit(current.rootChildren, null, (row, childModified) => {
      if (childModified || this.differs(row, savedRows.get(row.node.id))) {
        this.modifiedIds.add(row.node.id);
        return true;
      }
      return false;
    });
    this.rootModified = saved === undefined || descendantModified ||
      saved.width !== current.width || saved.height !== current.height ||
      !this.sameChildOrder(current.rootChildren, saved.rootChildren);

    const ids = this.modifiedIds;
    const root = this.rootModified;
    return (shape) => (shape === null ? root : ids.has(shape.id)) ? "*" : undefined;
  }

  private visit(
    nodes: readonly ShapeSnapshot[],
    parentId: string | null,
    mark: (row: Row, childModified: boolean) => boolean
  ): boolean {
    let modified = false;
    nodes.forEach((node, index) => {
      const childModified = this.visit(node.children, node.id, mark);
      modified = mark({ node, parentId, index }, childModified) || modified;
    });
    return modified;
  }

  private differs(current: Row, saved: Row | undefined): boolean {
    if (saved === undefined || current.parentId !== saved.parentId || current.index !== saved.index) {
      return true;
    }
    const left = current.node;
    const right = saved.node;
    const keys = Object.keys(left.attributes);
    return left.kind !== right.kind || left.text !== right.text ||
      keys.length !== Object.keys(right.attributes).length ||
      keys.some((key) => !Object.hasOwn(right.attributes, key) || left.attributes[key] !== right.attributes[key]) ||
      !this.sameChildOrder(left.children, right.children);
  }

  private sameChildOrder(left: readonly ShapeSnapshot[], right: readonly ShapeSnapshot[]): boolean {
    return left.length === right.length && left.every((child, index) => child.id === right[index]?.id);
  }
}
