import { ANTIALIAS_HALF_WIDTH } from "../../constants.js";
import { radialGlsl } from "./radial.glsl.js";

const bodyFragment =
  radialGlsl +
  /* glsl */ `
const float ANTIALIAS_HALF_WIDTH = ${ANTIALIAS_HALF_WIDTH};
const float MIN_PIXEL_WIDTH = 1e-6;
uniform vec3 uInk;

float coverage(float distanceToEdge) {
  vec2 gradient = vec2(dFdx(distanceToEdge), dFdy(distanceToEdge));
  float w = ANTIALIAS_HALF_WIDTH * max(length(gradient), MIN_PIXEL_WIDTH);
  return 1.0 - smoothstep(-w, w, distanceToEdge);
}

float radiusAt(vec2 v) {
  float sampleIndex = atan(v.y, v.x + ANGLE_EPSILON) / STEP;
  int i = int(floor(sampleIndex));
  float t = fract(sampleIndex);
  float a = sampleAt(i - 1);
  float b = sampleAt(i);
  float c = sampleAt(i + 1);
  float d = sampleAt(i + 2);

  float m0 = 0.5 * (c - a);
  float m1 = 0.5 * (d - b);
  float quadratic = 3.0 * (c - b) - 2.0 * m0 - m1;
  float cubic = 2.0 * (b - c) + m0 + m1;
  return b + t * (m0 + t * (quadratic + t * cubic));
}

void main() {
  float mask = coverage(length(p) - radiusAt(p));
  result = vec4(uInk, 1.0) * mask;
}
`;

export { bodyFragment };
