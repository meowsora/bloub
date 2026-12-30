import { TAU } from "../../constants.js";
import { createEyePair } from "../../geometry/face.js";
import { ease } from "../../math.js";
import { createStateClip } from "../clip.js";

/** Inhale peak as a fraction of the breathing cycle. */
const INHALE = 0.415;
/** Eye spacing and closed lids in body radii. */
const GAP = 0.582;
const EYES = createEyePair(0.433, 0.106, 0, -0.097, 0.018);
/** Resting gaze in degrees. */
const GAZE = { yaw: -4, pitch: -13, roll: 1 };
/** Resting offset in reference radii, rotation in degrees and squash ratio. */
const REST = { x: -0.044, turn: -9.5, squash: 0.142 };
/** Breath amplitudes in degrees and squash ratio. */
const BREATH = { pitch: 1.5, turn: 1.4, squash: 0.059 };

/** Breathe with closed eyes. Ignore actions until the state changes. */
const sleep = createStateClip({
  id: "sleep",
  duration: 4.4,
  transition: 0.46,
  poster: 0.2,
  allowActions: false,
  pose(progress, rig) {
    const breath = ease(progress, 0, INHALE) - ease(progress, INHALE, 1);
    const sway = Math.sin(TAU * progress);

    rig.eyes = EYES;
    rig.gap = GAP;
    rig.aim(GAZE.yaw, GAZE.pitch + BREATH.pitch * breath, 1, GAZE.roll);
    rig.move({
      x: REST.x,
      turn: REST.turn + BREATH.turn * sway,
      squash: REST.squash - BREATH.squash * breath,
      ground: 1,
    });
  },
});

export { sleep };
