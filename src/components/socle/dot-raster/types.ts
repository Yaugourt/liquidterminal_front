/**
 * The photograph's tone grid, built once from the image: one entry per square
 * cell of `block` source pixels, holding the step of the tone ramp that cell's
 * mean light falls on. The raster reads tones from it instead of the pixels.
 */
export interface PhotoCells {
  /** Source pixels per cell side. */
  block: number;
  cols: number;
  rows: number;
  /** Base64 bytes, one ramp step (0 to 255) per cell, row by row. */
  data: string;
}

/** A section's header photograph, with the data its dotted version needs. */
export interface SectionPhoto {
  /** Public path of the image. */
  src: string;
  alt: string;
  /** Credit line shown at the right of the tab bar. */
  credit: string;
  cells: PhotoCells;
}
