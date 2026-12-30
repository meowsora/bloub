import { STANDARD_TRAVEL } from "../constants.js";
import { lerp } from "../math.js";
import { checkNumber } from "../validation.js";
import { sampleProfile } from "./radial-profile.js";
import { blendRadii } from "./silhouette.js";

/** All distances are in units of the reference circle's radius. */
interface ShapeGeometry {
  /** Equal angular intervals, clockwise from the positive x-axis. */
  readonly radii: readonly number[];
  readonly zoom: number;
  readonly shiftY: number;
  /** Height of the eye baseline relative to the optical center. */
  readonly faceY?: number;
  /** Maximum horizontal and vertical eye travel. */
  readonly travel?: readonly [number, number];
  /** Eye clearance limits at the same angles as the body. */
  readonly safeRadii?: readonly number[];
}

type FittedShape = Required<ShapeGeometry>;

function fitShape(shape: ShapeGeometry): FittedShape {
  const { radii, safeRadii, zoom, shiftY, faceY = 0, travel = STANDARD_TRAVEL } = shape;
  return {
    ...sampleProfile(radii, safeRadii),
    zoom: checkNumber(zoom, "zoom", Number.MIN_VALUE),
    shiftY: checkNumber(shiftY, "shiftY"),
    faceY: checkNumber(faceY, "faceY"),
    travel: [checkNumber(travel[0], "travel"), checkNumber(travel[1], "travel")],
  };
}

function blendShapes(from: FittedShape, to: FittedShape, t: number): FittedShape {
  return {
    radii: blendRadii(from.radii, to.radii, t),
    safeRadii: blendRadii(from.safeRadii, to.safeRadii, t),
    faceY: lerp(from.faceY, to.faceY, t),
    travel: [lerp(from.travel[0], to.travel[0], t), lerp(from.travel[1], to.travel[1], t)],
    zoom: lerp(from.zoom, to.zoom, t),
    shiftY: lerp(from.shiftY, to.shiftY, t),
  };
}

export { fitShape, blendShapes };
export type { ShapeGeometry, FittedShape };
