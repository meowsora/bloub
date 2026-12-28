import { expect, test } from "vitest";

import { mount } from "../mount.js";

test.each([
  { material: "flat", shape: "cloud", state: "think" },
  { material: "plush", shape: "octopus", state: "idle" },
  { material: "sticker", shape: "ghost", state: "sleep" },
  { material: "matrix", shape: "circle", state: "listen" },
] as const)("renders $material", async (options) => {
  const avatar = await mount(options);
  await expect.element(avatar.canvas).toMatchScreenshot();
});
