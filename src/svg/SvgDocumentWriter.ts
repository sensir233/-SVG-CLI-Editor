import {
  existsSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { ApplicationError } from "../application/ApplicationError.js";
import type { DocumentWriter } from "../application/io/DocumentWriter.js";
import type { ShapeFactory } from "../application/ShapeFactory.js";
import type { SvgDocument } from "../domain/SvgDocument.js";
import { SvgShapeSerializer } from "./SvgShapeSerializer.js";

export class SvgDocumentWriter implements DocumentWriter {
  private readonly serializer: SvgShapeSerializer;

  public constructor(shapes: ShapeFactory) {
    this.serializer = new SvgShapeSerializer(shapes);
  }

  public write(document: SvgDocument, path: string): void {
    const xml = this.serialize(document);
    const temporaryPath = this.temporaryPath(path);

    try {
      writeFileSync(temporaryPath, xml, "utf8");
      this.replaceFile(temporaryPath, path);
    } catch {
      if (existsSync(temporaryPath)) {
        rmSync(temporaryPath, { force: true });
      }

      throw new ApplicationError(
        "INVALID_ARGUMENT",
        `cannot write file: ${path}`
      );
    }
  }

  private serialize(document: SvgDocument): string {
    const lines = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      `<svg xmlns="http://www.w3.org/2000/svg" width="${document.width}" height="${document.height}" viewBox="0 0 ${document.width} ${document.height}">`
    ];

    for (const shape of document.rootChildren) {
      lines.push(this.serializer.serialize(shape, 1));
    }

    lines.push("</svg>");
    return `${lines.join("\n")}\n`;
  }

  private replaceFile(temporaryPath: string, targetPath: string): void {
    if (!existsSync(targetPath)) {
      renameSync(temporaryPath, targetPath);
      return;
    }

    if (!statSync(targetPath).isFile()) {
      throw new Error("target path is not a regular file");
    }

    const backupPath = `${temporaryPath}.backup`;
    renameSync(targetPath, backupPath);

    try {
      renameSync(temporaryPath, targetPath);
    } catch (error) {
      renameSync(backupPath, targetPath);
      throw error;
    }

    try {
      rmSync(backupPath, { force: true });
    } catch {
      // The new target is already committed; leaving a backup is safer than
      // reporting failure and keeping a stale temporary transaction.
    }
  }

  private temporaryPath(path: string): string {
    const suffix = `${process.pid}-${Date.now()}-${Math.random()
      .toString(16)
      .slice(2)}`;
    return join(dirname(path), `.${basename(path)}.${suffix}.tmp`);
  }
}
