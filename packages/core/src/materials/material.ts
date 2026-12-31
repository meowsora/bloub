import type { AvatarColors } from "../frame.js";
import type { SurfaceErrorPhase, SurfaceFactory } from "../webgl/surface.js";

/** Keep the WebGL factory out of the public material API. */
const SURFACE = Symbol("material");
/** Keep the preset palette rule out of the public material API. */
const ADAPT_PRESET = Symbol("preset");

interface MaterialValue<Name extends string = string> {
  readonly name: Name;
  readonly options: object;
  readonly contact: boolean | "drag";
  readonly [SURFACE]: SurfaceFactory;
  /** Tune a preset for this finish. Custom colors reach the surface unchanged. */
  readonly [ADAPT_PRESET]: (colors: AvatarColors) => AvatarColors;
}

interface MaterialTraits {
  readonly contact?: MaterialValue["contact"] | undefined;
  readonly adaptPreset?: MaterialValue[typeof ADAPT_PRESET];
}

interface MaterialError {
  readonly phase: SurfaceErrorPhase;
  readonly material: MaterialValue;
  readonly cause: unknown;
}

function createMaterial<Name extends string>(
  name: Name,
  create: SurfaceFactory,
  { contact = false, adaptPreset = (colors) => colors }: MaterialTraits = {},
): MaterialValue<Name> {
  return { name, contact, options: {}, [SURFACE]: create, [ADAPT_PRESET]: adaptPreset };
}

export { ADAPT_PRESET, SURFACE, createMaterial };
export type { MaterialValue, MaterialError };
