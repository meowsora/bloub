import { ANTIALIAS_HALF_WIDTH } from "../constants.js";
import { radialGlsl } from "../webgl/shaders/radial.glsl.js";

/**
 * Measure distance to actual contour segments in a basis aligned with the ray.
 * Restrict the search to a narrow band around the edge. A radial difference alone
 * makes the trim pinch on steep flanks and at the feet of the ghost.
 */
const outlineGlsl =
  radialGlsl +
  /* glsl */ `
const vec2 TURN = vec2(cos(STEP), sin(STEP));
const float MIN_EDGE_SQUARED = 1e-12;
const float BAND = .51;
const int SPAN = 13;
const float ANTIALIAS_HALF_WIDTH = ${ANTIALIAS_HALF_WIDTH};
uniform vec3 uColor;
uniform float uPixel;

float coverage(float distance) {
  float w = ANTIALIAS_HALF_WIDTH * uPixel;
  return 1. - smoothstep(-w, w, distance);
}

float edgeDistance(vec2 q) {
  float index = atan(q.y, q.x + ANGLE_EPSILON) / STEP;
  int mid = int(floor(index));
  float r = length(q);
  float delta = r - mix(sampleAt(mid), sampleAt(mid + 1), fract(index));
  if (abs(delta) > BAND) return delta;

  int start = mid - SPAN;
  float phase = (float(start) - index) * STEP;
  vec2 axis = vec2(cos(phase), sin(phase));
  vec2 a = axis * sampleAt(start) - vec2(r, 0.);
  float nearest = delta * delta;
  for (int k = 1; k <= 2 * SPAN + 1; ++k) {
    axis = mat2(TURN, vec2(-TURN.y, TURN.x)) * axis;
    vec2 b = axis * sampleAt(start + k) - vec2(r, 0.);
    vec2 stepVector = b - a;
    float t = clamp(-dot(a, stepVector) / max(dot(stepVector, stepVector), MIN_EDGE_SQUARED), 0., 1.);
    vec2 offset = a + stepVector * t;
    nearest = min(nearest, dot(offset, offset));
    a = b;
  }
  return sign(delta) * sqrt(nearest);
}
`;

export { outlineGlsl };
