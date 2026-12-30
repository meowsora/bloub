import { EDGE_MARGIN_PIXELS } from "../constants.js";
import type { Frame, Rgb } from "../drawing.js";
import type { Primitives } from "./primitives.js";
import { createProgram } from "./program.js";
import type { Program } from "./program.js";
import { bodyFragment } from "./shaders/body.frag.js";
import { quadVertex } from "./shaders/quad.vert.js";

/** Multiplier on the largest sampled radius to avoid clipping the body. */
const BODY_BOUNDS_SCALE = 1.125;

/** Helpers draw only the requested part of the current frame, in body space. */
interface Paint {
  body(color: Rgb): void;
  eyes(color: Rgb): void;
}

function createPainter(gl: WebGL2RenderingContext, primitives: Primitives) {
  let program: Program | undefined;

  function prepare(frame: Frame, pixel: number, bind?: () => void): Paint {
    const {
      transform,
      eyes,
      body: { radii },
    } = frame;
    const margin = (EDGE_MARGIN_PIXELS * pixel) / Math.min(transform.scaleX, transform.scaleY);

    function unbind() {
      if (bind) {
        gl.bindVertexArray(null);
      }
    }
    return {
      body(color) {
        bind?.();
        program ??= createProgram(gl, quadVertex, bodyFragment);
        const reach = Math.max(...radii) * BODY_BOUNDS_SCALE + margin;
        primitives.place(program, transform, pixel);
        program.set("bounds", 0, 0, reach, reach);
        program.setArray("radii", radii, 4);
        program.set("ink", ...color);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        unbind();
      },
      eyes(color) {
        if (eyes.length) {
          bind?.();
          primitives.drawEyes(eyes, transform, pixel, color, margin);
          unbind();
        }
      },
    };
  }
  return { prepare, dispose: () => program?.dispose() };
}

export { createPainter };
export type { Paint };
