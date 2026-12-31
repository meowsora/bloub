import { RADIAL_SAMPLES, VIEW_EXTENT } from "../../constants.js";
import type { Frame } from "../../frame.js";
import { clamp, sizeWeight } from "../../math.js";
import type { Program } from "../../webgl/program.js";
import { quadVertex } from "../../webgl/shaders/quad.vert.js";
import type { Surface, SurfaceContext, SurfaceInput } from "../../webgl/surface.js";
import { createMaterial } from "../material.js";
import { createBrushes } from "./brush.js";
import { createCoat } from "./coat.js";
import { CONTACT_WIDTH, FIELD_RESOLUTION } from "./constants.js";
import { coatFragment } from "./shaders/coat.frag.js";
import { eyeFragment } from "./shaders/eyes.frag.js";
import { createStrandFragment } from "./shaders/fiber.frag.js";
import { fullscreenVertex } from "./shaders/fullscreen.vert.js";
import { liveVertex } from "./shaders/live.vert.js";
import { createSurfaceProfile } from "./surface-profile.js";
import { createTexture } from "./texture.js";

/** Fur that responds to pointer movement and touch drags. */
const plush = createMaterial("plush", createPlush, { contact: "drag" });

/** Keep room for the fringe inside the original avatar framing, in radii. */
const BODY_SCALE = 0.905;
/** Floor clearance in scaled body radii and peak shadow opacity. */
const FLOOR_CLEARANCE = 0.165;
const SHADOW_OPACITY = 0.43;
/** Ignore projection roundoff on flat eyelids, in reference radii. */
const MIN_LID_RISE = 1e-6;
/** Fraction of a guard hair's half-width where its edge starts to fade. */
const LIVE_FADE = 0.32;

/** Reference sizes for short and long fur, in projected CSS pixels. */
const SHORT_SIZE = 220;
const LONG_SIZE = 560;
/** Fraction of the reference look at either anchor, dimensionless. */
const REFERENCE_WEIGHT = 0.9;
/** Midpoint in CSS pixels and dimensionless slope of the log-logistic blend. */
const MID_SIZE = Math.sqrt(SHORT_SIZE * LONG_SIZE);
const SLOPE =
  (2 * Math.log(REFERENCE_WEIGHT / (1 - REFERENCE_WEIGHT))) / Math.log(LONG_SIZE / SHORT_SIZE);

/** Invert the fitted projection so each felt pattern moves with its own eye. */
function placeFelt(program: Program, eye: Frame["eyes"][number], index: number) {
  const { x, y, width, height, matrix, points } = eye;
  const [a, b, c, d] = matrix;
  const det = a * d - b * c;
  const inv = Math.abs(det) > Number.EPSILON ? 1 / det : 0;
  program.set("uFeltBasis", d * inv, -b * inv, -c * inv, a * inv);
  program.set("uFeltPose", x, y, width, height);
  program.setInt("uEyeIndex", index);

  // The first and opposite anchors in eye.ts straddle the crown of a curved lid.
  // Recover its fitted rise so the texture bends with the actual outline.
  const top = points[0]!;
  const bottom = points[Math.floor(points.length / 2)]!;
  const rise = ((top.x + bottom.x - 2 * x) * b - (top.y + bottom.y - 2 * y) * a) * inv;
  const half = (width - height) / 2;
  const curved = half > 0 && Math.abs(rise) > MIN_LID_RISE;
  const angle = curved ? 2 * Math.atan(rise / half) : 0;
  const curvature = curved ? (2 * rise) / (half * half + rise * rise) : 0;
  program.set("uFeltArc", rise / 2, half, curvature, angle);
}

/** Cloud Plush uses one set of programs per device, with independent interaction per player. */
function createPlush(context: SurfaceContext): Surface {
  const { gl, primitives, program } = context;
  const felt = program(quadVertex, eyeFragment);
  const shade = program(fullscreenVertex, coatFragment);
  const live = program(liveVertex, createStrandFragment(LIVE_FADE));
  const profileTexture = createTexture(context, {
    width: RADIAL_SAMPLES,
    height: 1,
    format: gl.RGBA32F,
  });
  const fieldTexture = createTexture(context, {
    width: FIELD_RESOLUTION,
    height: FIELD_RESOLUTION,
    format: gl.RGBA8,
  });
  const coat = createCoat(context);
  const uploadProfile = createSurfaceProfile(gl);
  const sampleBrush = createBrushes();

  for (const surface of [shade, live]) {
    surface.use();
    surface.setInt("uProfile", 1);
    surface.setInt("uField", 2);
  }

  function bind(unit: number, texture: WebGLTexture) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  function drawEyes({ frame, colors, pixel }: SurfaceInput, compact: number) {
    const { transform, eyes } = frame;
    const pad = Math.max(
      CONTACT_WIDTH[1],
      (2 * pixel) / Math.min(transform.scaleX, transform.scaleY),
    );
    primitives.place(felt, transform, pixel);
    felt.set("uCompact", compact);
    felt.set("uTint", ...colors.eyes);
    for (const [index, eye] of eyes.entries()) {
      primitives.uploadPath(felt, eye.points, pad);
      placeFelt(felt, eye, index);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  return {
    draw(input) {
      const { frame, colors, pixel, time } = input;
      const { transform } = frame;
      const scale = Math.sqrt(transform.scaleX * transform.scaleY);
      const pixels = (VIEW_EXTENT * scale) / pixel;
      const sx = transform.scaleX * BODY_SCALE;
      const sy = transform.scaleY * BODY_SCALE;
      const brush = sampleBrush(input, transform);
      const compact = sizeWeight(input.size * scale, { midpoint: MID_SIZE, slope: SLOPE });

      function setPose(surface: Program) {
        surface.use();
        surface.setInt("uContact", brush.field ? 1 : 0);
        surface.set(
          "uScreen",
          (gl.drawingBufferWidth * pixel) / 2,
          (-gl.drawingBufferHeight * pixel) / 2,
        );
        surface.set("uScene", transform.x, transform.y, sx, sy);
        surface.set("uTurn", Math.cos(transform.roll), Math.sin(transform.roll));
        surface.set("uTime", time);
        surface.set("uDrift", ...brush.drift);
        surface.set("uPixel", pixel / Math.min(sx, sy));
        surface.set("uCompact", compact);
        surface.set("uColor", ...colors.body);
      }

      bind(0, coat.texture);
      bind(1, profileTexture);
      const floor = uploadProfile(frame.body.radii, transform);
      bind(2, fieldTexture);
      if (brush.field) {
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          FIELD_RESOLUTION,
          FIELD_RESOLUTION,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          brush.field,
        );
      }

      setPose(shade);
      shade.set(
        "uShadow",
        transform.x,
        transform.y + floor * BODY_SCALE + FLOOR_CLEARANCE * sy,
        sx,
        SHADOW_OPACITY * (1 - compact) * clamp(sy),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      setPose(live);
      coat.drawGuards(live, pixels, compact);
      gl.activeTexture(gl.TEXTURE0);
      primitives.bind();
      drawEyes(input, compact);
    },
  };
}

export { plush };
