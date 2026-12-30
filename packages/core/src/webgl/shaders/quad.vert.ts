const quadVertex: string = /* glsl */ `#version 300 es

uniform vec4 uModel, uView;
uniform vec4 uBounds;
out vec2 p;

vec4 project(vec2 p) {
  vec2 world = mat2(uModel.xy, uModel.zw) * p + uView.xy;

  return vec4(world * uView.zw, 0.0, 1.0);
}

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  p = uBounds.xy + corner * uBounds.zw;
  gl_Position = project(p);
}
`;

export { quadVertex };
