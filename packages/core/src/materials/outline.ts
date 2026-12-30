import { EDGE_MARGIN_PIXELS } from "../constants.js";
import type { Frame, Rgb } from "../frame.js";
import type { Primitives } from "../webgl/primitives.js";
import type { Program } from "../webgl/program.js";

/** Extra reach in local radii for the die cut, casing and their shadows. */
const OUTLINE_PADDING = 0.28;

interface OutlineInput {
  readonly frame: Frame;
  readonly color: Rgb;
  /** Reference radii per buffer pixel. */
  readonly pixel: number;
  /** Fraction of the body inside the border. */
  readonly scale: number;
}

/** Scale the print and its eyes together, leaving the player's motion in canvas space. */
function placeOutline(
  primitives: Primitives,
  program: Program,
  { frame, color, pixel, scale }: OutlineInput,
) {
  const { transform, body } = frame;
  const pose = {
    ...transform,
    scaleX: transform.scaleX * scale,
    scaleY: transform.scaleY * scale,
  };
  const localPixel = pixel / Math.min(pose.scaleX, pose.scaleY);
  const reach = Math.max(...body.radii) + OUTLINE_PADDING + EDGE_MARGIN_PIXELS * localPixel;
  primitives.place(program, pose, pixel);
  program.set("uBounds", 0, 0, reach, reach);
  program.setArray("uRadii", body.radii, 4);
  program.set("uColor", ...color);
  program.set("uPixel", localPixel);
  return { pose, localPixel };
}

export { placeOutline };
