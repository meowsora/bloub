import { clamp } from "../math.js";
import { createClip } from "./define.js";

/** Takeoff time and airborne duration as fractions of the gesture. */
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
const hop = createClip({
  id: "hop",
  duration: 0.86,
  morph: 0.21,
  poster: 0.47,
  loop: false,
  takeover: 0.82,
  pose(progress, frame) {
    const coil = frame.bump({ peak: 0.141, release: 0.146, end: 0.305 });
    const push = frame.bump({ start: 0.158, peak: 0.322, release: 0.322, end: 0.452 });
    const land = frame.bump({ start: 0.626, peak: 0.769, release: 0.769, end: 0.903 });
    const rebound = frame.bump({ start: 0.811, peak: 0.909, release: 0.909 });

    // Round just the contact frames, leaving the center of the arc ballistic.
    const flight = clamp((progress - TAKEOFF) / AIR_TIME);
    const edge = Math.min(flight, 1 - flight);
    const phase = edge < CONTACT ? (edge ** 2 * (2 - edge / CONTACT)) / CONTACT : edge;
    const height = 4 * phase * (1 - phase);
    const rise = frame.bump({ start: 0.05, peak: 0.25, release: 0.355, end: 0.716 });
    const stretch = frame.bump({ start: 0.514, peak: 0.621, release: 0.63, end: 0.767 });

    frame.aim(frame.gaze.yaw, frame.gaze.pitch + PITCH.rise * rise + PITCH.land * land);
    frame.move({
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
    if (frame.expression === "smile") {
      const bend =
        SMILE_BEND * frame.bump({ start: 0.161, peak: 0.355, release: 0.55, end: 0.715 });
      frame.changeEyes((eye) => ({ ...eye, bend: (eye.bend ?? 0) + bend }));
    }
  },
});

export { hop };
