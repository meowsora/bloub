import { avatarExamples } from "@/components/avatar-code";
import type { Examples } from "@/components/code";

import type { groups } from "./chapters";

type CustomizationPage = (typeof groups.customization)[number];

const customizationSamples = {
  "define-shape": avatarExamples(
    { size: 128 },
    {
      definition: {
        prop: "shape",
        name: "petal",
        source: `const petal = defineShape({
  radius: (angle) => 0.94 + 0.06 * Math.cos(5 * angle),
  faceY: -0.04,
  travel: [0.5, 0.42],
  color: "pink",
});`,
      },
    },
  ),
  "define-color": avatarExamples(
    { theme: "dark" },
    {
      definition: {
        prop: "color",
        name: "rose",
        source: `const rose = defineColor({
  body: "#E87493",
  eyes: "#401832",
  dark: { body: "#FFA4BA" },
});`,
      },
    },
  ),
  "define-expression": avatarExamples(
    { size: 96 },
    {
      definition: {
        prop: "expression",
        name: "mellow",
        source: `const mellow = defineExpression({
  from: "drowsy",
  gap: 0.68,
  gaze: { yaw: 4 },
  both: { height: 0.24 },
  left: { tilt: -6 },
  right: { tilt: 6 },
  motion: { durationScale: 1.15 },
});`,
      },
    },
  ),
  "define-state": avatarExamples(
    { follow: true },
    {
      definition: {
        prop: "state",
        name: "float",
        source: `const float = defineState({
  duration: 3.6,
  posterAt: 1.8,
  follow: true,
  pose(t, p) {
    p.move({
      y: -0.09 * p.wave(),
      turn: 2 * Math.sin(2 * Math.PI * t),
    });
    p.blink({ at: 2.4, duration: 0.16 });
  },
});`,
      },
    },
  ),
  "define-action": avatarExamples(
    { state: "think" },
    {
      direction: "left",
      definition: {
        prop: "action",
        name: "bow",
        source: `const bow = defineAction({
  duration: 0.8,
  protectBlink: { until: 0.8 },
  pose(_t, p) {
    const amount = p.bump(0, 0.3, 0.55, 1);
    p.move({ turn: 8 * p.direction * amount });
    p.aim({ pitch: -12 }, amount);
    p.close("both", 0.45 * amount);
  },
});`,
      },
    },
  ),
  "define-material": avatarExamples(
    { color: "blue" },
    {
      definition: {
        prop: "material",
        name: "tint",
        source: `const glow = defineMaterial({
  contact: true,
  defaults: { strength: 0.4 },
  create() {
    return {
      drawBody({ paint, colors, options, contact }) {
        const amount = contact?.pressed ? options.strength : 0;
        const [r, g, b] = colors.body;
        paint.body([r, g + (1 - g) * amount, b]);
        paint.path("M -16 28 C -10 40 10 40 16 28", {
          stroke: colors.eyes,
          strokeWidth: 5,
        });
        paint.eyes(colors.eyes);
      },
    };
  },
});

const tint = glow.with({ strength: 0.8 });`,
      },
    },
  ),
} satisfies Record<Exclude<CustomizationPage, "custom">, Examples>;

export { customizationSamples };
