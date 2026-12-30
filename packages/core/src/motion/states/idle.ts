import { createStateClip } from "../clip.js";

/** First and second blink durations in seconds. */
const FIRST_BLINK = 0.157;
const SECOND_BLINK = 0.205;
/** Side drift in reference radii, body turn and gaze yaw in degrees. */
const DRIFT = { x: 0.012, turn: 0.93, yaw: 4.5 };
/** Breathing squash ratio and gaze pitch in degrees. */
const BREATH = { squash: 0.019, pitch: 1.7 };

/** Two slow breathing waves and staggered blinks. */
const idle = createStateClip({
  id: "idle",
  duration: 7.6,
  transition: 0.3,
  follow: true,
  softFor: ["surprise"],
  pose(_progress, rig) {
    const breath = 0.62 * rig.wave(0, 2) + 0.38 * rig.wave(0, 3);
    const drift = rig.bump(0.12, 0.19, 0.337, 0.43) - rig.bump(0.635, 0.68, 0.81, 0.93);

    rig.move({
      x: DRIFT.x * drift,
      turn: DRIFT.turn * drift,
      squash: -BREATH.squash * breath,
      ground: 1,
    });
    rig.aim({
      yaw: rig.gaze.yaw + DRIFT.yaw * drift * rig.look.wander,
      pitch: rig.gaze.pitch + BREATH.pitch * breath * rig.look.wander,
    });
    rig.shut(
      rig.blinkWeightFor({ at: 1.86 + rig.idleOffset, duration: FIRST_BLINK }) +
        rig.blinkWeightFor({ at: 5.93 - rig.idleOffset, duration: SECOND_BLINK }),
    );
  },
});

export { idle };
