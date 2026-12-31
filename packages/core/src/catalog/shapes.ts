import { STANDARD_TRAVEL } from "../constants.js";
import { measureRadii, sampleProfile } from "../geometry/radial-profile.js";
import type { ViewBox } from "../geometry/radial-profile.js";
import { fitShape } from "../geometry/shape.js";
import type { FittedShape, ShapeGeometry } from "../geometry/shape.js";
import { SAMPLE_ANGLES } from "../geometry/silhouette.js";
import { DEFAULT_COLOR } from "./colors.js";
import type { ColorId, ColorValue } from "./colors.js";
import { CONTOURS } from "./contours.js";
import { createLookup } from "./lookup.js";

type ShapeId = "circle" | keyof typeof CONTOURS;

interface Shape extends FittedShape {
  readonly id: ShapeId;
  readonly color: ColorId;
}

/** Body shape when none is selected. */
const DEFAULT_SHAPE = "circle" satisfies ShapeId;

function createPresetShape(
  id: ShapeId,
  color: ColorId,
  { faceY = 0, travel = STANDARD_TRAVEL }: Pick<ShapeGeometry, "faceY" | "travel"> = {},
): Shape {
  let profile: ReturnType<typeof sampleProfile> | undefined;

  function resolveProfile() {
    profile ??= sampleProfile(id === "circle" ? [1] : measureRadii(CONTOURS[id]));
    return profile;
  }

  return {
    id,
    color,
    faceY,
    travel,
    zoom: 1,
    shiftY: 0,
    get radii() {
      return resolveProfile().radii;
    },
    get safeRadii() {
      return resolveProfile().safeRadii;
    },
  };
}

/** Built-in shapes. Each outline is sampled on first use. */
const SHAPES: readonly Shape[] = [
  createPresetShape("circle", DEFAULT_COLOR),
  createPresetShape("triangle", "orange", { faceY: 0.09, travel: [0.51, 0.51] }),
  createPresetShape("diamond", "green", { travel: [0.64, 0.57] }),
  createPresetShape("squircle", "purple"),
  createPresetShape("capsule", "pink", { travel: [0.74, 0.52] }),
  createPresetShape("hexagon", "turquoise"),
  createPresetShape("pebble", "brown"),
  createPresetShape("cloud", "blue", { travel: [0.67, 0.61] }),
  createPresetShape("droplet", "turquoise", { faceY: 0.06, travel: [0.57, 0.53] }),
  createPresetShape("ghost", "purple", { faceY: -0.05, travel: [0.67, 0.64] }),
  createPresetShape("spark", "red", { travel: [0.45, 0.41] }),
  createPresetShape("pentagon", "pink", { faceY: 0.04, travel: [0.69, 0.63] }),
  createPresetShape("octopus", "orange", { faceY: -0.06, travel: [0.61, 0.62] }),
  createPresetShape("flower", "amber", { faceY: 0.01, travel: [0.4, 0.35] }),
];

/** Resolve built-in IDs without sampling unused contours. */
const findShape = createLookup(SHAPES);
/** Presets and custom definitions are already sampled on the rendering grid. */
const fittedShapes = new WeakMap<ShapeGeometry, FittedShape>(SHAPES.map((shape) => [shape, shape]));

type ShapeValue = ShapeId | ShapeGeometry;

type ShapeOptions = Partial<Omit<ShapeGeometry, "radii">> & {
  readonly name?: string;
  readonly color?: ColorValue;
} & (
    | { radii: readonly number[]; radius?: never; path?: never; viewBox?: never }
    | { radius(angle: number): number; radii?: never; path?: never; viewBox?: never }
    | {
        /** One closed contour using absolute M, L, H, V, C and Z commands. */
        path: string;
        /** Box to center and fit to the reference circle. Defaults to [-100, -100, 200, 200]. */
        viewBox?: ViewBox;
        radii?: never;
        radius?: never;
      }
  );

interface CustomShape extends FittedShape {
  readonly name: string;
  readonly color: ColorValue;
}

function defineShape({
  name = "custom",
  color = DEFAULT_COLOR,
  radius,
  radii,
  path,
  viewBox,
  zoom = 1,
  shiftY = 0,
  ...geometry
}: ShapeOptions): CustomShape {
  const shape = {
    ...fitShape({
      ...geometry,
      radii: radius
        ? SAMPLE_ANGLES.map((angle) => radius(angle))
        : (radii ?? measureRadii(path, viewBox)),
      zoom,
      shiftY,
    }),
    color,
    name,
  };
  fittedShapes.set(shape, shape);
  return shape;
}

/** Only raw geometry needs fitting. */
function resolveShape(value: ShapeValue): FittedShape {
  if (typeof value === "string") {
    return findShape(value);
  }
  let shape = fittedShapes.get(value);
  if (!shape) {
    shape = fitShape(value);
    fittedShapes.set(value, shape);
  }
  return shape;
}

/** Presets, custom shapes and their copies carry a color. Raw geometry uses the default. */
function resolveShapeColor(value: ShapeValue): ColorValue {
  const source: ShapeGeometry & Pick<ShapeOptions, "color"> =
    typeof value === "string" ? findShape(value) : value;
  return source.color ?? DEFAULT_COLOR;
}

export { SHAPES, DEFAULT_SHAPE, defineShape, resolveShape, resolveShapeColor };
export type { ShapeId, Shape, ShapeValue, ShapeOptions, CustomShape };
