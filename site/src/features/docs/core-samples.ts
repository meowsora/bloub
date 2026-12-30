import type { Examples } from "@/components/code";

import type { groups } from "./chapters";

type CorePage = (typeof groups.core)[number];

const options = `const options = {
  size: 120,
  shape: "ghost",
  material: sticker,
  expression: "curious",
  state: "think",
}`;

const typedOptions = `${options} satisfies AvatarOptions;`;

const scripts = {
  player: `import { mountAvatar, flat } from "@meowsora/bloub-core/player";

const canvas = document.createElement("canvas");
document.body.append(canvas);

const options = { material: flat, shape: "cloud", size: 128 };
const avatar = mountAvatar(canvas, options);

canvas.onclick = () => avatar.play("wink");

export function setThinking(isThinking) {
  avatar.update({
    ...options,
    state: isThinking ? "think" : "idle",
  });
}

export function dispose() {
  avatar.destroy();
  canvas.remove();
}`,
  options: `import { mountAvatar, sticker } from "@meowsora/bloub-core/player";

const canvas = document.createElement("canvas");
document.body.append(canvas);

${options};

const avatar = mountAvatar(canvas, options);
avatar.update({ ...options, theme: "dark" });`,
  engine: `import { createEngine } from "@meowsora/bloub-core";

const engine = createEngine({ shape: "cloud", expression: "smile", state: "think" });
engine.play("wink", 1);

const frame = engine.sample(1.16, 128);`,
  "expression-at": `import { createEngine, expressionAt } from "@meowsora/bloub-core";

const expression = expressionAt("smile", "center", 32);
const engine = createEngine({ expression });
const frame = engine.sample(0);`,
};

const coreSamples = {
  ...scripts,
  options: {
    vanilla: scripts.options,
    react: `import { BloubBot, sticker, type AvatarOptions } from "@meowsora/bloub-react";

${typedOptions}

export const Avatar = () => (
  <BloubBot
    {...options}
    theme="dark"
  />
);`,
    solid: `import { BloubBot, sticker, type AvatarOptions } from "@meowsora/bloub-solid";

${typedOptions}

export const Avatar = () => (
  <BloubBot
    {...options}
    theme="dark"
  />
);`,
    vue: `<script setup lang="ts">
import { BloubBot, sticker, type AvatarOptions } from "@meowsora/bloub-vue";

${typedOptions}
</script>

<template>
  <BloubBot
    v-bind="options"
    theme="dark"
  />
</template>`,
    svelte: `<script lang="ts">
  import { BloubBot, sticker, type AvatarOptions } from "@meowsora/bloub-svelte";

${typedOptions.replace(/^./gm, "  $&")}
</script>

<BloubBot
  {...options}
  theme="dark"
/>`,
  },
  geometry: `import { createEngine } from "@meowsora/bloub-core";

const shape = {
  radii: [1, 0.96, 0.94, 0.96, 1, 0.96, 0.94, 0.96],
  zoom: 1,
  shiftY: 0,
};

const eye = {
  width: 0.42,
  height: 0.14,
  tilt: 0,
  open: 1,
  bend: 0.08,
};

const face = {
  gaze: { yaw: 0, pitch: 0, roll: 0 },
  gap: 0.62,
  eyes: [eye, eye],
};

const engine = createEngine({ shape, expression: face });
const frame = engine.sample(0, 96);`,
  motion: `import {
  ACTIONS,
  createEngine,
  EXPRESSIONS,
} from "@meowsora/bloub-core";

const action = ACTIONS.find((item) => item.id === "nod");
const expression = EXPRESSIONS.find((item) => item.id === "drowsy");
const offset = action.posterFor(expression);

const engine = createEngine({ expression });
const start = 1;

engine.play(action.id, start);
const frame = engine.sample(start + offset, 96);`,
  frame: `import { createEngine } from "@meowsora/bloub-core";

const engine = createEngine({ shape: "cloud", expression: "smile", state: "think" });
const { transform, body, eyes } = engine.sample(0.4, 96);

const outline = body.radii.map((radius, i) => {
  const angle = (2 * Math.PI * i) / body.radii.length;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
});

const paths = eyes.map((eye) => eye.points);`,
} satisfies Record<CorePage | "player", string> & { options: Examples };

export { coreSamples };
