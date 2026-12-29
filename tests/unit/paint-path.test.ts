import { expect, expectTypeOf, test } from "vitest";

import { MAX_PATH_POINTS } from "../../packages/core/src/constants.js";
import { pathControls } from "../../packages/core/src/geometry/path.js";
import type { PathData, PathStyle } from "../../packages/core/src/player/index.js";
import { createPathReader } from "../../packages/core/src/webgl/paint-path.js";

const stroke = "#ff0000";
const triangle = "M0 0 L50 0 L0 50 Z";

test("open cubic strokes retain both endpoints without relaxing the closed body contract", () => {
  const read = createPathReader();
  const curve = "M 0,0 C 0,40 40,40 40,0";
  const path = read(curve, { stroke, strokeWidth: 4 });
  expect(path.closed).toBe(false);
  expect(path.points[0]).toEqual({ x: 0, y: 0 });
  expect(path.points.at(-1)).toEqual({ x: 40, y: 0 });
  expect(path.points.some((point) => point.y > 29)).toBe(true);
  expect(path.stroke).toEqual([1, 0, 0]);
  expect(path.halfWidth).toBeCloseTo(0.02);
  expect(read(curve + " Z", { stroke }).closed).toBe(true);
  expect(() => pathControls(curve)).toThrow(/closed/);
});

test("repeated strings reuse geometry across transforms while mutable point arrays stay live", () => {
  const read = createPathReader();
  const path = read(triangle, { fill: stroke });
  const mirror = read(triangle, { stroke, scaleX: -1, x: 15, y: 30, clip: "body" });
  expect(mirror.points).toBe(path.points);
  expect(mirror.points).toHaveLength(3);
  expect(mirror.local).toEqual({ x: 0.15, y: 0.3, scaleX: -0.01, scaleY: 0.01 });
  expect(mirror.clipped).toBe(true);
  expect(path.clipped).toBe(false);
  const end: [number, number] = [10, 20];
  const points: PathData = [[0, 0], end];
  expect(read(points, { stroke }).points[1]?.x).toBe(10);
  end[0] = 50;
  expect(read(points, { stroke }).points[1]?.x).toBe(50);
  for (let i = 0; i < 100; i++) {
    read(`M0 0 L${i} 0`, { stroke });
  }
  expect(read(triangle, { stroke }).points).not.toBe(path.points);
});

test("paths stay within the shader budget without silently truncating endpoints", () => {
  const read = createPathReader();
  const points = Array.from({ length: MAX_PATH_POINTS }, (_, i) => [i, i] as const);
  expect(read(points, { stroke }).points).toHaveLength(MAX_PATH_POINTS);
  expect(() => read([...points, [0, 0]], { stroke })).toThrow(RangeError);
  const line = "M0 0" + " L1 1".repeat(MAX_PATH_POINTS - 1);
  expect(read(line, { stroke }).points).toHaveLength(MAX_PATH_POINTS);
  expect(() => read(line + " L2 2", { stroke })).toThrow(RangeError);
  const curve = " C1 5 4 6 9 7";
  const mixed = read("M0 0" + curve.repeat(10) + " L10 8", { stroke });
  expect(mixed.points.length).toBeLessThanOrEqual(MAX_PATH_POINTS);
  expect(mixed.points.at(-1)).toEqual({ x: 10, y: 8 });
  expect(() => read("M0 0" + curve.repeat(MAX_PATH_POINTS), { stroke })).toThrow(RangeError);
});

test("invalid geometry and styles fail before drawing", () => {
  const read = createPathReader();
  expectTypeOf<{}>().not.toExtend<PathStyle>();
  expectTypeOf<{ fill: "#ffffff"; strokeWidth: number }>().not.toExtend<PathStyle>();
  for (const data of [
    "M0 0",
    "M0 0 Q5 1 2 3",
    "M0 0 L5",
    triangle + triangle,
    "L0 1",
    "M0 0 L1 Infinity",
    [],
    [
      [1, 0],
      [0, NaN],
    ],
  ] as const) {
    expect(() => read(data, { stroke })).toThrow();
  }
  expect(() => read("M0 0 L1 2", { fill: stroke })).toThrow(RangeError);
  for (const style of [
    {},
    { stroke: "#abc" },
    { fill: [0, -1, 1] },
    { fill: [1, NaN, 0] },
    { stroke, strokeWidth: 0 },
    { stroke, strokeWidth: Infinity },
    { fill: stroke, strokeWidth: 1 },
    { stroke, x: NaN },
    { stroke, scaleY: Infinity },
    { stroke, clip: "eyes" },
    { stroke, width: 1 },
  ]) {
    expect(() => read(triangle, style as PathStyle)).toThrow();
  }
});

test("path coordinates accept signed decimals and exponents", () => {
  const read = createPathReader();
  const path = read("M-.5,+.25 L1e2,-2.5E-1", { stroke });
  expect(path.points).toEqual([
    { x: -0.5, y: 0.25 },
    { x: 100, y: -0.25 },
  ]);
});

test("single commas can separate coordinates and cubic control points", () => {
  const read = createPathReader();
  const mixed = "M0 , 0L5,7C8, 9,\n10 ,11,12,13Z";
  const spaced = "M 0 0 L 5 7 C 8 9 10 11 12 13 Z";
  expect(read(mixed, { stroke })).toEqual(read(spaced, { stroke }));
  expect(pathControls(mixed)).toEqual(pathControls(spaced));
});

test.each([
  "M,0 0 L5 7",
  "M0 0 L,5 7",
  "M0 0 C,1 2 3 4 5 6",
  "M0 0 L5,,7",
  "M0 0 L5, ,7",
  "M0 0 C1 2,,3 4 5 6",
  "M0 0, L5 7",
  "M0 0 L5 7, Z",
  "M0 0 L5 7,",
])("rejects misplaced or repeated commas in %s", (data) => {
  const read = createPathReader();
  expect(() => read(data, { stroke })).toThrow();
});

test.each(["M0 0 L5,", "M0 0 C1 2 3 4 5,", "M0 0 L0x10 1", "M0 0 L1 0b10", "M0 0 L1e400 1"])(
  "rejects invalid coordinates in %s",
  (data) => {
    const read = createPathReader();
    expect(() => read(data, { stroke })).toThrow(/coordinate/);
  },
);
