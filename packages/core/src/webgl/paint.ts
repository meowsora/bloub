import { EDGE_MARGIN_PIXELS } from "../constants.js";
import type { AvatarColors, Frame } from "../drawing.js";
import { paintColor } from "./paint-color.js";
import type { PaintColor } from "./paint-color.js";
import { createPathReader } from "./paint-path.js";
import type { PathData, PathStyle } from "./paint-path.js";
import type { Primitives } from "./primitives.js";
import { createProgram } from "./program.js";
import type { Program } from "./program.js";
import { bodyFragment } from "./shaders/body.frag.js";
import { paintFragment } from "./shaders/path.frag.js";
import { quadVertex } from "./shaders/quad.vert.js";

/** Multiplier on the largest sampled radius to avoid clipping the body. */
const BODY_BOUNDS_SCALE = 1.125;

/** Helpers draw only the requested part of the current frame, in body space. */
interface Paint {
  /** Default to the current body color. */
  body(color?: PaintColor): void;
  /** Default to the current eye color. */
  eyes(color?: PaintColor): void;
  /** Draw one contour in design units. Fills close implicitly. Use Z to close a stroke. */
  path(data: PathData, style: PathStyle): void;
}

function createPainter(gl: WebGL2RenderingContext, primitives: Primitives) {
  let program: Program | undefined;
  let detail: Program | undefined;
  let readPath: ReturnType<typeof createPathReader> | undefined;
  const { place, path, drawPath, uploadPath } = primitives;

  function prepare(frame: Frame, colors: AvatarColors, pixel: number, bind?: () => void): Paint {
    const {
      transform,
      eyes,
      body: { radii },
    } = frame;
    const margin = (EDGE_MARGIN_PIXELS * pixel) / Math.min(transform.scaleX, transform.scaleY);

    let uploadedRadii = false;

    function unbind() {
      if (bind) {
        gl.bindVertexArray(null);
      }
    }
    return {
      body(color) {
        const ink = color === undefined ? colors.body : paintColor(color);
        bind?.();
        program ??= createProgram(gl, quadVertex, bodyFragment);
        const body = program;
        const reach = Math.max(...radii) * BODY_BOUNDS_SCALE + margin;
        place(body, transform, pixel);
        body.set("bounds", 0, 0, reach, reach);
        body.setArray("radii", radii, 4);
        body.set("ink", ...ink);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        unbind();
      },
      path(data, style) {
        readPath ??= createPathReader();
        const { points, local, closed, clipped, fill, stroke, halfWidth } = readPath(data, style);
        bind?.();
        detail ??= createProgram(gl, quadVertex, paintFragment);
        const brush = detail;
        place(brush, transform, pixel);
        uploadPath(brush, points, margin + (stroke ? halfWidth : 0), local);
        brush.setInt("clipped", Number(clipped));
        if (clipped && !uploadedRadii) {
          brush.setArray("radii", radii, 4);
          uploadedRadii = true;
        }
        if (fill) {
          brush.setInt("closed", 1);
          brush.set("halfWidth", 0);
          brush.set("tint", ...fill);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        if (stroke) {
          brush.setInt("closed", Number(closed));
          brush.set("halfWidth", halfWidth);
          brush.set("tint", ...stroke);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        unbind();
      },
      eyes(color) {
        const ink = color === undefined ? colors.eyes : paintColor(color);
        if (eyes.length) {
          bind?.();
          place(path, transform, pixel);
          for (const eye of eyes) {
            drawPath(eye.points, ink, margin);
          }
          unbind();
        }
      },
    };
  }

  function dispose() {
    program?.dispose();
    detail?.dispose();
  }

  return { prepare, dispose };
}

export { createPainter };
export type { Paint };
