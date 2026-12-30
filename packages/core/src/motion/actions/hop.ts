import { clamp } from "../../math.js";
import { createActionClip } from "../clip.js";

/** Takeoff time and airborne duration as fractions of the action. */
const TAKEOFF = 0.232;
const AIR_TIME = 0.468;
/** Fraction of airborne time over which push-off and impact blend into the parabola. */
const CONTACT = 0.08;
/** Peak travel in reference radii. */
const TRAVEL = { x: 0.041, y: -0.218 };
/** Extra curvature of smiling eyes in reference radii. */
const SMILE_BEND = 0.015;
/** Body turn and gaze pitch offsets in degrees. */
const TURN = { coil: -1.6, flight: 4.8, land: -1.9 };
const PITCH = { rise: 9, land: -3.5 };
/** Horizontal deformation ratios through takeoff and landing. */
const SQUASH = { coil: 0.119, push: -0.039, stretch: -0.034, land: 0.101, rebound: -0.019 };

/** Jump once with a small rebound. */
const hop = createActionClip({
  id: "hop",
  duration: 0.86,
  transition: 0.21,
  poster: 0.47,
  takeover: 0.82,
  softFor: ["focus", "curious"],
  pose(progress, rig) {
    const coil = rig.bump(0, 0.141, 0.146, 0.305);
    const push = rig.bump(0.158, 0.322, 0.322, 0.452);
    const land = rig.bump(0.626, 0.769, 0.769, 0.903);
    const rebound = rig.bump(0.811, 0.909, 0.909, 1);

    // Round just the contact frames, leaving the center of the arc ballistic.
    const flight = clamp((progress - TAKEOFF) / AIR_TIME);
    const edge = Math.min(flight, 1 - flight);
    const phase = edge < CONTACT ? (edge ** 2 * (2 - edge / CONTACT)) / CONTACT : edge;
    const height = 4 * phase * (1 - phase);
    const rise = rig.bump(0.05, 0.25, 0.355, 0.716);
    const stretch = rig.bump(0.514, 0.621, 0.63, 0.767);

    rig.aim(rig.gaze.yaw, rig.gaze.pitch + PITCH.rise * rise + PITCH.land * land);
    rig.move({
      x: TRAVEL.x * height,
      y: TRAVEL.y * height,
      turn: TURN.coil * coil + TURN.flight * height + TURN.land * land,
      squash:
        SQUASH.coil * coil +
        SQUASH.push * push +
        SQUASH.stretch * stretch +
        SQUASH.land * land +
        SQUASH.rebound * rebound,
      ground: 1 - height,
    });
    if (rig.expression === "smile") {
      const bend = SMILE_BEND * rig.bump(0.161, 0.355, 0.55, 0.715);
      rig.changeEyes((eye) => ({ ...eye, bend: eye.bend + bend }));
    }
  },
});

export { hop };
