import * as vscode from "vscode";
import { isSvgPath } from "../shared/svgPath";
import {
  outlineLabel,
  SvgOutlineParser,
  type SvgOutlineNode
} from "./SvgOutlineParser";

const REFRESH_DELAY_MS = 150;

export class SvgDocumentSymbolProvider
  implements vscode.DocumentSymbolProvider, vscode.Disposable
{
  private readonly parser = new SvgOutlineParser();
  private readonly changeEmitter = new vscode.EventEmitter<void>();
  private readonly disposables: vscode.Disposable[] = [];
  private refreshTimer: NodeJS.Timeout | undefined;

  public readonly onDidChangeDocumentSymbols = this.changeEmitter.event;

  public constructor() {
    this.disposables.push(
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (isSvgDocument(event.document)) {
          this.scheduleRefresh();
        }
      })
    );
  }

  public provideDocumentSymbols(
    document: vscode.TextDocument
  ): vscode.DocumentSymbol[] {
    if (!isSvgDocument(document)) {
      return [];
    }

    try {
      return this.parser
        .parse(document.getText())
        .map((node) => toDocumentSymbol(node, document));
    } catch {
      // Malformed/incomplete input must never take down the extension host.
      return [];
    }
  }

  public dispose(): void {
    if (this.refreshTimer !== undefined) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = undefined;
    }

    this.changeEmitter.dispose();

    for (const disposable of this.disposables) {
      disposable.dispose();
    }
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer !== undefined) {
      clearTimeout(this.refreshTimer);
    }

    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = undefined;
      this.changeEmitter.fire();
    }, REFRESH_DELAY_MS);
  }
}

export function isSvgDocument(document: vscode.TextDocument): boolean {
  return document.uri.scheme === "file" && isSvgPath(document.uri.path);
}

function toDocumentSymbol(
  node: SvgOutlineNode,
  document: vscode.TextDocument
): vscode.DocumentSymbol {
  const range = new vscode.Range(
    document.positionAt(node.startOffset),
    document.positionAt(node.endOffset)
  );
  const selectionRange = new vscode.Range(
    document.positionAt(node.nameStartOffset),
    document.positionAt(node.nameEndOffset)
  );
  const symbol = new vscode.DocumentSymbol(
    outlineLabel(node),
    node.id === undefined ? "" : node.tag,
    isContainerTag(node.tag) ? vscode.SymbolKind.Namespace : vscode.SymbolKind.Object,
    range,
    selectionRange
  );

  symbol.children = node.children.map((child) =>
    toDocumentSymbol(child, document)
  );

  return symbol;
}

function isContainerTag(tag: string): boolean {
  return tag === "svg" || tag === "g" || tag === "defs" || tag === "symbol";
}