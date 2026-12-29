import { createClip } from "./define.js";

/** Gaze pitch offsets and extra smiling head turn in degrees. */
const PITCH = { anticipation: 4, dip: -22, settle: 3 };
const SMILE_TURN = 2.1;
/** Horizontal deformation ratios through the dip and recovery. */
const SQUASH = { dip: 0.114, focus: 0.013, anticipation: -0.013, settle: -0.019 };

/** One grounded dip with the eyes leading the head. */
const nod = createClip({
  id: "nod",
  duration: 0.62,
  morph: 0.235,
  handoffLimit: 0.48,
  poster: 0.38,
  loop: false,
  takeover: 0.12,
  pose(_progress, frame) {
    const dip = frame.bump({ start: 0.083, peak: 0.351, release: 0.412, end: 0.79 });
    const gazeDip = frame.bump({ start: 0.016, peak: 0.32, release: 0.37, end: 0.74 });
    const anticipation = frame.bump({ peak: 0.105, release: 0.105, end: 0.21 });
    const settle = frame.bump({ start: 0.611, peak: 0.786, release: 0.786 });

    frame.aim(
      frame.gaze.yaw,
      frame.gaze.pitch +
        PITCH.anticipation * anticipation +
        PITCH.dip * gazeDip +
        PITCH.settle * settle,
    );
    const focusDip =
      frame.expression === "focus"
        ? SQUASH.focus * frame.bump({ start: 0.11, peak: 0.33, release: 0.4, end: 0.58 })
        : 0;
    const turn =
      frame.expression === "smile"
        ? SMILE_TURN * frame.bump({ start: 0.06, peak: 0.32, release: 0.5, end: 0.91 })
        : 0;
    if (frame.expression === "drowsy") {
      frame.shut(0.76 * frame.bump({ start: 0.08, peak: 0.36, release: 0.45, end: 0.73 }));
    }
    const squash =
      SQUASH.dip * dip + focusDip + SQUASH.anticipation * anticipation + SQUASH.settle * settle;
    frame.move({ turn, squash, ground: "plant" });
  },
});

export { nod };
