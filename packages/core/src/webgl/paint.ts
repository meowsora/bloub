import { EDGE_MARGIN_PIXELS } from "../constants.js";
import type { Frame, Rgb } from "../frame.js";
import type { Program } from "./program.js";
import { bodyFragment } from "./shaders/body.frag.js";
import { quadVertex } from "./shaders/quad.vert.js";
import type { SurfaceContext } from "./surface.js";

/** Multiplier on the largest sampled radius to avoid clipping the body. */
const BODY_BOUNDS_SCALE = 1.125;

/** Helpers draw only the requested part of the current frame, in body space. */
interface Paint {
  body(color: Rgb): void;
  eyes(color: Rgb): void;
}

/** Compile the body program on first use. Materials can draw without these helpers. */
function createPainter({ gl, primitives, program }: SurfaceContext) {
  let shape: Program | undefined;

  return ({ transform, body, eyes }: Frame, pixel: number): Paint => {
    const margin = (EDGE_MARGIN_PIXELS * pixel) / Math.min(transform.scaleX, transform.scaleY);

    return {
      body(color) {
        shape ??= program(quadVertex, bodyFragment);
        const reach = Math.max(...body.radii) * BODY_BOUNDS_SCALE + margin;
        primitives.place(shape, transform, pixel);
        shape.set("uBounds", 0, 0, reach, reach);
        shape.setArray("uRadii", body.radii, 4);
        shape.set("uInk", ...color);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      eyes(color) {
        primitives.drawEyes(eyes, { transform, pixel, color, margin });
      },
    };
  };
}

export { createPainter };
export type { Paint };
