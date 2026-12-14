import type {
  DocumentSnapshot, Shape, ShapeSnapshot, TreeDecorationContext, TreeDecorator
} from "../../application/plugin-api.js";

interface Row {
  readonly node: ShapeSnapshot;
  readonly parentId: string | null;
  readonly index: number;
}

export class ModifiedStar implements TreeDecorator {
  public readonly name = "modified-star";
  private savedDocument: DocumentSnapshot | undefined;
  private readonly savedRows = new Map<string, Row>();
  private modifiedIds = new Set<string>();

  public prepare({ current, saved }: TreeDecorationContext): (shape: Shape | null) => string | undefined {
    // A successful save or read supplies a new immutable snapshot. Undo/redo reuse it.
    if (this.savedDocument !== saved) {
      this.savedRows.clear();
      this.indexSaved(saved?.rootChildren ?? [], null);
      this.savedDocument = saved;
    }

    // Keep previously prepared render callbacks independent of later renders.
    this.modifiedIds = new Set<string>();
    this.markChanges(current.rootChildren, null);
    const ids = this.modifiedIds;
    const rootModified = saved === undefined || ids.size > 0 ||
      saved.width !== current.width || saved.height !== current.height ||
      !this.sameChildOrder(current.rootChildren, saved.rootChildren);

    return (shape) => {
      const modified = shape === null ? rootModified : ids.has(shape.id);
      return modified ? "*" : undefined;
    };
  }

  private indexSaved(nodes: readonly ShapeSnapshot[], parentId: string | null): void {
    nodes.forEach((node, index) => {
      this.savedRows.set(node.id, { node, parentId, index });
      this.indexSaved(node.children, node.id);
    });
  }

  private markChanges(nodes: readonly ShapeSnapshot[], parentId: string | null): void {
    nodes.forEach((node, index) => {
      this.markChanges(node.children, node.id);
      const childModified = node.children.some(child => this.modifiedIds.has(child.id));
      if (childModified || this.differs({ node, parentId, index }, this.savedRows.get(node.id))) {
        this.modifiedIds.add(node.id);
      }
    });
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
