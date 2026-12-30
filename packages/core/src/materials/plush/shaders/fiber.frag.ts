import { header } from "./common.glsl.js";

/** Fade from the given fraction of the half-width to just past the edge of the ribbon. */
function strandFragment(fadeStart: number): string {
  return (
    header +
    /* glsl */ `
const vec2 EDGE_FADE = vec2(${fadeStart}, 1.04);
in vec4 vColor;
in float vEdge;
out vec4 frag;
void main() {
  float alpha = vColor.a * (1. - smoothstep(EDGE_FADE.x, EDGE_FADE.y, abs(vEdge)));
  frag = vec4(vColor.rgb * alpha, alpha);
}
`
  );
}

export { strandFragment };
