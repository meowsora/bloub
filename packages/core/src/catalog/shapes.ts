import { STANDARD_TRAVEL } from "../constants.js";
import { pathProfile } from "../geometry/profiles.js";
import type { ViewBox } from "../geometry/profiles.js";
import { fitShape } from "../geometry/shape.js";
import type { FittedShape, ShapeGeometry } from "../geometry/shape.js";
import { SAMPLE_ANGLES } from "../geometry/silhouette.js";
import { checkDefinition } from "../validation.js";
import { DEFAULT_COLOR, resolveColor } from "./colors.js";
import type { ColorId, ColorValue } from "./colors.js";
import { contours } from "./contours.js";
import { createLookup } from "./lookup.js";

type ShapeId = keyof typeof contours;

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
  let profile: ReturnType<typeof pathProfile> | undefined;

  function geometry() {
    if (!profile) {
      // Frames and catalog consumers share these samples across all avatars.
      profile = pathProfile(contours[id], id === "circle");
      Object.freeze(profile.radii);
      Object.freeze(profile.safeRadii);
    }
    return profile;
  }

  return Object.freeze({
    id,
    color,
    faceY,
    travel: Object.freeze(travel),
    zoom: 1,
    shiftY: 0,
    get radii() {
      return geometry().radii;
    },
    get safeRadii() {
      return geometry().safeRadii;
    },
  });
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

type ShapeValue = ShapeId | ShapeGeometry;

type ShapeOptions = Partial<Omit<ShapeGeometry, "radii">> & {
  readonly name?: string;
  readonly color?: ColorValue;
} & (
    | { radii: readonly number[]; radius?: never; path?: never; viewBox?: never }
    | { radius(angle: number): number; radii?: never; path?: never; viewBox?: never }
    | {
        /** One closed contour using absolute M, L, C and Z commands. */
        path: string;
        /** Center the source box and fit its longer side to twice the reference radius. */
        viewBox?: ViewBox;
        radius?: never;
        radii?: never;
      }
  );

interface CustomShape extends FittedShape {
  readonly color: ColorValue;
  readonly name: string;
}

function defineShape(options: ShapeOptions): CustomShape {
  checkDefinition(
    options,
    [
      "name",
      "radius",
      "radii",
      "path",
      "viewBox",
      "color",
      "zoom",
      "shiftY",
      "faceY",
      "travel",
      "safeRadii",
    ],
    "shape",
  );
  const {
    radius,
    radii,
    path,
    viewBox,
    zoom = 1,
    shiftY = 0,
    faceY = 0,
    travel = STANDARD_TRAVEL,
    safeRadii,
    color = DEFAULT_COLOR,
  } = options;
  if (
    [radius, radii, path].filter((value) => value !== undefined).length !== 1 ||
    (path !== undefined && typeof path !== "string") ||
    (radius !== undefined && typeof radius !== "function") ||
    (radii !== undefined && !Array.isArray(radii))
  ) {
    throw new TypeError("Provide exactly one of radius(angle), radii or path");
  }
  if (viewBox !== undefined && path === undefined) {
    throw new TypeError("viewBox requires a shape path");
  }
  if (!resolveColor(color, "light")) {
    throw new TypeError("Invalid shape color");
  }
  const profile =
    path !== undefined
      ? pathProfile(path, false, viewBox)
      : { radii: radius ? SAMPLE_ANGLES.map((angle) => radius(angle)) : radii! };
  const geometry = fitShape({
    ...profile,
    zoom,
    shiftY,
    faceY,
    travel,
    ...(safeRadii === undefined ? {} : { safeRadii }),
  });
  return Object.freeze({
    ...geometry,
    radii: Object.freeze([...geometry.radii]),
    safeRadii: Object.freeze([...geometry.safeRadii]),
    travel: Object.freeze([...geometry.travel] as const),
    color,
    name: options.name ?? "custom",
  });
}

/** Resolve a preset or raw geometry without reading player-only color settings. */
function shapeSource(value: ShapeValue) {
  const body: (ShapeGeometry & { readonly color?: ColorValue }) | undefined =
    typeof value === "string" ? findShape(value) : value;
  if (!body || typeof body !== "object") {
    throw new TypeError("Invalid shape");
  }
  return body;
}

function resolveShape(value: ShapeValue) {
  const body = shapeSource(value);
  return { shape: fitShape(body), color: body.color ?? DEFAULT_COLOR };
}

export { SHAPES, DEFAULT_SHAPE, shapeSource, defineShape, resolveShape };
export type { ShapeId, Shape, ShapeValue, ShapeOptions, CustomShape };
