import { lerp } from "../../math.js";
import { createStateClip } from "../clip.js";

/** Automatic blink duration in seconds. */
const BLINK_DURATION = 0.148;
/** Resting offset in reference radii, rotation in degrees and scale ratio. */
const REST = { x: -0.043, turn: -5.1, scale: 1.054 };
/** Extra travel at full volume in radii, degrees and deformation ratios. */
const LEAN = { x: -0.037, y: 0.009, turn: -3.6, squash: 0.024, scale: 0.032 };
/** Eye lift at rest and at full volume, and breathing squash, as ratios. */
const LIFT = { rest: 0.42, extra: 0.31 };
const BREATH_SQUASH = 0.013;
/** Resting gaze and shifts with volume and breathing, in degrees. */
const GAZE = { yaw: -4.5, lean: -3.5, pitch: 1, breath: 0.95, roll: 1.5 };

/** Lean toward the speaker. Live audio can replace the preview pulses. */
const listen = createStateClip({
  id: "listen",
  duration: 4.8,
  transition: 0.26,
  poster: 0.55,
  pose(_progress, rig) {
    const preview =
      0.74 * rig.bump(0.04, 0.142, 0.22, 0.38) +
      rig.bump(0.43, 0.48, 0.65, 0.78) +
      0.61 * rig.bump(0.79, 0.836, 0.86, 0.98);
    const volume = lerp(preview, rig.level ?? 0, rig.input);
    const breath = rig.wave(0, 2);

    rig.aim(
      {
        yaw: GAZE.yaw + GAZE.lean * volume,
        pitch: GAZE.pitch + GAZE.breath * breath,
        roll: GAZE.roll,
      },
      0.96,
    );
    rig.liftEyes(LIFT.rest + LIFT.extra * volume);
    rig.move({
      x: REST.x + LEAN.x * volume,
      y: LEAN.y * volume,
      turn: REST.turn + LEAN.turn * volume,
      squash: LEAN.squash * volume - BREATH_SQUASH * breath,
      scale: REST.scale + LEAN.scale * volume,
    });
    rig.shut(rig.blinkWeightFor({ at: 1.94, duration: BLINK_DURATION }) * (1 - volume));
  },
});

export { listen };
