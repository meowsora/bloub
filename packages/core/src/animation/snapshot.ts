import type { Frame } from "../frame.js";
import { fitBody } from "../geometry/body.js";
import type { Lean } from "../geometry/body.js";
import { blendEyes, blendGaze, applyOpticalSizing } from "../geometry/face.js";
import type { HeadGaze } from "../geometry/face.js";
import { fitEyes } from "../geometry/projection.js";
import type { FittedShape } from "../geometry/shape.js";
import { lerp } from "../math.js";
import type { Pose } from "../motion/pose-rig.js";

type CapturedPose = (direction: HeadGaze) => Pose;

/** Preserve the visible pose as the underlying gaze changes, even at a held time. */
function capturePose(pose: Pose, reference: HeadGaze): CapturedPose {
  const { gaze } = pose;
  return (direction) => ({
    ...pose,
    gaze: {
      yaw: gaze.yaw + (direction.yaw - reference.yaw),
      pitch: gaze.pitch + (direction.pitch - reference.pitch),
      roll: gaze.roll + (direction.roll - reference.roll),
    },
  });
}

function blendPoses(from: Pose, to: Pose, t: number): Pose {
  const a = from.stance;
  const b = to.stance;
  return {
    gaze: blendGaze(from.gaze, to.gaze, t),
    gap: lerp(from.gap, to.gap, t),
    eyes: [blendEyes(from.eyes[0], to.eyes[0], t), blendEyes(from.eyes[1], to.eyes[1], t)],
    stance: {
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      turn: lerp(a.turn, b.turn, t),
      squash: lerp(a.squash, b.squash, t),
      scale: lerp(a.scale, b.scale, t),
      ground: lerp(a.ground, b.ground, t),
    },
  };
}

/** Fit once, after composing the loop, expression and action at this time. */
function renderFrame(
  pose: Pose,
  shape: FittedShape,
  { size, lean }: { size?: number | undefined; lean?: Lean | undefined },
): Frame {
  const { transform } = fitBody(shape, pose.stance, lean);
  // Size the blended pose before projection so resizing preserves active actions.
  const face =
    size === undefined
      ? pose
      : applyOpticalSizing(pose, size * Math.sqrt(transform.scaleX * transform.scaleY));

  return { transform, body: { radii: shape.radii }, eyes: fitEyes(face, shape) };
}

export { blendPoses, capturePose, renderFrame };
export type { CapturedPose };
