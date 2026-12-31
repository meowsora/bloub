import { expect, test, vi } from "vitest";

import { defineColor } from "../../packages/core/src/index.js";
import { defineMaterial, flat } from "../../packages/core/src/player/index.js";
import type { Paint } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

const PALETTE = defineColor({
  body: "#336699",
  eyes: "#ffcc00",
  dark: { body: "#cc3366", eyes: "#003333" },
});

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

test("default colors follow the theme and the palette", async () => {
  const material = createPaintMaterial((paint) => {
    paint.body();
    paint.eyes();
  });
  const avatar = await mount({ material, color: PALETTE });
  const light = avatar.canvas.toDataURL();

  for (const options of [
    { color: PALETTE, theme: "dark" },
    { color: "green", theme: "dark" },
  ] as const) {
    const reference = await mount({ material: flat, ...options });
    const expected = reference.canvas.toDataURL();
    expect(expected).not.toBe(light);
    avatar.update({ material, paused: true, size: 128, ...options });
    await expect.poll(() => avatar.canvas.toDataURL()).toBe(expected);
  }
});

test("a custom body color keeps the default eye color", async () => {
  const material = createPaintMaterial((paint) => {
    paint.body("#ffffff");
    paint.eyes();
  });
  const custom = await mount({ material, color: PALETTE });
  const color = defineColor({ body: "#ffffff", eyes: "#ffcc00" });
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
