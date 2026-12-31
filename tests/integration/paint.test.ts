import { expect, test, vi } from "vitest";

import {
  defineMaterial,
  flat,
  matrix,
  plush,
  sticker,
} from "../../packages/core/src/player/index.js";
import type { Paint } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

const PALETTE = { body: "#336699", eyes: "#ffcc00" } as const;

function createPaintMaterial(draw: (paint: Paint) => void) {
  return defineMaterial({ draw: ({ paint }) => draw(paint) });
}

test("default, hex and RGB colors draw the same pixels", async () => {
  const reference = await mount({ material: flat, color: PALETTE });
  const expected = reference.canvas.toDataURL();

  for (const draw of [
    (paint: Paint) => {
      paint.body();
      paint.eyes();
    },
    (paint: Paint) => {
      paint.body("#336699");
      paint.eyes("#FFCC00");
    },
    (paint: Paint) => {
      paint.body([0.2, 0.4, 0.6]);
      paint.eyes([1, 0.8, 0]);
    },
  ]) {
    const { canvas } = await mount({ material: createPaintMaterial(draw), color: PALETTE });
    expect(canvas.toDataURL()).toBe(expected);
  }
});

test("default colors follow the palette", async () => {
  const material = createPaintMaterial((paint) => {
    paint.body();
    paint.eyes();
  });
  const avatar = await mount({ material, color: PALETTE });
  const initial = avatar.canvas.toDataURL();

  for (const color of [{ body: "#cc3366", eyes: "#003333" }, "green"] as const) {
    const reference = await mount({ material: flat, color });
    const expected = reference.canvas.toDataURL();
    expect(expected).not.toBe(initial);
    avatar.update({ material, paused: true, size: 128, color });
    await expect.poll(() => avatar.canvas.toDataURL()).toBe(expected);
  }
});

test("a custom body color keeps the default eye color", async () => {
  const material = createPaintMaterial((paint) => {
    paint.body("#ffffff");
    paint.eyes();
  });
  const custom = await mount({ material, color: PALETTE });
  const color = { body: "#ffffff", eyes: "#ffcc00" } as const;
  const reference = await mount({ material: flat, color });
  expect(custom.canvas.toDataURL()).toBe(reference.canvas.toDataURL());
});

test("a later call covers an earlier one without inheriting its color", async () => {
  const covered = createPaintMaterial((paint) => {
    paint.eyes("#000000");
    paint.body();
  });
  const custom = await mount({ material: covered, color: PALETTE });
  const body = createPaintMaterial((paint) => paint.body("#336699"));
  const reference = await mount({ material: body, color: PALETTE });
  expect(custom.canvas.toDataURL()).toBe(reference.canvas.toDataURL());
});

test.each(["body", "eyes"] as const)("an invalid hex in paint.%s fails the draw", async (part) => {
  const material = createPaintMaterial((paint) => paint[part]("#fff"));
  const avatar = await mount({ material: flat });
  const onMaterialError = vi.fn();
  avatar.update({ material, paused: true, onMaterialError });

  await expect
    .poll(() => onMaterialError)
    .toHaveBeenCalledExactlyOnceWith({
      phase: "draw",
      material,
      cause: new TypeError("Expected a six-digit hex color"),
    });
});

test.each([flat, plush, sticker, matrix])(
  "$name draws both the body and the eyes in custom colors",
  async (material) => {
    const images = new Set<string>();
    for (const color of [
      PALETTE,
      { body: "#cc3366", eyes: PALETTE.eyes },
      { body: PALETTE.body, eyes: "#66ffcc" },
    ] as const) {
      const { canvas } = await mount({ material, color });
      images.add(canvas.toDataURL());
    }
    expect(images.size).toBe(3);
  },
);
