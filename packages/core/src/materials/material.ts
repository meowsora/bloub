import type { SurfaceErrorPhase, SurfaceFactory } from "../webgl/surface.js";

/** Keep the WebGL factory out of the public material API. */
const SURFACE = Symbol("material");

interface MaterialValue<Name extends string = string> {
  readonly name: Name;
  readonly options: object;
  readonly contact: boolean | "drag";
  readonly [SURFACE]: SurfaceFactory;
}

interface MaterialError {
  readonly phase: SurfaceErrorPhase;
  readonly material: MaterialValue;
  readonly cause: unknown;
}

function createMaterial<Name extends string>(
  name: Name,
  create: SurfaceFactory,
  contact: MaterialValue["contact"] = false,
): MaterialValue<Name> {
  return { name, contact, options: {}, [SURFACE]: create };
}

export { SURFACE, createMaterial };
export type { MaterialValue, MaterialError };
