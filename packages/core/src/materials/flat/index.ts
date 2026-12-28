import { createPainter } from "../../webgl/paint.js";
import type { Primitives } from "../../webgl/primitives.js";
import type { Surface } from "../../webgl/surface.js";

function createFlat(gl: WebGL2RenderingContext, primitives: Primitives): Surface {
  const painter = createPainter(gl, primitives);
  return {
    drawBody(frame, colors, pixel) {
      const paint = painter.prepare(frame, colors, pixel);
      paint.body();
      paint.eyes();
    },
    dispose: painter.dispose,
  };
}

export { createFlat };
