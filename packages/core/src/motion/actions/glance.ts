import { createActionClip } from "../clip.js";

/** Gaze angles in degrees and retained fraction of the starting pitch. */
const GAZE = { yaw: 29, pitch: 6, roll: 2, retainPitch: 0.53 };
/** Head travel in radii, rotation in degrees and squash ratio. */
const HEAD = { x: 0.069, y: -0.017, turn: 3.5, squash: -0.015 };

/** Look aside with the eyes leading the turn and return. */
const glance = createActionClip({
  id: "glance",
  duration: 0.74,
  transition: 0.305,
  poster: 0.4,
  takeover: 0.33,
  direction: "opposite",
  pose(_progress, rig, { direction }) {
    const gaze = rig.bump(0, 0.271, 0.498, 0.868);
    const turn = rig.bump(0.1, 0.318, 0.523, 0.963) - 0.073 * rig.bump(0.75, 0.889, 0.889, 1);

    rig.aim(
      {
        yaw: GAZE.yaw * direction,
        pitch: rig.gaze.pitch * GAZE.retainPitch + GAZE.pitch,
        roll: GAZE.roll * direction,
      },
      gaze,
    );
    rig.move({
      x: HEAD.x * turn * direction,
      y: HEAD.y * turn,
      turn: HEAD.turn * turn * direction,
      squash: HEAD.squash * turn,
      ground: 0,
    });
    if (rig.expression === "curious") {
      rig.liftEyes(0.66 * rig.bump(0.03, 0.16, 0.26, 0.49));
    }
  },
});

export { glance };
