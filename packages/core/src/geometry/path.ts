import type { Point } from "./silhouette.js";

/** Numbers that follow each supported command. */
const VALUE_COUNTS: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, Z: 0 };
/** Position before each command letter. The letter `e` marks an exponent. */
const COMMAND_START = /(?=[a-df-z])/i;

function parseCommand(source: string) {
  const name = source.charAt(0);
  const count = VALUE_COUNTS[name];
  if (count === undefined) {
    throw new TypeError(`Unsupported path command: ${name}`);
  }
  const values = source
    .slice(1)
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
  if (values.length !== count || !values.every(Number.isFinite)) {
    throw new TypeError(`Invalid path coordinates: ${source.trim()}`);
  }
  return { name, values };
}

/** Read one closed contour as cubic Béziers. The final anchor repeats the first. */
function parsePath(path: string): Point[] {
  const source = path.trim();
  if (!source.startsWith("M") || !source.endsWith("Z")) {
    throw new TypeError("Path must start with M and end with Z");
  }

  const [move, ...commands] = source.slice(0, -1).split(COMMAND_START).map(parseCommand);
  const start = { x: move!.values[0]!, y: move!.values[1]! };
  const controls: Point[] = [start];
  let from: Point = start;

  // Coincident handles let straight sides use the same sampler as curves.
  function lineTo(to: Point) {
    controls.push(from, to, to);
    from = to;
  }

  for (const { name, values } of commands) {
    const [a, b, c, d, x, y] = values as [number, number, number, number, number, number];
    switch (name) {
      case "L":
        lineTo({ x: a, y: b });
        break;
      case "H":
        lineTo({ x: a, y: from.y });
        break;
      case "V":
        lineTo({ x: from.x, y: a });
        break;
      case "C":
        from = { x, y };
        controls.push({ x: a, y: b }, { x: c, y: d }, from);
        break;
      default:
        throw new TypeError("Path must contain a single contour");
    }
  }
  if (from.x !== start.x || from.y !== start.y) {
    lineTo(start);
  }
  return controls;
}

export { parsePath };
