import { expect, expectTypeOf, test } from "vitest";

import {
  defineMaterial,
  flat,
  matrix,
  plush,
  sticker,
} from "../../packages/core/src/player/index.js";
import type { AvatarOptions, MaterialValue } from "../../packages/core/src/player/index.js";
import { resolveOptions } from "../../packages/core/src/player/options.js";

test("the player requires a material object", () => {
  expectTypeOf({}).not.toMatchTypeOf<AvatarOptions>();
  expectTypeOf<AvatarOptions["material"]>().toEqualTypeOf<MaterialValue>();
  expectTypeOf<Extract<MaterialValue, string>>().toBeNever();
  expectTypeOf({ name: "flat", contact: false, options: {} }).not.toMatchTypeOf<MaterialValue>();
});

test("built-in and custom materials pass through unchanged", () => {
  const drawBody = () => undefined;
  const tint = defineMaterial({ defaults: { strength: 1 }, drawBody });
  for (const material of [
    flat,
    plush,
    sticker,
    matrix,
    defineMaterial({ drawBody }),
    tint,
    tint.with({ strength: 0.5 }),
  ]) {
    expect(resolveOptions({ material }).scene.material).toBe(material);
  }
});
