/** Attribute widths in floats for aRoot, aGuide and aTraits in shaders/fiber.glsl.ts. */
const ATTRIBUTES = [2, 4, 4] as const;
/** Float components per strand in the interleaved buffer. */
const STRIDE = ATTRIBUTES.reduce<number>((sum, width) => sum + width, 0);
/** Side length of the RGBA8 interaction field in texels. */
const FIELD_RESOLUTION = 52;

/** Half extent of the coat in disk radii. Supplies COAT_EXTENT in shaders/common.glsl.ts. */
const COAT_EXTENT = 1.34;

/** Half width in reference radii, supplying FIELD_EXTENT in shaders/common.glsl.ts. */
const FIELD_EXTENT = 1.6;
/** Lateral displacement in radii. Supplies COMB_RANGE in shaders/common.glsl.ts. */
const COMB_RANGE = 0.23;
/** Normal displacement in radii. Supplies DENT_RANGE in shaders/common.glsl.ts. */
const DENT_RANGE = 1.36;

/** Contact shadow widths around the eyes in body radii, facing the light and away from it. Supply CONTACT_WIDTH in shaders/eyes.frag.ts. */
const CONTACT_WIDTH = [0.025, 0.072] as const;

/** RGBA8 maximum, neutral displacement and signed span in bytes. Supply BYTE_MAX, FIELD_ZERO and FIELD_SPAN in shaders/common.glsl.ts. */
const BYTE_MAX = 255;
const FIELD_ZERO = 128;
const FIELD_SPAN = BYTE_MAX - FIELD_ZERO;

export {
  CONTACT_WIDTH,
  BYTE_MAX,
  FIELD_ZERO,
  FIELD_SPAN,
  COMB_RANGE,
  DENT_RANGE,
  FIELD_EXTENT,
  ATTRIBUTES,
  COAT_EXTENT,
  FIELD_RESOLUTION,
  STRIDE,
};
