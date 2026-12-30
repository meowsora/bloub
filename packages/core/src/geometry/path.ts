import type { Point } from "./silhouette.js";

/** Decimal places retained in normalized coordinates and radii. */
const SAMPLE_DECIMALS = 12;

/** Catalog contours are closed cubic paths with a repeated final anchor. */
function pathControls(path: string): Point[] {
  const coordinates = path
    .slice(1, -1)
    .trim()
    .split(/[\sC]+/);
  const controls: Point[] = [];
  for (let i = 0; i < coordinates.length; i += 2) {
    controls.push({ x: Number(coordinates[i]), y: Number(coordinates[i + 1]) });
  }
  return controls;
}

/** Match the precision of the design export. */
function roundSample(value: number): number {
  return Number(value.toFixed(SAMPLE_DECIMALS));
}

export { pathControls, roundSample };
