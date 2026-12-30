import { lerp } from "../../math.js";
import { createActionClip } from "../clip.js";

/** Eye target in degrees, widening ratio and extra height and spacing in radii. */
const GAZE = { yaw: 8, pitch: 6, roll: 1 };
const EYES = { narrow: 0.27, height: 0.204, widen: 0.28, gap: 0.028 };
/** Travel in radii, turns in degrees and deformation ratios at each phase. */
const CHARGE = { y: 0.014, squash: 0.02 };
const RECOIL = { x: -0.148, y: -0.153, turn: -7.8, squash: -0.049, shrink: 0.077 };
const SETTLE = { x: 0.015, y: 0.027, turn: 1.1, squash: 0.024 };

/** Recoil immediately and ease back. */
const startle = createActionClip({
  id: "startle",
  duration: 0.7,
  transition: 0.29,
  poster: 0.29,
  takeover: 0.76,
  protectBlink: { until: 0.62 },
  softFor: ["focus", "unsure", "smile", "concern"],
  pose(_progress, rig) {
    const charge = rig.bump(0, 0.077, 0.077, 0.163);
    const recoil = rig.bump(0.048, 0.232, 0.406, 0.877);
    const alert = rig.bump(0.012, 0.158, 0.507, 0.961);
    const settle = rig.bump(0.64, 0.81, 0.81, 1);

    rig.aim({ yaw: GAZE.yaw, pitch: GAZE.pitch, roll: GAZE.roll }, 0.63 * alert);
    if (rig.expression === "smile") {
      rig.changeEyes((eye) => ({
        ...eye,
        bend: eye.bend * (1 - alert),
        width: eye.width * (1 - EYES.narrow * alert),
        height: eye.height + EYES.height * alert,
        oval: lerp(eye.oval, 1, alert),
      }));
    } else {
      rig.liftEyes(0.99 * alert, EYES.widen);
    }
    rig.move({
      x: RECOIL.x * recoil + SETTLE.x * settle,
      y: RECOIL.y * recoil + CHARGE.y * charge + SETTLE.y * settle,
      turn: RECOIL.turn * recoil + SETTLE.turn * settle,
      squash: CHARGE.squash * charge + RECOIL.squash * recoil + SETTLE.squash * settle,
      scale: 1 - RECOIL.shrink * recoil,
      ground: 0,
    });
    if (rig.expression === "surprise") {
      rig.gap += EYES.gap * rig.bump(0.087, 0.18, 0.42, 0.75);
    }
  },
});

export { startle };
