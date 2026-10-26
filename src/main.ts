import { CliApplication } from "./cli/CliApplication.js";
import { CommandRegistry } from "./application/CommandRegistry.js";
import { AddToGroupCommand } from "./application/commands/AddToGroupCommand.js";
import { BackCommand } from "./application/commands/BackCommand.js";
import { CanvasCommand } from "./application/commands/CanvasCommand.js";
import { CreateShapeCommand } from "./application/commands/CreateShapeCommand.js";
import { DeleteShapeCommand } from "./application/commands/DeleteShapeCommand.js";
import { FrontCommand } from "./application/commands/FrontCommand.js";
import { GroupCommand } from "./application/commands/GroupCommand.js";
import { HelpCommand } from "./application/commands/HelpCommand.js";
import { InitCommand } from "./application/commands/InitCommand.js";
import { MoveShapeCommand } from "./application/commands/MoveShapeCommand.js";
import { ReadCommand } from "./application/commands/ReadCommand.js";
import { RedoCommand } from "./application/commands/RedoCommand.js";
import { SaveCommand } from "./application/commands/SaveCommand.js";
import { ScaleShapeCommand } from "./application/commands/ScaleShapeCommand.js";
import { SetAttributeCommand } from "./application/commands/SetAttributeCommand.js";
import { ShowCommand } from "./application/commands/ShowCommand.js";
import { TreeCommand } from "./application/commands/TreeCommand.js";
import { UngroupCommand } from "./application/commands/UngroupCommand.js";
import { UndoCommand } from "./application/commands/UndoCommand.js";
import { EditorSession } from "./application/EditorSession.js";
import { DocumentSnapshotter } from "./application/history/DocumentSnapshotter.js";
import { ShapeFactory } from "./application/ShapeFactory.js";
import { SvgDocumentReader } from "./svg/SvgDocumentReader.js";
import { SvgDocumentWriter } from "./svg/SvgDocumentWriter.js";

const shapeFactory = new ShapeFactory();
const reader = new SvgDocumentReader(shapeFactory);
const writer = new SvgDocumentWriter();
const registry = new CommandRegistry();

registry.register(new InitCommand());
registry.register(new CreateShapeCommand(shapeFactory));
registry.register(new DeleteShapeCommand());
registry.register(new MoveShapeCommand());
registry.register(new ScaleShapeCommand());
registry.register(new SetAttributeCommand());
registry.register(new GroupCommand());
registry.register(new UngroupCommand());
registry.register(new AddToGroupCommand());
registry.register(new FrontCommand());
registry.register(new BackCommand());
registry.register(new ReadCommand(reader));
registry.register(new SaveCommand(writer));
registry.register(new CanvasCommand());
registry.register(new TreeCommand());
registry.register(new ShowCommand());
registry.register(new UndoCommand());
registry.register(new RedoCommand());
registry.register(new HelpCommand(registry));

const session = new EditorSession(
  registry,
  new DocumentSnapshotter(shapeFactory)
);
const cli = new CliApplication(session, process.stdin, process.stdout);

await cli.run();
