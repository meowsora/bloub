import type { Point } from "./silhouette.js";

/** Decimal places retained in normalized coordinates and radii. */
const SAMPLE_DECIMALS = 12;
/** Keep commas and commands separate so missing coordinates remain detectable. */
const PATH_TOKEN = /[MCLZ,]|[^\sMCLZ,]+/g;
/** A signed decimal coordinate in design units, with an optional exponent. */
const COORDINATE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/** Read one absolute contour. Keep closure separate so strokes can stay open. */
function parsePath(path: string) {
  const tokens = path.match(PATH_TOKEN) ?? [];
  if (tokens[0] !== "M") {
    throw new TypeError("Expected a path starting with M");
  }
  const closed = tokens.at(-1) === "Z";
  if (closed) {
    tokens.pop();
  }

  let index = 1;
  let curves = 0;

  function coordinate() {
    if (tokens[index] === "," && COORDINATE.test(tokens[index - 1]!)) {
      index++;
    }
    const token = tokens[index++] ?? "";
    const value = Number(token);
    if (!COORDINATE.test(token) || !Number.isFinite(value)) {
      throw new Error("Expected an SVG coordinate pair");
    }
    return value;
  }

  function point(): Point {
    return { x: coordinate(), y: coordinate() };
  }

  const controls = [point()];

  // Coincident handles let straight sides use the same sampler as curved segments.
  while (index < tokens.length) {
    const command = tokens[index++];
    if (command === "C") {
      curves++;
      controls.push(point(), point(), point());
    } else if (command === "L") {
      const end = point();
      controls.push(controls.at(-1)!, end, end);
    } else {
      throw new Error(`Unsupported SVG path command: ${command}`);
    }
  }

  return { controls, closed, curves };
}

/** Body profiles need an explicit closing segment for the cubic sampler. */
function pathControls(path: string): Point[] {
  const { controls, closed } = parsePath(path);
  if (!closed) {
    throw new TypeError("Expected a closed SVG path");
  }
  const start = controls[0]!;
  const end = controls.at(-1)!;
  if (end.x !== start.x || end.y !== start.y) {
    controls.push(end, start, start);
  }
  return controls;
}

/** Match the design export, including its conversion of negative zero to zero. */
function roundSample(value: number): number {
  const rounded = Number(value.toFixed(SAMPLE_DECIMALS));
  return rounded === 0 ? 0 : rounded;
}

export { parsePath, pathControls, roundSample };
