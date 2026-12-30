/** Width of a character of the 12 px mono face, px. */
export const SCALE_CHAR = 7.4;
/** Air between a mark of the scale and the drawing, px. */
export const SCALE_PAD = 8;

/** The column a chart keeps on its left for the marks of its scale, so neither a bar nor a line runs under them. */
export function scaleGutter(marks: readonly string[]): number {
  return marks.length === 0 ? 0 : Math.ceil(Math.max(...marks.map((mark) => mark.length)) * SCALE_CHAR) + SCALE_PAD;
}
