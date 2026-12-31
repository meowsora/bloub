/** Clockwise degrees, radial fractions, radii and pulse phases in radians. Their count supplies STAR_COUNT in body.frag.ts. */
const STARS = [
  [219, 0.713, 0.093, 0],
  [235, 0.759, 0.041, 1],
  [111, 0.7, 0.072, 2],
] as const;

/** Bend radius of the curled corner in body radii. Supplies CURL_RADIUS in body.frag.ts. */
const CURL_RADIUS = 0.055;

export { CURL_RADIUS, STARS };
