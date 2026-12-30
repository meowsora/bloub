import { createPainter } from "../../webgl/paint.js";
import type { Primitives } from "../../webgl/primitives.js";
import type { Surface } from "../../webgl/surface.js";
import { createMaterial } from "../value.js";

/** Solid body with contrasting eyes. */
const flat = createMaterial("flat", createFlat);

function createFlat(gl: WebGL2RenderingContext, primitives: Primitives): Surface {
  const painter = createPainter(gl, primitives);
  return {
    drawBody(frame, colors, pixel) {
      const paint = painter.prepare(frame, pixel);
      paint.body(colors.body);
      paint.eyes(colors.eyes);
    },
    dispose: painter.dispose,
  };
}

export { flat };
