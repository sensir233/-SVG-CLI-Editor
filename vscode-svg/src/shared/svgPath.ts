/**
 * Whether a URI path or file name ends with the SVG extension.
 *
 * The check is case-insensitive so `diagram.SVG` behaves like `diagram.svg`.
 */
export function isSvgPath(path: string): boolean {
  return path.toLowerCase().endsWith(".svg");
}