import { expect, expectTypeOf, test } from "vitest";

import {
  ACTIONS,
  createEngine,
  defineExpression,
  defineState,
  EXPRESSIONS,
  expressionAt,
} from "../../packages/core/src/index.js";
import type { Expression, EyeShape, HeadGaze } from "../../packages/core/src/index.js";

test("presets expose read-only eyes and gaze", () => {
  expectTypeOf(EXPRESSIONS).toEqualTypeOf<readonly Expression[]>();
  expectTypeOf<Expression["eyes"]>().toEqualTypeOf<readonly [EyeShape, EyeShape]>();
  expectTypeOf<HeadGaze>().toEqualTypeOf<Readonly<HeadGaze>>();
  expectTypeOf<EyeShape>().toEqualTypeOf<Readonly<EyeShape>>();
});

test.each(["center", "up", "side"] as const)(
  "applying the %s view keeps the preset and its automatic gaze unchanged",
  (view) => {
    const preset = EXPRESSIONS[0]!;
    const before = structuredClone(preset);
    const face = expressionAt(preset, view, 32);

    expect(face.gaze).not.toEqual(before.gaze);
    expect(expressionAt(preset, "auto", 32).gaze).toEqual(before.gaze);
    expect(preset).toEqual(before);
  },
);

test("a derived expression preserves motion through view and size changes", () => {
  const base = defineExpression({ from: "smile", motion: { durationScale: 2 } });
  const derived = defineExpression({ from: base, left: { open: 0.5 } });
  const sized = expressionAt(derived, "side", 32);

  expect(base.eyes[0].open).toBe(1);
  expect(sized.eyes[0].open).toBe(0.5);
  expect(sized.eyes[1].open).toBe(1);
  for (const action of ACTIONS) {
    expect(action.durationFor(sized)).toBe(action.durationFor(base));
  }
});

test("raw faces and blink targets resolve missing eye fields before animation", () => {
  const shape = { width: 0.2, height: 0.3, open: 1, tilt: 0 };
  const face = defineExpression({
    from: { gaze: { yaw: 0, pitch: 0, roll: 0 }, gap: 0.5, eyes: [shape, shape] },
    blink: () => ({ ...shape, height: 0.1 }),
  });
  const state = defineState({
    duration: 1,
    pose(_, p) {
      p.close("both", 0.5);
      for (const eye of p.eyes) {
        expectTypeOf(eye).toEqualTypeOf<Required<EyeShape>>();
        expect(eye).toMatchObject({ bend: 0, dy: 0, oval: 0 });
      }
    },
  });
  const frame = createEngine({ expression: face, state }).sample(0);
  expect(frame.eyes[0]?.height).toBeCloseTo(0.2);
});

test("an application ID on a plain face does not select a motion profile", () => {
  const { gaze, gap, eyes } = EXPRESSIONS[0]!;
  const face = { id: "portrait", gaze, gap, eyes };
  const plain = { gaze, gap, eyes };
  expect(expressionAt(face, "center", 32)).toEqual(expressionAt(plain, "center", 32));
  expect(createEngine({ expression: face }).sample(0)).toEqual(
    createEngine({ expression: plain }).sample(0),
  );
  for (const action of ACTIONS) {
    expect(action.durationFor(face)).toBe(action.durationFor(plain));
  }
});

test("copying a custom expression keeps its style and resolves replacement eye data", () => {
  const base = defineExpression({ from: "smile", motion: { durationScale: 2 } });
  const eye = { width: 0.3, height: 0.4, open: 1, tilt: 0 };
  const copy = { ...base, eyes: [eye, eye] as const };
  const face = expressionAt(copy, "center", 32);
  expect(face.eyes[0]).toMatchObject({ dy: 0, bend: 0, oval: 0 });
  expect(createEngine({ expression: copy }).sample(0, 32).eyes).toHaveLength(2);
  for (const action of ACTIONS) {
    expect(action.durationFor(face)).toBe(action.durationFor(base));
  }
});
