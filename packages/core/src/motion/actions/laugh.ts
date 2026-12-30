import { lerp } from "../../math.js";
import { createActionClip } from "../clip.js";

/** Grin width, height, curvature and eye spacing in reference radii. */
const GRIN = { width: 0.092, height: 0.017, bend: 0.048, bounce: 0.018, gap: 0.702 };
/** Gaze pitch and body turns in degrees. */
const PITCH = { rest: 9, lift: 5 };
const TURN = { first: -3.8, second: 3 };
/** Pulse and grin contributions to the squash ratio. */
const SQUASH = { beat: 0.075, grin: -0.032 };

/** Two grounded pulses with a softer second beat. */
const laugh = createActionClip({
  id: "laugh",
  duration: 1.05,
  transition: 0.24,
  poster: 0.23,
  takeover: 0.51,
  protectBlink: { until: 0.8 },
  softFor: ["surprise", "concern"],
  pose(_progress, rig, { footOffset }) {
    const grin = rig.bump(0, 0.169, 0.636, 0.991);
    const first = rig.bump(0.054, 0.222, 0.236, 0.379);
    const second = 0.67 * rig.bump(0.339, 0.501, 0.523, 0.713);
    const beat = first + second;
    const intensity = rig.expression === "concern" ? 0.36 : rig.expression === "firm" ? 0.67 : 0.92;
    const smile = intensity * grin;

    rig.shut(smile, { closure: "grin" });
    rig.changeEyes((eye) => ({
      ...eye,
      width: eye.width + GRIN.width * smile,
      height: eye.height + GRIN.height * smile,
      bend: eye.bend + GRIN.bend * smile + GRIN.bounce * beat,
    }));
    rig.gap = lerp(rig.gap, GRIN.gap, smile);
    rig.aim({ yaw: 0, pitch: PITCH.rest + PITCH.lift * beat, roll: 0 }, smile);
    rig.move({
      turn: TURN.first * first + TURN.second * second,
      squash: SQUASH.beat * beat + SQUASH.grin * grin,
      ground: footOffset,
    });
  },
});

export { laugh };
