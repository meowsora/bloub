import { ANTIALIAS_HALF_WIDTH, PATH_POINTS } from "../../constants.js";

const pathDistanceGlsl: string = /* glsl */ `#version 300 es
precision highp float;

const int PATH_POINTS = ${PATH_POINTS};
const float ANTIALIAS_HALF_WIDTH = ${ANTIALIAS_HALF_WIDTH};
const float MIN_PIXEL_WIDTH = 1e-6;
const float MIN_NORMAL_LENGTH = 1e-6;
const float MIN_EDGE_SQUARED = 1e-12;
const float MAX_DISTANCE_SQUARED = 1e8;

in vec2 p;
uniform vec2 uPoints[PATH_POINTS];
uniform vec3 uTint;
out vec4 result;

float distanceToPath(vec2 position, out vec2 normal) {
  bool inside = false;
  vec2 a = uPoints[PATH_POINTS - 1];
  float nearest = MAX_DISTANCE_SQUARED;
  vec2 delta = vec2(0.0);

  for (int i = 0; i < PATH_POINTS; i++) {
    vec2 b = uPoints[i];
    vec2 edge = b - a;
    vec2 q = position - a;
    float along = clamp(dot(q, edge) / max(dot(edge, edge), MIN_EDGE_SQUARED), 0.0, 1.0);
    vec2 offset = q - edge * along;
    float squared = dot(offset, offset);
    if (squared < nearest) {
      nearest = squared;
      delta = offset;
    }

    if ((a.y > position.y) != (b.y > position.y) && q.x < edge.x * q.y / edge.y) {
      inside = !inside;
    }
    a = b;
  }

  float dist = sqrt(nearest);
  float signedDistance = inside ? -dist : dist;
  normal = dist > MIN_NORMAL_LENGTH ? delta / dist : vec2(1.0, 0.0);
  return signedDistance;
}
`;

const pathFragment =
  pathDistanceGlsl +
  /* glsl */ `
void main() {
  vec2 normal;
  float signedDistance = distanceToPath(p, normal);
  float pixel = length(vec2(dot(normal, dFdx(p)), dot(normal, dFdy(p))));
  float w = ANTIALIAS_HALF_WIDTH * max(pixel, MIN_PIXEL_WIDTH);
  result = vec4(uTint, 1.) * (1.0 - smoothstep(-w, w, signedDistance));
}
`;

export { pathFragment, pathDistanceGlsl };
