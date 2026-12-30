import { PATH_POINTS } from "../constants.js";
import type { Frame, Rgb, Transform } from "../frame.js";
import type { Point } from "../geometry/silhouette.js";
import { createProgram } from "./program.js";
import type { Program } from "./program.js";
import { pathFragment } from "./shaders/path.frag.js";
import { quadVertex } from "./shaders/quad.vert.js";

interface EyeStyle {
  readonly transform: Transform;
  /** Reference radii per buffer pixel. */
  readonly pixel: number;
  readonly color: Rgb;
  /** Extra reach around each outline in body radii. */
  readonly margin: number;
}

type Primitives = ReturnType<typeof createPrimitives>;

function createPrimitives(gl: WebGL2RenderingContext) {
  const path = createProgram(gl, quadVertex, pathFragment);
  const vertexArray = gl.createVertexArray();
  const coordinates = new Float32Array(PATH_POINTS * 2);

  function bind() {
    gl.bindVertexArray(vertexArray);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  function place(program: Program, { scaleX, scaleY, x, y, roll }: Transform, pixel: number) {
    const cos = Math.cos(roll);
    const sin = Math.sin(roll);
    program.use();
    program.set("uModel", cos * scaleX, sin * scaleX, -sin * scaleY, cos * scaleY);
    program.set(
      "uView",
      x,
      y,
      2 / (pixel * gl.drawingBufferWidth),
      -2 / (pixel * gl.drawingBufferHeight),
    );
  }

  function uploadPath(program: Program, points: readonly Point[], margin: number) {
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const [i, { x, y }] of points.entries()) {
      coordinates[i * 2] = x;
      coordinates[i * 2 + 1] = y;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }

    // Limit the distance calculation to the bounding box of this eye.
    program.set(
      "uBounds",
      (left + right) / 2,
      (top + bottom) / 2,
      (right - left) / 2 + margin,
      (bottom - top) / 2 + margin,
    );
    program.setArray("uPoints", coordinates, 2);
  }

  function drawEyes(eyes: Frame["eyes"], { transform, pixel, color, margin }: EyeStyle) {
    place(path, transform, pixel);
    path.set("uTint", ...color);
    for (const eye of eyes) {
      uploadPath(path, eye.points, margin);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  return { bind, place, drawEyes, uploadPath };
}

export { createPrimitives };
export type { Primitives };
