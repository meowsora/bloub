import { createStateClip } from "../clip.js";

/** First and second blink durations in seconds. */
const FIRST_BLINK = 0.172;
const SECOND_BLINK = 0.163;
/** Initial gaze, horizontal sweep and vertical accents in degrees. */
const GAZE = { yaw: -21, sweep: 40, pitch: 24, rise: 3, dip: 6, roll: -3, twist: 6 };
/** Travel in reference radii, turns in degrees and breathing squash ratio. */
const HEAD = { x: -0.05, travel: 0.094, y: -0.036, turn: -6.2, sweep: 13.4, squash: -0.012 };

/** Look up, letting the eyes lead the head when switching sides. */
const think = createStateClip({
  id: "think",
  duration: 5.6,
  transition: 0.32,
  poster: 0.57,
  softFor: ["smile", "surprise"],
  pose(_progress, rig) {
    const gaze = rig.bump(0.31, 0.394, 0.675, 0.797);
    const head = rig.bump(0.325, 0.459, 0.691, 0.867);
    const dip = rig.bump(0.47, 0.61, 0.69, 0.755);
    const breath = rig.wave(0.05, 2);

    rig.aim(
      {
        yaw: GAZE.yaw + GAZE.sweep * gaze,
        pitch: GAZE.pitch + GAZE.rise * breath - GAZE.dip * dip,
        roll: GAZE.roll + GAZE.twist * gaze,
      },
      0.94,
    );
    rig.move({
      x: HEAD.x + HEAD.travel * head,
      y: HEAD.y * breath,
      turn: HEAD.turn + HEAD.sweep * head,
      squash: HEAD.squash * breath,
    });
    rig.shut(
      rig.blinkWeightFor({ at: 1.69, duration: FIRST_BLINK }) +
        rig.blinkWeightFor({ at: 4.34, duration: SECOND_BLINK }),
    );
  },
});

export { think };
