import { expect, test } from "vitest";

import { CONTOURS } from "../../packages/core/src/catalog/contours.js";
import { RADIAL_SAMPLES } from "../../packages/core/src/constants.js";
import { parsePath } from "../../packages/core/src/geometry/path.js";
import { createEngine, defineShape, SHAPES } from "../../packages/core/src/index.js";
import type { ShapeOptions } from "../../packages/core/src/index.js";

const DIAMOND = "M 0 -100 L 100 0 L 0 100 L -100 0 Z";
const SQUARE = "M -80 -80 L 80 -80 L 80 80 L -80 80 Z";
/** Sample indices clockwise from the positive x-axis. */
const DOWN = RADIAL_SAMPLES / 4;
const LEFT = RADIAL_SAMPLES / 2;
const UP = 3 * DOWN;

test("a preset contour gives a custom shape the same body and eye clearance", () => {
  for (const [id, path] of Object.entries(CONTOURS)) {
    const preset = SHAPES.find((shape) => shape.id === id)!;
    const shape = defineShape({ path });
    expect(shape.radii, id).toEqual(preset.radii);
    expect(shape.safeRadii, id).toEqual(preset.safeRadii);
  }
});

test("straight sides keep their exact distance from the center", () => {
  const { radii } = defineShape({ path: DIAMOND });
  for (const corner of [0, DOWN, LEFT, UP]) {
    expect(radii[corner]).toBeCloseTo(1);
    expect(radii[corner + DOWN / 2]).toBeCloseTo(Math.SQRT1_2);
  }
});

test("horizontal and vertical commands match explicit lines", () => {
  expect(parsePath("M -80 -80 H 80 V 80 H -80 V -80 Z")).toEqual(
    parsePath("M -80 -80 L 80 -80 L 80 80 L -80 80 L -80 -80 Z"),
  );
  expect(parsePath("M -80 -80 H 80 V 80 H -80 Z")).toEqual(parsePath(SQUARE));
});

test("paths accept compact commands, commas, exponents and line breaks", () => {
  expect(parsePath("M-8e1,-80L80,-80L8E1 80\n  L-80 80Z\n")).toEqual(parsePath(SQUARE));
});

test("a viewBox centers its contour and fits the longer side", () => {
  const path = "M 10 40 C 10 27 50 27 50 40 C 50 53 10 53 10 40 Z";
  const centered = "M -100 0 C -100 -65 100 -65 100 0 C 100 65 -100 65 -100 0 Z";
  const { radii } = defineShape({ path, viewBox: [10, 20, 40, 40] });
  defineShape({ path: centered }).radii.forEach((radius, i) => {
    expect(radii[i]).toBeCloseTo(radius, 9);
  });

  const wide = defineShape({ path: "M 0 0 H 40 V 20 H 0 Z", viewBox: [0, 0, 40, 20] });
  expect(wide.radii[0]).toBeCloseTo(1);
  expect(wide.radii[DOWN]).toBeCloseTo(0.5);
  const tall = defineShape({ path: "M 0 0 H 20 V 40 H 0 Z", viewBox: [0, 0, 20, 40] });
  expect(tall.radii[0]).toBeCloseTo(0.5);
  expect(tall.radii[DOWN]).toBeCloseTo(1);
});

test("a gap behind an overhang is filled to the outermost edge", () => {
  const { radii } = defineShape({ path: "M -30 -80 H 30 V 30 H -10 V 60 H 30 V 80 H -30 Z" });
  expect(radii[0]).toBeCloseTo(0.3);
  expect(radii[DOWN]).toBeCloseTo(0.8);
});

test("a thin contour keeps its body without room for eyes", () => {
  const shape = defineShape({ path: "M 0 0 H 100 V 10 H 0 Z", viewBox: [0, 0, 100, 10] });
  expect(shape.radii[0]).toBeCloseTo(1);
  expect(createEngine({ shape }).sample(0).eyes).toEqual([]);
});

test("placement and clearance options also apply to paths", () => {
  const shape = defineShape({ path: DIAMOND, safeRadii: [0], zoom: 0.8, faceY: 0.1 });
  expect(shape).toMatchObject({ zoom: 0.8, faceY: 0.1 });
  expect(shape.safeRadii.every((radius) => radius === 0)).toBe(true);
});

test.each([
  ["", /start with M/],
  ["L 0 0 Z", /start with M/],
  ["M 0 0 L 10 0", /end with Z/],
  ["M 0 0", /end with Z/],
  ["M 0 0 L 10 0 z", /end with Z/],
  ["M Z", /Invalid path coordinates: M/],
  ["M 0 -100 l 100 100 Z", /Unsupported path command: l/],
  ["M 0 -100 A 100 100 0 1 1 0 100 Z", /Unsupported path command: A/],
  ["5 M 0 0 Z", /start with M/],
  ["M 0 0 L 10 Z", /Invalid path coordinates: L 10/],
  ["M 0 0 L 1 2 3 4 Z", /Invalid path coordinates/],
  ["M 0 0 L 1-2 3 Z", /Invalid path coordinates/],
  ["M 0 0 L 1e999 0 Z", /Invalid path coordinates/],
  [`${DIAMOND} ${SQUARE}`, /single contour/],
  ["M 0 -100 M 100 0 L 0 100 Z", /single contour/],
])("the parser rejects %j", (path, message) => {
  expect(() => defineShape({ path })).toThrow(message);
});

test.each([
  ["outside the contour", { path: "M 10 10 L 20 10 L 20 20 Z" }],
  ["on a corner", { path: "M 0 0 L 20 0 L 0 20 Z" }],
  ["on an edge", { path: "M -50 0 H 50 V 50 H -50 Z" }],
  [
    "on an edge after rounding",
    {
      path: "M 0.37 0.43999999999999995 L 0.9299999999999999 0.8599999999999999 L 0.3 1 Z",
      viewBox: [0.3, 0.3, 0.7, 0.7],
    },
  ],
  ["of an empty contour", { path: "M 0 0 Z" }],
] satisfies [string, ShapeOptions][])("a center %s is rejected", (_, options) => {
  expect(() => defineShape(options)).toThrow(/surround the center/);
});

test("a viewBox needs finite coordinates and positive dimensions", () => {
  for (const viewBox of [
    [0, 0, -1, 10],
    [0, 0, 10, 0],
    [Infinity, 0, 10, 10],
    [0, NaN, 10, 10],
    [0, 0, NaN, 10],
  ] as const) {
    expect(() => defineShape({ path: DIAMOND, viewBox })).toThrow(/Invalid viewBox/);
  }
});
