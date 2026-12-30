import { STANDARD_TRAVEL } from "../constants.js";
import { pathProfile } from "../geometry/profiles.js";
import { fitShape } from "../geometry/shape.js";
import type { FittedShape, ShapeGeometry } from "../geometry/shape.js";
import { SAMPLE_ANGLES } from "../geometry/silhouette.js";
import { DEFAULT_COLOR } from "./colors.js";
import type { ColorId, ColorValue } from "./colors.js";
import { contours } from "./contours.js";
import { createLookup } from "./lookup.js";

type ShapeId = keyof typeof contours;

interface ResolvedShape extends FittedShape {
  readonly color: ColorValue;
}

interface Shape extends ResolvedShape {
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
  let profile: ReturnType<typeof pathProfile> | undefined;

  function geometry() {
    profile ??= pathProfile(contours[id], id === "circle");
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
      return geometry().radii;
    },
    get safeRadii() {
      return geometry().safeRadii;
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
const fitted = new WeakMap<ShapeGeometry, ResolvedShape>(SHAPES.map((shape) => [shape, shape]));

type ShapeValue = ShapeId | ShapeGeometry;

type ShapeOptions = Partial<Omit<ShapeGeometry, "radii">> & {
  readonly name?: string;
  readonly color?: ColorValue;
} & (
    | { radii: readonly number[]; radius?: never }
    | { radius(angle: number): number; radii?: never }
  );

interface CustomShape extends ResolvedShape {
  readonly name: string;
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
  fitted.set(shape, shape);
  return shape;
}

/** Only raw geometry needs fitting. The headless engine never reads its color. */
function resolveShape(value: ShapeValue): ResolvedShape {
  if (typeof value === "string") {
    return findShape(value);
  }
  let shape = fitted.get(value);
  if (!shape) {
    const source: ShapeGeometry & Pick<ShapeOptions, "color"> = value;
    shape = {
      ...fitShape(source),
      get color() {
        return source.color ?? DEFAULT_COLOR;
      },
    };
    fitted.set(value, shape);
  }
  return shape;
}

export { SHAPES, DEFAULT_SHAPE, defineShape, resolveShape };
export type { ShapeId, Shape, ShapeValue, ShapeOptions, CustomShape };
