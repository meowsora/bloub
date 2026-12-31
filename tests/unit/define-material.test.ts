import { expect, expectTypeOf, test } from "vitest";

import type { Rgb } from "../../packages/core/src/index.js";
import { defineMaterial } from "../../packages/core/src/player/index.js";
import type {
  CustomMaterial,
  DrawInput,
  MaterialDefinition,
  MaterialValue,
  Paint,
} from "../../packages/core/src/player/index.js";

test("direct materials infer options from defaults and support parameter overrides", () => {
  const material = defineMaterial({
    defaults: { strength: 0.5 },
    draw({ options, paint, colors }) {
      expectTypeOf(this).toBeVoid();
      expectTypeOf(options.strength).toEqualTypeOf<number>();
      paint.body(colors.body);
    },
  });

  expectTypeOf(material.with).parameter(0).toEqualTypeOf<{ strength?: number }>();
  expect(material.with({ strength: 1 }).options.strength).toBe(1);
  expect(material.options.strength).toBe(0.5);
});

test("factories receive the device context and infer options on the renderer", () => {
  const material = defineMaterial({
    defaults: { strength: 0.5 },
    create({ gl }) {
      expectTypeOf(this).toBeVoid();
      expectTypeOf(gl).toEqualTypeOf<WebGL2RenderingContext>();
      return {
        draw({ options }) {
          expectTypeOf(options.strength).toEqualTypeOf<number>();
        },
      };
    },
  });

  expect(material.with({ strength: 1 }).options.strength).toBe(1);
});

test("both forms reject callbacks that require options missing from defaults", () => {
  const draw = ({ options, paint }: DrawInput<{ blue: number; strength: number }>) => {
    paint.body([0, 0, options.blue * options.strength]);
  };
  const create = () => ({ draw });
  expectTypeOf({ draw }).not.toMatchTypeOf<MaterialDefinition>();
  expectTypeOf({ create }).not.toMatchTypeOf<MaterialDefinition>();

  const defaults = { strength: 0.5 };
  type Tint = MaterialDefinition<typeof defaults>;
  expectTypeOf({ defaults, draw }).not.toMatchTypeOf<Tint>();
  expectTypeOf({ defaults, create }).not.toMatchTypeOf<Tint>();
});

test("paint helpers accept an optional RGB triple or hex color", () => {
  type Color = Parameters<Paint["body"] | Paint["eyes"]>[0];
  expectTypeOf<undefined | Rgb | "#336699">().toMatchTypeOf<Color>();
  expectTypeOf<"red">().not.toMatchTypeOf<Color>();
  expectTypeOf<[number, number]>().not.toMatchTypeOf<Color>();
});

test("definitions require exactly one rendering entry point", () => {
  const draw = () => undefined;
  const create = () => ({ draw });
  expectTypeOf({ draw, create }).not.toMatchTypeOf<MaterialDefinition>();
  expectTypeOf({}).not.toMatchTypeOf<MaterialDefinition>();
});

test("every definition returns a custom material, with typed options only when it has defaults", () => {
  const draw = () => undefined;
  const plain = defineMaterial({ draw });
  const tint = defineMaterial({ defaults: { strength: 0.5 }, draw });

  expectTypeOf(plain).toEqualTypeOf<CustomMaterial>();
  expectTypeOf(plain).not.toHaveProperty("with");
  expectTypeOf(tint).toEqualTypeOf<CustomMaterial<{ strength: number }>>();
  expectTypeOf(tint).toMatchTypeOf<CustomMaterial>();
  expectTypeOf(tint).toMatchTypeOf<MaterialValue>();
  expect(plain.options).toEqual({});
});
