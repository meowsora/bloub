import { createPainter } from "../../webgl/paint.js";
import { createMaterial } from "../material.js";

/** Solid body with contrasting eyes. */
const flat = createMaterial("flat", (context) => {
  const prepare = createPainter(context);
  return {
    draw(input) {
      const paint = prepare(input);
      paint.body();
      paint.eyes();
    },
  };
});

export { flat };
