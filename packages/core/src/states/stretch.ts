import { createClip } from "./define.js";

/** Upward gaze and extra drowsy dip in degrees. */
const PITCH = { lift: 11, dip: -7 };
/** Side travel in reference radii. */
const LEAN = -0.084;
/** Turn in degrees and horizontal deformation ratios for each phase. */
const TURN = { coil: 2.3, bend: -8.6, sigh: 1.8 };
const SQUASH = { coil: 0.071, reach: -0.124, sigh: 0.043 };

/** Rise slowly with eyes closed, then settle. */
const stretch = createClip({
  id: "stretch",
  duration: 1.96,
  morph: 0.28,
  poster: 0.53,
  loop: false,
  takeover: 0.86,
  protectBlink: { until: 0.83 },
  pose(_progress, frame) {
    const coil = frame.bump({ peak: 0.135, release: 0.135, end: 0.311 });
    const reach = frame.bump({ start: 0.148, peak: 0.442, release: 0.572, end: 0.827 });
    const bend = frame.bump({ start: 0.307, peak: 0.583, release: 0.616, end: 0.88 });
    const sigh = frame.bump({ start: 0.677, peak: 0.814, release: 0.82 });
    const closed = frame.bump({ start: 0.037, peak: 0.213, release: 0.627, end: 0.825 });

    frame.shut(closed, -1, "reach");
    frame.aim(0, PITCH.lift, closed, 0);
    if (frame.expression === "drowsy") {
      frame.aim(
        frame.gaze.yaw,
        frame.gaze.pitch + PITCH.dip * frame.bump({ start: 0.71, peak: 0.806, release: 0.832 }),
      );
    }
    frame.move({
      x: LEAN * bend,
      turn: TURN.coil * coil + TURN.bend * bend + TURN.sigh * sigh,
      squash: SQUASH.coil * coil + SQUASH.reach * reach + SQUASH.sigh * sigh,
      ground: "plant",
    });
  },
});

export { stretch };
