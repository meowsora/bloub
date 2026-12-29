import { createClip } from "./define.js";

/** Gaze angles in degrees and retained fraction of the starting pitch. */
const GAZE = { yaw: 29, pitch: 6, roll: 2, retainPitch: 0.53 };
/** Head travel in radii, rotation in degrees and squash ratio. */
const HEAD = { x: 0.069, y: -0.017, turn: 3.5, squash: -0.015 };

/** Look aside with the eyes leading the turn and return. */
const glance = createClip({
  id: "glance",
  duration: 0.74,
  morph: 0.305,
  poster: 0.4,
  loop: false,
  takeover: 0.33,
  direction: "opposite",
  pose(_progress, frame) {
    const side = frame.direction;
    const gaze = frame.bump({ peak: 0.271, release: 0.498, end: 0.868 });
    const turn =
      frame.bump({ start: 0.1, peak: 0.318, release: 0.523, end: 0.963 }) -
      0.073 * frame.bump({ start: 0.75, peak: 0.889, release: 0.889 });

    frame.aim(
      GAZE.yaw * side,
      frame.gaze.pitch * GAZE.retainPitch + GAZE.pitch,
      gaze,
      GAZE.roll * side,
    );
    frame.move({
      x: HEAD.x * turn * side,
      y: HEAD.y * turn,
      turn: HEAD.turn * turn * side,
      squash: HEAD.squash * turn,
      ground: 0,
    });
    if (frame.expression === "curious") {
      frame.liftEyes(0.66 * frame.bump({ start: 0.03, peak: 0.16, release: 0.26, end: 0.49 }));
    }
  },
});

export { glance };
