import { EDGE_MARGIN_PIXELS, PATH_POINTS, RADIAL_SAMPLES, TAU } from "../../constants.js";
import type { Frame, Rgb } from "../../frame.js";
import { SAMPLE_DIRECTIONS } from "../../geometry/silhouette.js";
import type { Point } from "../../geometry/silhouette.js";
import { radians } from "../../math.js";
import { quadVertex } from "../../webgl/shaders/quad.vert.js";
import type { Surface, SurfaceContext } from "../../webgl/surface.js";
import { createMaterial } from "../material.js";
import { placeOutline } from "../outline.js";
import { bodyFragment } from "./body.frag.js";
import { CURL_RADIUS, STARS } from "./constants.js";

/** Die-cut sticker with a curled corner. */
const sticker = createMaterial("sticker", createSticker, {
  adaptPreset: ({ body }) => ({ body, eyes: INK }),
});

/** Fraction of the original shape inside the white border. */
const BODY_SCALE = 0.923;
/** Outline, stars, halftone and the eyes of presets, in display RGB. */
const INK: Rgb = [0.102, 0.073, 0.195];
/** Width of the white stock, depth of the lifted corner and eye clearance in body radii. */
const PAPER = 0.103;
const DEPTH = 0.235;
const CLEARANCE = 0.09;
/** Paper taken up by the bend, compared with a flat fold, in body radii. */
const BEND_LENGTH = (Math.PI - 2) * CURL_RADIUS;
/** Crease normal in clockwise degrees, clear of the valleys between adjacent lobes. */
const ANGLE = radians(35);
const NX = Math.cos(ANGLE);
const NY = Math.sin(ANGLE);
/** Flex in body radii and oscillation speed in radians per second. */
const FLEX = 0.012;
const FREQUENCY = 1.6;
/** Lift only the available corner. Keep the entire returned flap clear of both eye paths. */
function resolveFoldPlane(frame: Frame, time: number) {
  const { radii } = frame.body;
  const along = ({ x, y }: Point) => x * NX + y * NY;
  const reach = Math.max(...SAMPLE_DIRECTIONS.map((ray, i) => radii[i]! * along(ray)));
  const face = Math.max(0, ...frame.eyes.flatMap((eye) => eye.points.map(along)));
  const edge = reach + PAPER;
  const depth = DEPTH + FLEX * Math.sin(time * FREQUENCY + frame.transform.roll);
  const crease = Math.max(edge - depth, (edge + face + CLEARANCE - BEND_LENGTH) / 2);
  return [NX, NY, crease, PAPER] as const;
}

function createSticker({ gl, primitives, program }: SurfaceContext): Surface {
  const body = program(quadVertex, bodyFragment);
  const stars = new Float32Array(STARS.length * 4);
  // Pair the left and right points in each vec4 to fit beside the radial profile.
  const paths = new Float32Array(PATH_POINTS * 4);

  function placeStars(radii: readonly number[]) {
    for (const [i, [degrees, fraction, radius, phase]] of STARS.entries()) {
      const angle = radians(degrees);
      const r = fraction * radii[Math.round((angle / TAU) * RADIAL_SAMPLES)]!;
      stars.set([Math.cos(angle) * r, Math.sin(angle) * r, radius, phase], i * 4);
    }
    body.setArray("uStars", stars, 4);
  }

  function placeEyes(eyes: Frame["eyes"]) {
    for (const [side, { x, y, points }] of eyes.entries()) {
      let extent = 0;
      for (const [i, point] of points.entries()) {
        paths[4 * i + 2 * side] = point.x;
        paths[4 * i + 2 * side + 1] = point.y;
        extent = Math.max(extent, Math.hypot(point.x - x, point.y - y));
      }
      body.set(`uEyes[${side}]`, x, y, extent);
    }
    body.setInt("uEyeCount", eyes.length);
    body.setArray("uPaths", paths, 4);
  }

  return {
    draw({ frame, colors, pixel, time }) {
      const { pose, localPixel } = placeOutline(primitives, body, {
        frame,
        color: colors.body,
        pixel,
        scale: BODY_SCALE,
      });
      body.set("uInk", ...INK);
      body.set("uFold", ...resolveFoldPlane(frame, time));
      body.set("uLight", time, pose.roll);
      placeStars(frame.body.radii);
      placeEyes(frame.eyes);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      primitives.drawEyes(frame.eyes, {
        transform: pose,
        pixel,
        color: colors.eyes,
        margin: EDGE_MARGIN_PIXELS * localPixel,
      });
    },
  };
}

export { sticker };
