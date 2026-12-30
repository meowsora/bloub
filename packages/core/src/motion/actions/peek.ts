import { createActionClip } from "../clip.js";

/** Target gaze in degrees. */
const GAZE = { yaw: 25, curiousYaw: 28, pitch: 16, roll: -3 };
/** Duck and return offsets in radii, turns in degrees and deformation ratios. */
const HIDE = { x: -0.065, y: 0.112, turn: -3, squash: 0.102, shrink: 0.05 };
const EMERGE = { x: 0.179, y: -0.053, turn: 9.4, squash: -0.019 };
/** Fraction of foot displacement to compensate. */
const GROUND = 0.49;

/** Duck and look out. The leading eye opens first. */
const peek = createActionClip({
  id: "peek",
  duration: 1.46,
  transition: 0.24,
  poster: 0.48,
  direction: "same",
  takeover: 0.66,
  protectBlink: { until: 0.55 },
  pose(_progress, rig, { direction }) {
    const hide = rig.bump(0, 0.19, 0.25, 0.6);
    const emerge = rig.bump(0.235, 0.501, 0.659, 0.98);
    const spin = rig.bump(0.303, 0.551, 0.697, 1);
    const firstLid = rig.bump(0.044, 0.154, 0.2, 0.297);
    const secondLid = rig.bump(0.061, 0.171, 0.34, 0.477);
    const gaze = rig.bump(0.169, 0.335, 0.692, 0.916);

    const curious = rig.expression === "curious";
    const rightFirst = !curious && (rig.expression === "unsure" || direction > 0);
    rig.shut(firstLid, { eye: rightFirst ? 1 : 0, closure: "peek" });
    rig.shut(secondLid, { eye: rightFirst ? 0 : 1, closure: "peek" });
    rig.aim(
      {
        yaw: (curious ? GAZE.curiousYaw : GAZE.yaw) * direction,
        pitch: GAZE.pitch,
        roll: GAZE.roll * direction,
      },
      gaze,
    );
    rig.move({
      x: (HIDE.x * hide + EMERGE.x * emerge) * direction,
      y: HIDE.y * hide + EMERGE.y * emerge,
      turn: (HIDE.turn * hide + EMERGE.turn * spin) * direction,
      squash: HIDE.squash * hide + EMERGE.squash * emerge,
      scale: 1 - HIDE.shrink * hide,
      ground: GROUND,
    });
  },
});

export { peek };
