import { VIEW_EXTENT } from "../../constants.js";
import type { AvatarColors, Rgb } from "../../frame.js";
import { ease, lerp } from "../../math.js";
import { quadVertex } from "../../webgl/shaders/quad.vert.js";
import type { Surface, SurfaceContext } from "../../webgl/surface.js";
import { createMaterial } from "../material.js";
import { placeOutline } from "../outline.js";
import { bodyFragment } from "./body.frag.js";
import { BLOOM_RADIUS } from "./constants.js";
import { eyeFragment } from "./eyes.frag.js";

/** Illuminated dots on a tinted panel. */
const matrix = createMaterial("matrix", createMatrix, { adaptPreset });

/** Fraction of the body scale remaining inside the display casing. */
const BODY_SCALE = 0.972;
/** Maximum columns per reference diameter and minimum pitch in CSS pixels. */
const COLUMNS = 56;
const MIN_PITCH = 2.3;
/** Fade from a continuous eye to resolved emitters across this range of cells per radius. */
const ICON_GRID = 6;
const FULL_GRID = 16;
/** Minimum and full resolution in device pixels per cell. */
const MIN_PIXELS = 1.4;
const FULL_PIXELS = 3.1;
/** Cool white and ice blue diodes for black and white ink, in display RGB. */
const COOL_WHITE: Rgb = [0.69, 0.84, 1];
const ICE: Rgb = [0.32, 0.73, 1];
/** Distance from either end of the gray ramp to the silver finish, in display RGB. */
const INK_FADE = 0.34;
/** Silver diode intensity range, in display RGB. */
const SILVER_LOW = 0.66;
const SILVER_HIGH = 0.92;
/** RGB channel spreads where the cool finish ends and the dye takes over fully. */
const INK_CHROMA = 0.045;
const FULL_CHROMA = 0.08;
/** Channel spread in display RGB above which the bright core needs no tint compensation. */
const PASTEL_CHROMA = 0.16;
/** Minimum fraction of peak LED output for the hue of a preset. */
const DYE_FLOOR = 0.68;
/** Minimum peak channel of a lit diode, in display RGB. Presets are already brighter. */
const LIGHT_FLOOR = 0.78;
/** Maximum luma of the glass tint in display RGB. Keeps lights readable over pale bodies. */
const GLASS_LUMA = 0.55;
/** Offset in display RGB that turns black into a neutral light instead of an unlit diode. */
const BLACK_LEVEL = 0.04;
/** Fractions of the light color that tint the panel of a preset, for black and for a full channel. */
const PANEL_FLOOR = 2 / 15;
const PANEL_PEAK = 1 / 3;

/** Keep dark hues luminous without erasing their intensity differences. */
function toEmission(color: Rgb): Rgb {
  const peak = Math.max(...color);
  const low = Math.min(...color);
  const value = (peak + low) / 2;
  const spread = peak - low;
  const ink = 1 - ease(spread, 0, INK_CHROMA);
  const black = ink * (1 - ease(value, 0, INK_FADE));
  const white = ink * ease(value, 1 - INK_FADE, 1);
  const silver = (1 - black - white) * lerp(SILVER_LOW, SILVER_HIGH, value);
  const chroma = ease(spread, 0, FULL_CHROMA);
  const gain = peak === 0 ? 0 : lerp(DYE_FLOOR, 1, peak) / peak;
  const pastel = low * (1 - ease(spread, 0, PASTEL_CHROMA));

  function blendChannel(i: 0 | 1 | 2) {
    const neutral = COOL_WHITE[i] * black + ICE[i] * white + silver;
    const dye = color[i] * gain - (peak - color[i]) * pastel;
    return lerp(neutral, dye, chroma);
  }

  return [blendChannel(0), blendChannel(1), blendChannel(2)];
}

/** Light a preset in its own hue over a dark panel. */
function adaptPreset({ body }: AvatarColors): AvatarColors {
  const eyes = toEmission(body);
  const tint = lerp(PANEL_FLOOR, PANEL_PEAK, Math.max(...body));
  return { body: [eyes[0] * tint, eyes[1] * tint, eyes[2] * tint], eyes };
}

/** Raise a color that is too dark for a lit diode. Keep its hue. */
function toLight(color: Rgb): Rgb {
  const peak = Math.max(...color);
  if (peak >= LIGHT_FLOOR) {
    return color;
  }
  const lift = (v: number) => (LIGHT_FLOOR * (v + BLACK_LEVEL)) / (peak + BLACK_LEVEL);
  return [lift(color[0]), lift(color[1]), lift(color[2])];
}

/** Darken a pale body to smoked glass. Keep its hue. */
function toGlass(color: Rgb): Rgb {
  const luma = 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];
  const gain = GLASS_LUMA / Math.max(luma, GLASS_LUMA);
  return [color[0] * gain, color[1] * gain, color[2] * gain];
}

/** Keep the lattice fixed in body space while the avatar squashes, turns or blinks. */
function resolveGridPitch(size: number) {
  return Math.hypot(2 / COLUMNS, (MIN_PITCH * VIEW_EXTENT) / (size * BODY_SCALE));
}

function createMatrix({ gl, primitives, program }: SurfaceContext): Surface {
  const body = program(quadVertex, bodyFragment);
  const eyes = program(quadVertex, eyeFragment);

  return {
    draw({ frame, colors, pixel, size }) {
      const { pose, localPixel } = placeOutline(primitives, body, {
        frame,
        color: colors.body,
        pixel,
        scale: BODY_SCALE,
      });
      const pitch = resolveGridPitch(size);
      const sampling = ease(pitch / localPixel, MIN_PIXELS, FULL_PIXELS);
      const detail = ease(1 / pitch, ICON_GRID, FULL_GRID) * sampling;
      body.set("uGrid", pitch, localPixel / pitch, sampling);
      body.set("uGlass", ...toGlass(colors.body));
      body.set("uRoll", pose.roll);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      primitives.place(eyes, pose, pixel);
      eyes.set("uGrid", pitch, localPixel / pitch, detail);
      eyes.set("uTint", ...toLight(colors.eyes));
      for (const eye of frame.eyes) {
        primitives.uploadPath(eyes, eye.points, BLOOM_RADIUS + localPixel);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
  };
}

export { matrix };
