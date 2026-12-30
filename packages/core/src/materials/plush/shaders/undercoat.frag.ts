import { headerGlsl } from "./common.glsl.js";

/** Opaque backing for the two cached fiber layers, in unit disk space. */
const undercoatFragment =
  headerGlsl +
  /* glsl */ `
const float BACKING_HEIGHT = .485;
const float EDGE_INSET = .07;
const float EDGE_OUTSET = .012;
in vec2 vPoint;
out vec4 frag;
void main() {
  float alpha = 1. - smoothstep(-EDGE_INSET, EDGE_OUTSET, length(vPoint * COAT_EXTENT) - 1.);
  frag = vec4(.5, .5, BACKING_HEIGHT, 1.) * alpha;
}
`;

export { undercoatFragment };
