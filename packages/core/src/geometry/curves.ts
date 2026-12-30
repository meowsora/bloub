import type { Point } from "./silhouette.js";

/** Catalog contours are closed cubic paths with a repeated final anchor. */
function pathControls(path: string): Point[] {
  const values = path.match(/-?[\d.]+/g)!.map(Number);
  return Array.from({ length: values.length / 2 }, (_, i) => ({
    x: values[2 * i]!,
    y: values[2 * i + 1]!,
  }));
}

/** A closed run of cubic Béziers. Keep the first anchor of each segment only once. */
function sampleCubics(controls: readonly Point[], steps: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < controls.length - 1; i += 3) {
    const start = controls[i]!;
    const first = controls[i + 1]!;
    const second = controls[i + 2]!;
    const end = controls[i + 3]!;

    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const u = 1 - t;
      const a = u ** 3;
      const b = 3 * t * u ** 2;
      const c = 3 * t ** 2 * u;
      const d = t ** 3;
      points.push({
        x: a * start.x + b * first.x + c * second.x + d * end.x,
        y: a * start.y + b * first.y + c * second.y + d * end.y,
      });
    }
  }
  return points;
}

export { pathControls, sampleCubics };
