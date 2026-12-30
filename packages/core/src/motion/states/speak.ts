import { lerp } from "../../math.js";
import { nod } from "../actions/nod.js";
import { createStateClip } from "../clip.js";

/** Preview and live blink durations, and the independent live cycle, in seconds. */
const PREVIEW_BLINK = 0.196;
const LIVE_BLINK = 0.18;
const LIVE_PERIOD = 6.4;
/** Follow syllables. The rate is in inverse seconds. */
const VOICE = { rate: 26, accent: nod };
/** Resting pitch and gaze offsets in degrees, with fractional eye lift. */
const REST_PITCH = 2;
const OPENING = { yaw: 2.2, pitch: 4, lift: 0.21 };
const ENDING = { yaw: -1.5, pitch: -2.6, lift: 0.09 };
/** Sustained lean and phrase accents in radii, degrees and fractional changes to squash and scale. */
const PRESENCE = { turn: 0.46, scale: 0.009 };
const FIRST = { x: 0.032, turn: 1.55, squash: -0.009, scale: 0.017 };
const SECOND = { x: 0.008, turn: 0.42, squash: -0.005, scale: 0.012 };

/** Two preview phrases give way to the live voice level. */
const speak = createStateClip({
  id: "speak",
  duration: 5.2,
  transition: 0.32,
  poster: 0.18,
  voice: VOICE,
  softFor: ["surprise"],
  pose(_progress, rig) {
    const level = rig.level ?? 0;
    // Audio owns the rhythm once connected. A late word has the same weight as the first.
    const opening = lerp(rig.bump(0, 0.138, 0.188, 0.417), level, rig.input);
    const ending = (1 - rig.input) * rig.bump(0.456, 0.612, 0.708, 0.963);
    rig.aim(
      {
        yaw: OPENING.yaw * opening + ENDING.yaw * ending,
        pitch: REST_PITCH + OPENING.pitch * opening + ENDING.pitch * ending,
        roll: 0,
      },
      0.94,
    );
    rig.liftEyes(OPENING.lift * opening + ENDING.lift * ending);

    const previewBlink = rig.blinkWeightFor({ at: 2.28, duration: PREVIEW_BLINK });
    const liveBlink =
      (1 - level) * rig.blinkWeightFor({ at: 4.02, duration: LIVE_BLINK, period: LIVE_PERIOD });
    rig.shut(lerp(previewBlink, liveBlink, rig.input));

    // Keep the foot and the direction of lean stable across the pause.
    const presence = lerp(rig.bump(0, 0.13, 0.81, 1), level, rig.input);
    const first = lerp(rig.bump(0.016, 0.166, 0.21, 0.455), level, rig.input);
    const second = (1 - rig.input) * rig.bump(0.472, 0.648, 0.721, 0.974);
    rig.move({
      x: FIRST.x * first + SECOND.x * second,
      turn: PRESENCE.turn * presence + FIRST.turn * first + SECOND.turn * second,
      squash: FIRST.squash * first + SECOND.squash * second,
      scale: 1 + PRESENCE.scale * presence + FIRST.scale * first + SECOND.scale * second,
      ground: 1,
    });
  },
});

export { speak };
