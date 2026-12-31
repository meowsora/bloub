import { expect, test } from "vitest";

import { defineShape } from "../../packages/core/src/index.js";
import { flat, matrix, plush, sticker } from "../../packages/core/src/player/index.js";
import { mount } from "../mount.js";

test.each([
  { material: flat, shape: "cloud", state: "think" },
  { material: plush, shape: "octopus", state: "idle" },
  { material: sticker, shape: "ghost", state: "sleep" },
  { material: matrix, shape: "circle", state: "listen" },
] as const)("renders $material.name", async (options) => {
  const avatar = await mount(options);
  await expect.element(avatar.canvas).toMatchScreenshot();
});

test("keeps the matrix face readable at icon size", async () => {
  const avatar = await mount({ material: matrix, shape: "spark", size: 40, color: "turquoise" });
  await expect.element(avatar.canvas).toMatchScreenshot();
});

test("renders white plush and curved eyelids on a dark background", async () => {
  const avatar = await mount({
    material: plush,
    shape: "cloud",
    color: "white",
    expression: "smile",
    size: 96,
  });
  avatar.canvas.style.backgroundColor = "#18181b";
  await expect.element(avatar.canvas).toMatchScreenshot();
});

test("fits asymmetric eyes inside a custom concave outline", async () => {
  const shape = defineShape({ radius: (angle) => 0.91 + 0.15 * Math.cos(5 * angle) });
  const avatar = await mount({
    material: flat,
    shape,
    expression: "curious",
    view: "side",
    color: { body: "#046861", eyes: "#ffffff" },
  });
  await expect.element(avatar.canvas).toMatchScreenshot();
});
