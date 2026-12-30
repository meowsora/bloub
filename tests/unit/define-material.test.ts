import { expect, expectTypeOf, test } from "vitest";

import { defineMaterial } from "../../packages/core/src/player/index.js";
import type { BodyInput, MaterialDefinition } from "../../packages/core/src/player/index.js";

test("direct materials infer options from defaults and support parameter overrides", () => {
  const material = defineMaterial({
    defaults: { strength: 0.5 },
    drawBody({ options, paint, colors }) {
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
        drawBody({ options }) {
          expectTypeOf(options.strength).toEqualTypeOf<number>();
        },
      };
    },
  });

  expect(material.with({ strength: 1 }).options.strength).toBe(1);
});

test("both forms reject callbacks that require options missing from defaults", () => {
  const drawBody = ({ options, paint }: BodyInput<{ blue: number; strength: number }>) => {
    paint.body([0, 0, options.blue * options.strength]);
  };
  const create = () => ({ drawBody });
  expectTypeOf({ drawBody }).not.toMatchTypeOf<MaterialDefinition>();
  expectTypeOf({ create }).not.toMatchTypeOf<MaterialDefinition>();

  const defaults = { strength: 0.5 };
  type Tint = MaterialDefinition<typeof defaults>;
  expectTypeOf({ defaults, drawBody }).not.toMatchTypeOf<Tint>();
  expectTypeOf({ defaults, create }).not.toMatchTypeOf<Tint>();
});

test("definitions require exactly one rendering entry point", () => {
  const drawBody = () => undefined;
  const create = () => ({ drawBody });
  expectTypeOf({ drawBody, create }).not.toMatchTypeOf<MaterialDefinition>();
  expectTypeOf({}).not.toMatchTypeOf<MaterialDefinition>();
});
