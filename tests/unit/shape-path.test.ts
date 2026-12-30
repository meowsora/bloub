import { expect, expectTypeOf, test } from "vitest";

import { contours } from "../../packages/core/src/catalog/contours.js";
import { createEngine, defineShape, SHAPES } from "../../packages/core/src/index.js";
import type { ShapeOptions } from "../../packages/core/src/index.js";

const diamond = "M 0 -100 L 100 0 L 0 100 L -100 0 Z";

test("custom paths use the preset contour and eye clearance sampler", () => {
  const shape = defineShape({ path: contours.cloud, name: "puff", color: "blue" });
  const cloud = SHAPES.find((item) => item.id === "cloud")!;
  expect(shape.radii).toEqual(cloud.radii);
  expect(shape.safeRadii).toEqual(cloud.safeRadii);
  expect(shape.name).toBe("puff");
  expect(shape.color).toBe("blue");
  expect(Object.isFrozen(shape.radii)).toBe(true);
  expect(createEngine({ shape }).sample(0).eyes).toHaveLength(2);
});

test("a viewBox centers author coordinates and preserves the aspect ratio of cubic curves", () => {
  const path = "M -100 0 C -100 -65 100 -65 100 0 C 100 65 -100 65 -100 0 Z";
  const translated = defineShape({
    path: "M10,40 C10,27 50,27 50,40 C50,53 10,53 10,40 Z",
    viewBox: [10, 20, 40, 40],
  });
  expect(translated).toEqual(defineShape({ path }));
  const wide = defineShape({ path: "M0 10 L20 0 L40 10 L20 20 Z", viewBox: [0, 0, 40, 20] });
  expect(wide.radii[0]).toBeCloseTo(1);
  expect(wide.radii[wide.radii.length / 4]).toBeCloseTo(0.5);
});

test("path shapes keep explicit clearance and placement overrides", () => {
  const shape = defineShape({ path: diamond, safeRadii: [0], zoom: 0.8, faceY: 0.1 });
  expect(shape.zoom).toBe(0.8);
  expect(shape.faceY).toBe(0.1);
  expect(createEngine({ shape }).sample(0).eyes).toEqual([]);
});

test("paths must be closed, finite, nonempty and surround the center", () => {
  for (const path of [
    "",
    "M0 0 Z",
    "M0 0 L10 0",
    "M0 0 Q1 2 3 4 Z",
    "M0 0 L NaN 10 Z",
    "M 10 10 L 20 10 L 20 20 Z",
    "M 0 0 L 20 0 L 0 20 Z",
    "M -5 0 L 5 0 Z",
    diamond + diamond,
  ]) {
    expect(() => defineShape({ path }), path).toThrow();
  }
});

test("only paths accept a finite viewBox with positive dimensions", () => {
  expectTypeOf<{ radii: number[]; path: string }>().not.toExtend<ShapeOptions>();
  expectTypeOf<{ radius(): number; viewBox: [0, 0, 1, 1] }>().not.toExtend<ShapeOptions>();
  for (const viewBox of [
    [0, 0, -1, 10],
    [0, 0, 10, 0],
    [Infinity, 0, 10, 10],
    [0, 0, NaN, 1],
  ] as const) {
    expect(() => defineShape({ path: diamond, viewBox })).toThrow(/viewBox/);
  }
  for (const fields of [
    { radii: [1], path: diamond },
    { radius: () => 1, path: diamond },
    { path: 42 },
    {},
    { radii: [1], viewBox: [0, 0, 2, 2] },
    { path: diamond, viewBox: [0, 0] },
  ]) {
    expect(() => defineShape(fields as ShapeOptions)).toThrow(TypeError);
  }
});

test.each([
  { path: "M 0 -10 L 10 0 L 0 10 L -10 0 Z" },
  { path: "M 0 0 L 100 0 L 100 10 L 0 10 Z", viewBox: [0, 0, 100, 10] as const },
])("a narrow contour keeps its body without room for eyes: $path", (options) => {
  const shape = defineShape(options);
  expect(shape.radii.every((value) => value > 0)).toBe(true);
  expect(shape.safeRadii.every((value) => value === 0)).toBe(true);
  expect(createEngine({ shape }).sample(0).eyes).toEqual([]);
});

test("sparse samples on a large path still give bounded eye clearance", () => {
  const shape = defineShape({ path: "M 0 -5000 L 5000 0 L 0 5000 L -5000 0 Z" });
  expect(shape.safeRadii.every((value, i) => value >= 0 && value <= shape.radii[i]!)).toBe(true);
  expect(createEngine({ shape }).sample(0).eyes).toHaveLength(2);
});

test("only generated path clearance is bounded", () => {
  expect(() => defineShape({ path: diamond, safeRadii: [-1] })).toThrow(RangeError);
  expect(() => defineShape({ path: diamond, safeRadii: [Infinity] })).toThrow(RangeError);
});
