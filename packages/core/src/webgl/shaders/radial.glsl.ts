import { RADIAL_SAMPLES, TAU } from "../../constants.js";

/** Inputs and circular indexing shared by the shaders that evaluate the body profile. */
const radialGlsl: string = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

const int RADIAL_SAMPLES = ${RADIAL_SAMPLES};
const float TAU = ${TAU};
const float STEP = TAU / float(RADIAL_SAMPLES);
const float ANGLE_EPSILON = 1e-8;

in vec2 p;
uniform vec4 uRadii[RADIAL_SAMPLES / 4];
out vec4 result;

float sampleAt(int index) {
  int wrapped = index & (RADIAL_SAMPLES - 1);
  return uRadii[wrapped >> 2][wrapped & 3];
}
`;

export { radialGlsl };
