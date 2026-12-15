import { EditorSession } from "../../src/application/EditorSession.js";
import type { EditorCommand } from "../../src/application/EditorCommand.js";
import type { DocumentSnapshotter } from "../../src/application/history/DocumentSnapshotter.js";
import type { SvgDocument } from "../../src/domain/SvgDocument.js";
import { createEditor } from "../../src/host/createEditor.js";

export function createTestEditor() {
  return createEditor((message) => {
    throw new Error(message);
  });
}

export class TestEditor {
  private readonly editor = createTestEditor();
  public readonly session = this.editor.session;

  public register(command: EditorCommand): void {
    this.editor.registry.register(command);
  }

  public listCommands(): readonly EditorCommand[] {
    return this.editor.registry.list();
  }

  public createSession(snapshotter: DocumentSnapshotter): EditorSession {
    return new EditorSession(this.editor.registry, snapshotter);
  }

  public execute(commandName: string, ...arguments_: string[]): string {
    return this.session.execute(commandName, arguments_).message;
  }

  public get document(): SvgDocument {
    if (this.session.document === undefined) {
      throw new Error("test document has not been initialized");
    }
    return this.session.document;
  }
}
