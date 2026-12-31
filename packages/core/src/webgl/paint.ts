import { EDGE_MARGIN_PIXELS } from "../constants.js";
import type { Rgb } from "../frame.js";
import { parseHex } from "../hex.js";
import type { Hex } from "../hex.js";
import type { Program } from "./program.js";
import { bodyFragment } from "./shaders/body.frag.js";
import { quadVertex } from "./shaders/quad.vert.js";
import type { SurfaceContext, SurfaceInput } from "./surface.js";

/** Multiplier on the largest sampled radius to avoid clipping the body. */
const BODY_BOUNDS_SCALE = 1.125;

/** Normalized RGB channels or a six-digit hex color. */
type PaintColor = Rgb | Hex;

/** Helpers draw only the requested part of the current frame, in the current palette by default. */
interface Paint {
  body(color?: PaintColor): void;
  eyes(color?: PaintColor): void;
}

function resolveRgb(color: PaintColor): Rgb {
  return typeof color === "string" ? parseHex(color) : color;
}

/** Compile the body program on first use. Materials can draw without these helpers. */
function createPainter({ gl, primitives, program }: SurfaceContext) {
  let shape: Program | undefined;

  return ({ frame, colors, pixel }: SurfaceInput): Paint => {
    const { transform, body, eyes } = frame;
    const margin = (EDGE_MARGIN_PIXELS * pixel) / Math.min(transform.scaleX, transform.scaleY);

    return {
      body(color = colors.body) {
        shape ??= program(quadVertex, bodyFragment);
        const reach = Math.max(...body.radii) * BODY_BOUNDS_SCALE + margin;
        primitives.place(shape, transform, pixel);
        shape.set("uBounds", 0, 0, reach, reach);
        shape.setArray("uRadii", body.radii, 4);
        shape.set("uInk", ...resolveRgb(color));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      eyes(color = colors.eyes) {
        primitives.drawEyes(eyes, { transform, pixel, color: resolveRgb(color), margin });
      },
    };
  };
}

export { createPainter };
export type { Paint };
