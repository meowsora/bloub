import {
  defineAction,
  defineColor,
  defineExpression,
  defineMaterial,
  defineShape,
  defineState,
} from "@meowsora/bloub-react";

const rose = defineColor({
  body: "#E87493",
  eyes: "#401832",
  dark: { body: "#FFA4BA" },
});

const petal = defineShape({
  radius: (angle) => 0.94 + 0.06 * Math.cos(5 * angle),
  color: rose,
});

const mellow = defineExpression({
  from: "drowsy",
  gap: 0.68,
  gaze: { yaw: 4 },
  left: { tilt: -6 },
  right: { tilt: 6 },
});

const float = defineState({
  duration: 3.6,
  follow: true,
  pose(t, p) {
    p.move({
      y: -0.09 * p.wave(),
      turn: 2 * Math.sin(2 * Math.PI * t),
    });
    p.blink({ at: 2.4, duration: 0.16 });
  },
});

const shy = defineAction({
  duration: 0.8,
  protectBlink: { until: 0.8 },
  pose(_t, p) {
    const amount = p.bump({ peak: 0.3, release: 0.55 });
    p.move({ turn: 8 * p.direction * amount });
    p.aim({ pitch: -12 }, amount);
    p.close("both", 0.45 * amount);
  },
});

const aurora = defineMaterial({
  name: "Aurora",
  contact: true,
  defaults: { strength: 0.35 },
  drawBody({ paint, colors, options, clock, contact }) {
    const wave = (1 - Math.cos(clock * 1.6)) / 2;
    const amount = Math.min(1, Math.max(0, options.strength));
    const mix = amount * (contact?.pressed ? 1 : wave);
    const [r, g, b] = colors.body;
    paint.body([r * (1 - mix), g + (1 - g) * mix, b + (1 - b) * mix]);
    paint.eyes(colors.eyes);
  },
});

export { petal, mellow, float, shy, aurora };
