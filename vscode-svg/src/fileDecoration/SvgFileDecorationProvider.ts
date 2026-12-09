import * as vscode from "vscode";
import { isSvgPath } from "../shared/svgPath";

/**
 * Adds the UI-only `[]` badge to files whose name ends in `.svg`.
 * The file itself is never renamed or modified.
 */
export class SvgFileDecorationProvider
  implements vscode.FileDecorationProvider
{
  public async provideFileDecoration(
    uri: vscode.Uri
  ): Promise<vscode.FileDecoration | undefined> {
    if (uri.scheme !== "file" || !isSvgPath(uri.path)) {
      return undefined;
    }

    try {
      const stat = await vscode.workspace.fs.stat(uri);

      if ((stat.type & vscode.FileType.Directory) !== 0) {
        return undefined;
      }
    } catch {
      return undefined;
    }

    return {
      badge: "[]",
      tooltip: "SVG file",
      propagate: false
    };
  }
}