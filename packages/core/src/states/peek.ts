import { createClip } from "./define.js";

/** Target gaze in degrees. */
const GAZE = { yaw: 25, curiousYaw: 28, pitch: 16, roll: -3 };
/** Duck and return offsets in radii, turns in degrees and deformation ratios. */
const HIDE = { x: -0.065, y: 0.112, turn: -3, squash: 0.102, shrink: 0.05 };
const EMERGE = { x: 0.179, y: -0.053, turn: 9.4, squash: -0.019 };
/** Fraction of foot displacement to compensate. */
const GROUND = 0.49;

/** Duck and look out. The leading eye opens first. */
const peek = createClip({
  id: "peek",
  duration: 1.46,
  morph: 0.24,
  poster: 0.48,
  loop: false,
  direction: "same",
  takeover: 0.66,
  protectBlink: { until: 0.55 },
  pose(_progress, frame) {
    const hide = frame.bump({ peak: 0.19, release: 0.25, end: 0.6 });
    const emerge = frame.bump({ start: 0.235, peak: 0.501, release: 0.659, end: 0.98 });
    const spin = frame.bump({ start: 0.303, peak: 0.551, release: 0.697 });
    const firstLid = frame.bump({ start: 0.044, peak: 0.154, release: 0.2, end: 0.297 });
    const secondLid = frame.bump({ start: 0.061, peak: 0.171, release: 0.34, end: 0.477 });
    const gaze = frame.bump({ start: 0.169, peak: 0.335, release: 0.692, end: 0.916 });

    const side = frame.direction;
    const curious = frame.expression === "curious";
    const lead = curious ? 0 : frame.expression === "unsure" ? 1 : Number(side > 0);
    frame.shut(firstLid, lead, "peek");
    frame.shut(secondLid, 1 - lead, "peek");
    frame.aim((curious ? GAZE.curiousYaw : GAZE.yaw) * side, GAZE.pitch, gaze, GAZE.roll * side);
    frame.move({
      x: (HIDE.x * hide + EMERGE.x * emerge) * side,
      y: HIDE.y * hide + EMERGE.y * emerge,
      turn: (HIDE.turn * hide + EMERGE.turn * spin) * side,
      squash: HIDE.squash * hide + EMERGE.squash * emerge,
      scale: 1 - HIDE.shrink * hide,
      ground: GROUND,
    });
  },
});

export { peek };
