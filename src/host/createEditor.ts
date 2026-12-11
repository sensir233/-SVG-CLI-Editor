import { CommandRegistry } from "../application/CommandRegistry.js";
import { EditorSession } from "../application/EditorSession.js";
import { ShapeFactory } from "../application/ShapeFactory.js";
import { ShowFormatter } from "../application/ShowFormatter.js";
import { TreeFormatter } from "../application/TreeFormatter.js";
import { InitCommand } from "../application/commands/InitCommand.js";
import { CreateShapeCommand } from "../application/commands/CreateShapeCommand.js";
import { DeleteShapeCommand } from "../application/commands/DeleteShapeCommand.js";
import { MoveShapeCommand } from "../application/commands/MoveShapeCommand.js";
import { ScaleShapeCommand } from "../application/commands/ScaleShapeCommand.js";
import { SetAttributeCommand } from "../application/commands/SetAttributeCommand.js";
import { GroupCommand } from "../application/commands/GroupCommand.js";
import { UngroupCommand } from "../application/commands/UngroupCommand.js";
import { AddToGroupCommand } from "../application/commands/AddToGroupCommand.js";
import { FrontCommand } from "../application/commands/FrontCommand.js";
import { BackCommand } from "../application/commands/BackCommand.js";
import { ReadCommand } from "../application/commands/ReadCommand.js";
import { SaveCommand } from "../application/commands/SaveCommand.js";
import { CanvasCommand } from "../application/commands/CanvasCommand.js";
import { TreeCommand } from "../application/commands/TreeCommand.js";
import { ShowCommand } from "../application/commands/ShowCommand.js";
import { UndoCommand } from "../application/commands/UndoCommand.js";
import { RedoCommand } from "../application/commands/RedoCommand.js";
import { HelpCommand } from "../application/commands/HelpCommand.js";
import { AttributeHandlers } from "../application/extensions/AttributeHandlers.js";
import { ExtensionRegistry } from "../application/extensions/ExtensionRegistry.js";
import { DocumentSnapshotter } from "../application/history/DocumentSnapshotter.js";
import { SvgDocumentReader } from "../svg/SvgDocumentReader.js";
import { SvgDocumentWriter } from "../svg/SvgDocumentWriter.js";
import builtinShapes from "../plugins/builtin-shapes/index.js";
import builtinShapeManifest from "../plugins/builtin-shapes/package.json" with { type: "json" };
import { PluginLoader } from "./PluginLoader.js";

export function createEditor(print: (message: string) => void) {
  const extensions = new ExtensionRegistry();
  const registry = new CommandRegistry(extensions);
  const shapes = new ShapeFactory(extensions);
  const snapshotter = new DocumentSnapshotter(shapes);
  const loader = new PluginLoader(extensions, print);
  const commands = [
    new InitCommand(),
    new CreateShapeCommand(shapes),
    new DeleteShapeCommand(),
    new MoveShapeCommand(),
    new ScaleShapeCommand(),
    new SetAttributeCommand(new AttributeHandlers(extensions)),
    new GroupCommand(),
    new UngroupCommand(),
    new AddToGroupCommand(),
    new FrontCommand(),
    new BackCommand(),
    new ReadCommand(new SvgDocumentReader(shapes)),
    new SaveCommand(new SvgDocumentWriter(shapes)),
    new CanvasCommand(),
    new TreeCommand(new TreeFormatter(shapes, extensions, snapshotter)),
    new ShowCommand(new ShowFormatter(shapes)),
    new UndoCommand(),
    new RedoCommand(),
    new HelpCommand(registry)
  ];

  loader.activateCode({ manifest: builtinShapeManifest, implementation: builtinShapes });
  loader.activateCode({
    manifest: { name: "builtin-commands", contributes: { commands: commands.map(({ name }) => name) } },
    implementation: {
      activate(context) {
        for (const command of commands) {
          context.register("commands", command);
        }
      }
    }
  });
  return { session: new EditorSession(registry, snapshotter), registry, shapes, loader };
}
