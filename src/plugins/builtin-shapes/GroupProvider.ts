import { CommandArguments } from "../../application/plugin-api.js";
import type { ShapeInput, SvgAttributes } from "../../application/plugin-api.js";
import { GroupShape } from "../../domain/shapes/GroupShape.js";
import { BuiltinShapeProvider } from "./BuiltinShapeProvider.js";

export class GroupProvider extends BuiltinShapeProvider<GroupShape> {
  public readonly name = "g";
  public readonly allowUnknownKind = true;
  public readonly isContainer = true;
  protected readonly model = GroupShape;
  protected readonly geometry = [];

  public create(id: string, parameters: readonly string[]): GroupShape {
    const args = new CommandArguments(parameters, "create g <id> [in <containerId>]");
    args.requireExactCount(0);
    return new GroupShape(id);
  }

  protected fromSvg(input: ShapeInput, attrs: SvgAttributes): GroupShape {
    return new GroupShape(input.id, ...attrs.style());
  }

  protected measure(_shape: GroupShape): Readonly<Record<string, number>> {
    return {};
  }

  protected summaryGeometry(_shape: GroupShape): string {
    return "";
  }
}
