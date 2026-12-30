/** Side length of the original square SVG viewBox in design units. */
const DESIGN_SIZE = 305;
/** Radius of the reference circle in design units. */
const DESIGN_RADIUS = 100;
/** Length of the shorter canvas side in reference radii. */
const VIEW_EXTENT = DESIGN_SIZE / DESIGN_RADIUS;

/** Default horizontal and vertical eye travel in reference radii. */
const STANDARD_TRAVEL = [0.74, 0.68] as const;

/** Maximum eye spacing before projection, in reference radii. */
const MAX_EYE_GAP = 2;

/** Time in seconds for a shape, expression or resting gaze change. */
const APPEARANCE_DURATION = 0.3;

/** Radians per turn. Supplies TAU in webgl/shaders/radial.glsl.ts and materials/plush/shaders/common.glsl.ts. */
const TAU = Math.PI * 2;

/**
 * Radii per outline. Supplies RADIAL_SAMPLES in webgl/shaders/radial.glsl.ts.
 * Index wrapping requires a power of two. Each vec4 holds four radii.
 */
const RADIAL_SAMPLES = 512;

/** Eye vertices per path. Supplies PATH_POINTS in webgl/shaders/path.frag.ts and materials/sticker/body.frag.ts. */
const PATH_POINTS = 80;

/** Half width of an antialiased edge in device pixels. Supplies ANTIALIAS_HALF_WIDTH in webgl/shaders/body.frag.ts, webgl/shaders/path.frag.ts and materials/outline.glsl.ts. */
const ANTIALIAS_HALF_WIDTH = 0.69;
/** Padding in device pixels around antialiased shapes. */
const EDGE_MARGIN_PIXELS = 1.5;

export {
  APPEARANCE_DURATION,
  STANDARD_TRAVEL,
  TAU,
  ANTIALIAS_HALF_WIDTH,
  EDGE_MARGIN_PIXELS,
  DESIGN_RADIUS,
  VIEW_EXTENT,
  RADIAL_SAMPLES,
  PATH_POINTS,
  MAX_EYE_GAP,
};
