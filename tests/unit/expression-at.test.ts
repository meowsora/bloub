import { expect, expectTypeOf, test } from "vitest";

import {
  createEngine,
  defineExpression,
  EXPRESSIONS,
  expressionAt,
} from "../../packages/core/src/index.js";
import type { Expression, EyeShape, Face, HeadGaze } from "../../packages/core/src/index.js";

function eyeFixtures() {
  const values = { width: 0.3, height: 0.4, tilt: 7, open: 0.8, bend: 0.1, dy: 0.03, oval: 0.5 };
  class Eye implements EyeShape {
    readonly #shape = values;

    get width() {
      return this.#shape.width;
    }

    get height() {
      return this.#shape.height;
    }

    get tilt() {
      return this.#shape.tilt;
    }

    get open() {
      return this.#shape.open;
    }

    get bend() {
      return this.#shape.bend;
    }

    get dy() {
      return this.#shape.dy;
    }

    get oval() {
      return this.#shape.oval;
    }
  }

  const face = EXPRESSIONS[0]!;
  const source = { ...face, eyes: [new Eye(), new Eye()] as const };
  const plain = { ...face, eyes: [values, values] as const };
  return { source, plain };
}

test("optical sizing keeps eye geometry exposed by prototype getters", () => {
  const { source, plain } = eyeFixtures();
  const scaled = expressionAt(source, "center", 32);
  const expected = expressionAt(plain, "center", 32);
  expect(scaled.eyes).toEqual(expected.eyes);
  expect(createEngine({ expression: scaled }).sample(0)).toEqual(
    createEngine({ expression: expected }).sample(0),
  );
  expect(source.eyes[0].width).toBe(plain.eyes[0].width);
});

test("a derived expression keeps inherited geometry and applies getter-backed overrides", () => {
  const { source, plain } = eyeFixtures();
  class Lid {
    get open() {
      return 0.3;
    }
  }

  const derived = defineExpression({ from: source, left: new Lid() });
  expect(derived.eyes).toEqual([{ ...plain.eyes[0], open: 0.3 }, plain.eyes[1]]);
  expect(source.eyes[0].open).toBe(plain.eyes[0].open);
});

test("animated poses can adjust eyes supplied through getters", () => {
  const { source, plain } = eyeFixtures();
  for (const state of ["listen", "speak"] as const) {
    const avatar = createEngine({ expression: source, state });
    const control = createEngine({ expression: plain, state });
    expect(avatar.sample(0.3, 64)).toEqual(control.sample(0.3, 64));
  }
});

test("a partial view overrides only the requested gaze angle on a class instance", () => {
  class Gaze {
    get yaw() {
      return 10;
    }

    get pitch() {
      return 5;
    }

    get roll() {
      return -2;
    }
  }

  class View {
    get yaw() {
      return 20;
    }
  }

  const face = { ...EXPRESSIONS[0]!, gaze: new Gaze() };
  expect(expressionAt(face, new View(), 32).gaze).toEqual({ yaw: 20, pitch: 5, roll: -2 });
  expect(face.gaze.yaw).toBe(10);
});

test("sizing a face returns geometry without unrelated methods", () => {
  const { gaze, gap, eyes } = EXPRESSIONS[0]!;
  const face = { gaze, gap, eyes, eyeWidth: () => eyes[0].width };
  const sized = expressionAt(face, "center", 32);

  expectTypeOf(sized).toEqualTypeOf<Face>();
  expect(sized).not.toHaveProperty("eyeWidth");
  expect(sized.eyes[0].width).toBeGreaterThan(face.eyeWidth());
});

test("a private preset ID survives sizing and playback transitions", () => {
  const smile = EXPRESSIONS.find((face) => face.id === "smile")!;
  class Portrait implements Expression {
    readonly #preset = smile;
    readonly eyes = smile.eyes;
    readonly gap = smile.gap;
    readonly gaze = smile.gaze;

    get id() {
      return this.#preset.id;
    }
  }

  for (const view of ["auto", "center", { yaw: 15 }] as const) {
    const sized = expressionAt(new Portrait(), view, 32);
    const expected = expressionAt(smile, view, 32);
    expect(sized.id).toBe(smile.id);
    expect(createEngine({ expression: sized }).sample(0)).toEqual(
      createEngine({ expression: expected }).sample(0),
    );

    const avatar = createEngine({ state: "think" });
    const control = createEngine({ state: "think" });
    avatar.setExpression(sized, 1);
    control.setExpression(expected, 1);
    for (const time of [1.1, 1.5, 2]) {
      expect(avatar.sample(time)).toEqual(control.sample(time));
    }
  }
});

test("the automatic view keeps the original gaze instance when eyes need adjustment", () => {
  class Gaze {
    readonly #yaw = 10;
    readonly pitch = 5;
    readonly roll = -2;

    get yaw() {
      return this.#yaw;
    }

    yawDegrees() {
      return this.#yaw;
    }
  }

  const { source } = eyeFixtures();
  const gaze = new Gaze();
  const sized = expressionAt({ ...source, gaze }, "auto", 32);
  expect(sized.gaze).toBe(gaze);
  expectTypeOf(sized.gaze).toEqualTypeOf<HeadGaze>();
  expect(sized.gaze.yaw).toBe(gaze.yawDegrees());
});

test("resolving and sizing a face leave unrelated getters alone", () => {
  const { source, plain } = eyeFixtures();
  let reads = 0;
  const left = {
    ...plain.eyes[0],
    get details() {
      reads++;
      return "left";
    },
  };
  const face = {
    ...source,
    eyes: [left, source.eyes[1]] as const,
    get details() {
      reads++;
      return "custom";
    },
  };

  expect(createEngine({ expression: face }).sample(0)).toEqual(
    createEngine({ expression: plain }).sample(0),
  );
  expect(defineExpression({ from: face }).eyes[0].width).toBe(left.width);
  const sized = expressionAt(face, { yaw: 15 }, 32);
  expect(reads).toBe(0);
  expect(sized).not.toHaveProperty("details");
  expect(sized.eyes[0]).not.toHaveProperty("details");
});
