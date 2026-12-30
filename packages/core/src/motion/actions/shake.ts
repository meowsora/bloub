import { pulse } from "../../math.js";
import { createActionClip } from "../clip.js";

/** Maximum eye lead as a fraction of the action. */
const GAZE_LEAD = 0.023;
/** Gaze deflections in degrees and fraction of resting yaw to suppress. */
const GAZE = { yaw: 19, pitch: -3, concern: -6, centering: 0.72 };
/** Side travel in radii, turn in degrees and squash ratio. */
const HEAD = { x: 0.082, turn: 5.25, squash: 0.024 };

/** Four alternating swings of decreasing amplitude. */
function swing(progress: number) {
  return (
    pulse(progress, 0, 0.154, 0.154, 0.3) -
    0.87 * pulse(progress, 0.195, 0.37, 0.37, 0.508) +
    0.51 * pulse(progress, 0.366, 0.553, 0.553, 0.715) -
    0.26 * pulse(progress, 0.563, 0.748, 0.748, 0.95)
  );
}

/** Shake the head with the gaze slightly ahead. */
const shake = createActionClip({
  id: "shake",
  duration: 0.96,
  transition: 0.27,
  poster: 0.155,
  direction: "same",
  takeover: 0.46,
  softFor: ["smile", "surprise"],
  pose(progress, rig, { direction, footOffset }) {
    const head = direction * swing(progress);
    const lead = GAZE_LEAD * Math.sin(Math.PI * progress);
    const gaze = direction * swing(progress + lead);
    const hold = rig.bump(0, 0.14, 0.77, 1);

    rig.aim({
      yaw: rig.gaze.yaw * (1 - GAZE.centering * hold) + GAZE.yaw * gaze * rig.gain,
      pitch:
        rig.gaze.pitch +
        GAZE.pitch * hold +
        (rig.expression === "concern" ? GAZE.concern * hold : 0),
      roll: rig.gaze.roll * (rig.expression === "firm" ? 1 - hold : 1),
    });
    rig.move({
      x: HEAD.x * head,
      turn: HEAD.turn * head,
      squash: HEAD.squash * hold,
      ground: footOffset,
    });
  },
});

export { shake };
