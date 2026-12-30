import { expect, expectTypeOf, test } from "vitest";

import {
  createEngine,
  defineExpression,
  EXPRESSIONS,
  expressionAt,
  SHAPES,
} from "../../packages/core/src/index.js";
import type {
  ActionDirection,
  ActionValue,
  Expression,
  ExpressionValue,
  ShapeGeometry,
  ShapeValue,
  StateValue,
  ViewValue,
} from "../../packages/core/src/index.js";

function withColorGetter(shape: ShapeGeometry) {
  return {
    ...shape,
    get color(): never {
      throw new Error("Unexpected color lookup in the headless engine");
    },
  };
}

test("preset IDs select the same geometry and expression as catalog entries", () => {
  for (const shape of SHAPES) {
    expect(createEngine({ shape: shape.id }).sample(0)).toEqual(createEngine({ shape }).sample(0));
  }
  for (const face of EXPRESSIONS) {
    expect(createEngine({ expression: face.id }).sample(0)).toEqual(
      createEngine({ expression: face }).sample(0),
    );
    expect(expressionAt(face.id, "center", 32)).toEqual(expressionAt(face, "center", 32));
  }
});

test("setting IDs preserves transitions from the visible pose", () => {
  const ids = createEngine({ shape: "cloud", expression: "smile" });
  const objects = createEngine({ shape: "cloud", expression: "smile" });
  ids.setShape("ghost", 1);
  ids.setExpression("curious", 1);
  objects.setShape(
    SHAPES.find((shape) => shape.id === "ghost")!,
    1,
  );
  objects.setExpression(
    EXPRESSIONS.find((face) => face.id === "curious")!,
    1,
  );
  for (const time of [1, 1.1, 2]) {
    expect(ids.sample(time)).toEqual(objects.sample(time));
  }
});

test("expressionAt preserves custom definitions and returns a preset for an ID", () => {
  const face = defineExpression({ from: "smile", name: "soft" });
  expectTypeOf(expressionAt(face, "auto", 32)).toEqualTypeOf<typeof face>();
  expectTypeOf(expressionAt("smile", "auto", 32)).toEqualTypeOf<Expression>();
  expect(expressionAt(face, "auto", 32).name).toBe("soft");
});

test("creating an engine reads only the geometry of a shape", () => {
  const shape = SHAPES[0]!;
  const engine = createEngine({ shape: withColorGetter(shape) });
  expect(engine.sample(0)).toEqual(createEngine({ shape }).sample(0));
});

test("setting a shape starts a transition without reading its color", () => {
  const shape = SHAPES.find((entry) => entry.id === "ghost")!;
  const engine = createEngine();
  const control = createEngine();
  engine.setShape(withColorGetter(shape), 1);
  control.setShape(shape, 1);
  expect(engine.sample(1.1)).toEqual(control.sample(1.1));
});

test("preset IDs and action directions are constrained at the call site", () => {
  expectTypeOf<"missing">().not.toMatchTypeOf<
    ExpressionValue | ShapeValue | StateValue | ActionValue | ViewValue
  >();
  const engine = createEngine();
  expectTypeOf(engine.setExpression).parameter(0).toEqualTypeOf<ExpressionValue>();
  expectTypeOf(engine.setShape).parameter(0).toEqualTypeOf<ShapeValue>();
  expectTypeOf(engine.play).parameter(2).toEqualTypeOf<ActionDirection | undefined>();
  expectTypeOf<ActionDirection>().toEqualTypeOf<"left" | "right">();
});

test("expressionAt rejects invalid faces before view and size adjustments can mask them", () => {
  const face = EXPRESSIONS[0]!;
  const [left, right] = face.eyes;
  for (const invalid of [
    { ...face, gap: 3 },
    { ...face, gaze: { ...face.gaze, yaw: NaN } },
    { ...face, eyes: [{ ...left, width: NaN }, right] as const },
  ]) {
    expect(() => expressionAt(invalid, "center", 32)).toThrow(RangeError);
  }
});
