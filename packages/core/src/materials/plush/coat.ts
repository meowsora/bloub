import { VIEW_EXTENT } from "../../constants.js";
import { clamp, ease, lerp } from "../../math.js";
import { createProgram } from "../../webgl/program.js";
import type { Program } from "../../webgl/program.js";
import type { SurfaceContext } from "../../webgl/surface.js";
import { ATTRIBUTES, COAT_EXTENT, STRIDE } from "./constants.js";
import { growFibers } from "./fibers.js";
import { createStrandFragment } from "./shaders/fiber.frag.js";
import { strandVertex } from "./shaders/fiber.vert.js";
import { fullscreenVertex } from "./shaders/fullscreen.vert.js";
import { undercoatFragment } from "./shaders/undercoat.frag.js";
import { createTexture } from "./texture.js";

/** Fraction of a baked strand's half-width where its edge starts to fade. */
const BAKED_FADE = 0.48;
/** Side of the common coat texture, in texels including the fringe. */
const COAT_SIZE = 832;
/** Strand counts from the backing towards the surface. */
const UNDERFUR = 9664;
const PILE = 20536;
const GUARDS = 10800;
/** Number of segments per cached and animated strand. */
const BAKED_SEGMENTS = 5;
const LIVE_SEGMENTS = 8;
/** Width relative to the groom's base strand width. */
const BAKED_WIDTH = 1.59;
const LIVE_WIDTH = 1.1;
/** Projected size in device pixels where all guard hairs become visible. */
const FULL_DETAIL = 880;
/** Growth of visible guard count between linear and area scaling. */
const DENSITY_POWER = 1.36;
/** Minimum nominal half-width for fine fibers, in device pixels. */
const NAP_WIDTH = 0.45;
/** Dimensionless exponent for the smooth maximum of optical and geometric strand widths. */
const WIDTH_POWER = 4;
/** Nominal half-width of a guard strand in radii, before tapering. */
const GUARD_WIDTH = 0.00185;
/** Size range where individual tips become resolvable, in device pixels. */
const MIN_DETAIL = 18;

interface StrandBatch {
  /** Visible strands. A fraction fades in the last one. */
  readonly count: number;
  readonly segments: number;
  /** Width relative to the groom's base strand width. */
  readonly width: number;
}

/** One groom per device. Smaller avatars sample the same fibers through the mip chain. */
function createCoat(context: SurfaceContext) {
  const { gl, primitives, onDispose } = context;
  const texture = createTexture(context, {
    width: COAT_SIZE,
    height: COAT_SIZE,
    format: gl.RGBA8,
    mipmapped: true,
  });
  const ribbons = gl.createVertexArray();
  const buffer = gl.createBuffer();
  onDispose(() => {
    gl.deleteVertexArray(ribbons);
    gl.deleteBuffer(buffer);
  });

  // Reuse the vertex layout and replace the two baked layers with the live roots.
  gl.bindVertexArray(ribbons);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const bytes = Float32Array.BYTES_PER_ELEMENT;
  let offset = 0;
  for (const [i, width] of ATTRIBUTES.entries()) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, width, gl.FLOAT, false, STRIDE * bytes, offset);
    gl.vertexAttribDivisor(i, 1);
    offset += width * bytes;
  }

  function drawStrands(program: Program, { count, segments, width }: StrandBatch) {
    gl.bindVertexArray(ribbons);
    program.set("uGroom", width, 1 / segments, count);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (segments + 1), Math.ceil(count));
  }

  function bake() {
    const base = createProgram(gl, fullscreenVertex, undercoatFragment);
    const fibers = createProgram(gl, strandVertex, createStrandFragment(BAKED_FADE));
    const target = gl.createFramebuffer();
    primitives.bind();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, COAT_SIZE, COAT_SIZE);
    gl.clear(gl.COLOR_BUFFER_BIT);
    base.use();
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    fibers.use();
    fibers.set("uTexel", (2 * COAT_EXTENT) / COAT_SIZE);
    for (const [layer, count] of [
      ["underfur", UNDERFUR],
      ["pile", PILE],
    ] as const) {
      gl.bufferData(gl.ARRAY_BUFFER, growFibers(count, layer), gl.STATIC_DRAW);
      drawStrands(fibers, { count, segments: BAKED_SEGMENTS, width: BAKED_WIDTH });
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.deleteFramebuffer(target);
    base.dispose();
    fibers.dispose();
  }

  bake();
  gl.bufferData(gl.ARRAY_BUFFER, growFibers(GUARDS, "guard"), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  function drawGuards(program: Program, pixels: number, compact: number) {
    if (pixels <= MIN_DETAIL) {
      return;
    }
    const projected = clamp(pixels / FULL_DETAIL);
    // At icon scale silhouette length matters more than surface area.
    const density = projected ** lerp(DENSITY_POWER, 1, compact);
    const count = GUARDS * density * ease(pixels, MIN_DETAIL, 2 * MIN_DETAIL);
    // A smooth maximum prevents the strand width from dipping as the nap gives way to long fur.
    const minimum = (NAP_WIDTH * VIEW_EXTENT) / (GUARD_WIDTH * pixels);
    const width = (LIVE_WIDTH ** WIDTH_POWER + minimum ** WIDTH_POWER) ** (1 / WIDTH_POWER);
    drawStrands(program, { count, segments: LIVE_SEGMENTS, width });
  }

  return { texture, drawGuards };
}

export { createCoat };
