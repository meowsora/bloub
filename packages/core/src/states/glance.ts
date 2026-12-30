import { createActionClip } from "./define.js";

/** Gaze angles in degrees and retained fraction of the starting pitch. */
const GAZE = { yaw: 29, pitch: 6, roll: 2, retainPitch: 0.53 };
/** Head travel in radii, rotation in degrees and squash ratio. */
const HEAD = { x: 0.069, y: -0.017, turn: 3.5, squash: -0.015 };

/** Look aside with the eyes leading the turn and return. */
const glance = createActionClip({
  id: "glance",
  duration: 0.74,
  morph: 0.305,
  poster: 0.4,
  takeover: 0.33,
  direction: "opposite",
  pose(_progress, frame, { direction }) {
    const gaze = frame.bump(0, 0.271, 0.498, 0.868);
    const turn = frame.bump(0.1, 0.318, 0.523, 0.963) - 0.073 * frame.bump(0.75, 0.889, 0.889, 1);

    frame.aim(
      GAZE.yaw * direction,
      frame.gaze.pitch * GAZE.retainPitch + GAZE.pitch,
      gaze,
      GAZE.roll * direction,
    );
    frame.move({
      x: HEAD.x * turn * direction,
      y: HEAD.y * turn,
      turn: HEAD.turn * turn * direction,
      squash: HEAD.squash * turn,
      ground: 0,
    });
    if (frame.expression === "curious") {
      frame.liftEyes(0.66 * frame.bump(0.03, 0.16, 0.26, 0.49));
    }
  },
});

export { glance };
