import { createActionClip } from "../clip.js";

/** Gaze pitch offsets and extra smiling head turn in degrees. */
const PITCH = { anticipation: 4, dip: -22, settle: 3 };
const SMILE_TURN = 2.1;
/** Horizontal deformation ratios through the dip and recovery. */
const SQUASH = { dip: 0.114, focus: 0.013, anticipation: -0.013, settle: -0.019 };

/** One grounded dip with the eyes leading the head. */
const nod = createActionClip({
  id: "nod",
  duration: 0.62,
  transition: 0.235,
  handoffLimit: 0.48,
  poster: 0.38,
  takeover: 0.12,
  softFor: ["surprise", "drowsy"],
  pose(_progress, rig, { footOffset }) {
    const dip = rig.bump(0.083, 0.351, 0.412, 0.79);
    const gazeDip = rig.bump(0.016, 0.32, 0.37, 0.74);
    const anticipation = rig.bump(0, 0.105, 0.105, 0.21);
    const settle = rig.bump(0.611, 0.786, 0.786, 1);

    rig.aim(
      rig.gaze.yaw,
      rig.gaze.pitch +
        PITCH.anticipation * anticipation +
        PITCH.dip * gazeDip +
        PITCH.settle * settle,
    );
    const focusDip =
      rig.expression === "focus" ? SQUASH.focus * rig.bump(0.11, 0.33, 0.4, 0.58) : 0;
    const turn = rig.expression === "smile" ? SMILE_TURN * rig.bump(0.06, 0.32, 0.5, 0.91) : 0;
    if (rig.expression === "drowsy") {
      rig.shut(0.76 * rig.bump(0.08, 0.36, 0.45, 0.73));
    }
    const squash =
      SQUASH.dip * dip + focusDip + SQUASH.anticipation * anticipation + SQUASH.settle * settle;
    rig.move({ turn, squash, ground: footOffset });
  },
});

export { nod };
