import { createPainter } from "../../webgl/paint.js";
import { createMaterial } from "../material.js";

/** Solid body with contrasting eyes. */
const flat = createMaterial("flat", (context) => {
  const prepare = createPainter(context);
  return {
    drawBody({ frame, colors, pixel }) {
      const paint = prepare(frame, pixel);
      paint.body(colors.body);
      paint.eyes(colors.eyes);
    },
  };
});

export { flat };
