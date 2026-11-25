import * as vscode from "vscode";
import { SvgFileDecorationProvider } from "./fileDecoration/SvgFileDecorationProvider";
import { SvgDocumentSymbolProvider } from "./outline/SvgDocumentSymbolProvider";

export function activate(context: vscode.ExtensionContext): void {
  const outlineProvider = new SvgDocumentSymbolProvider();

  context.subscriptions.push(
    vscode.window.registerFileDecorationProvider(
      new SvgFileDecorationProvider()
    ),
    outlineProvider,
    vscode.languages.registerDocumentSymbolProvider(
      { pattern: "**/*.svg" },
      outlineProvider,
      { label: "SVG" }
    )
  );
}

export function deactivate(): void {
  // All registrations are disposed through context.subscriptions.
}