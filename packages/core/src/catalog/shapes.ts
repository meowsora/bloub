import { STANDARD_TRAVEL } from "../constants.js";
import { measureRadii, sampleProfile } from "../geometry/radial-profile.js";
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

function presetShape(
  id: ShapeId,
  color: ColorId,
  faceY = 0,
  travel: readonly [number, number] = STANDARD_TRAVEL,
): Shape {
  let profile: ReturnType<typeof sampleProfile> | undefined;

  function sampledProfile() {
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
      return sampledProfile().radii;
    },
    get safeRadii() {
      return sampledProfile().safeRadii;
    },
  };
}

/** Built-in shapes. Each outline is sampled on first use. */
const SHAPES: readonly Shape[] = [
  presetShape("circle", DEFAULT_COLOR),
  presetShape("triangle", "orange", 0.09, [0.51, 0.51]),
  presetShape("diamond", "green", 0, [0.64, 0.57]),
  presetShape("squircle", "purple"),
  presetShape("capsule", "pink", 0, [0.74, 0.52]),
  presetShape("hexagon", "turquoise"),
  presetShape("pebble", "brown"),
  presetShape("cloud", "blue", 0, [0.67, 0.61]),
  presetShape("droplet", "turquoise", 0.06, [0.57, 0.53]),
  presetShape("ghost", "purple", -0.05, [0.67, 0.64]),
  presetShape("spark", "red", 0, [0.45, 0.41]),
  presetShape("pentagon", "pink", 0.04, [0.69, 0.63]),
  presetShape("octopus", "orange", -0.06, [0.61, 0.62]),
  presetShape("flower", "amber", 0.01, [0.4, 0.35]),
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
    | { radii: readonly number[]; radius?: never }
    | { radius(angle: number): number; radii?: never }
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
  zoom = 1,
  shiftY = 0,
  ...geometry
}: ShapeOptions): CustomShape {
  const shape = {
    ...fitShape({
      ...geometry,
      radii: radius ? SAMPLE_ANGLES.map((angle) => radius(angle)) : radii,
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
