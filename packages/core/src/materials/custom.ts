import { VIEW_EXTENT } from "../constants.js";
import type { AvatarColors, Frame } from "../drawing.js";
import type { MaterialId, PlushOptions } from "../material.js";
import { checkDefinition, checkFields, checkObject } from "../validation.js";
import { createBoundary } from "../webgl/boundary.js";
import { createPainter } from "../webgl/paint.js";
import type { Paint } from "../webgl/paint.js";
import type { Contact, Surface, SurfaceFactory } from "../webgl/surface.js";

/** Hidden factory identity is shared by all parameter selections of one definition. */
const FACTORY = Symbol("material");

interface MaterialContext {
  readonly gl: WebGL2RenderingContext;
  /** Register cleanup immediately, including during partial initialization. */
  onDispose(cleanup: () => void): void;
}

interface BodyInput<P extends object = object> {
  readonly options: Readonly<P>;
  readonly instance: object;
  /** CSS side length, reference radii per buffer pixel and short side in radii. */
  readonly size: number;
  readonly pixel: number;
  readonly viewExtent: number;
  /** Playback time in seconds. */
  readonly clock: number;
  readonly still: boolean;
  readonly contact: Contact | null;
  readonly frame: Frame;
  readonly colors: AvatarColors;
  readonly paint: Paint;
}

interface MaterialRenderer<P extends object = object> {
  drawBody(input: BodyInput<P>): void;
  release?(instance: object): void;
  dispose?(): void;
}

interface MaterialSource<P extends object> {
  readonly name?: string;
  readonly contact?: boolean;
  create(context: MaterialContext): MaterialRenderer<P>;
}

type MaterialDefinition<P extends object = never> = [P] extends [never]
  ? MaterialSource<object> & { readonly defaults?: never }
  : MaterialSource<P> & { readonly defaults: P };

interface CustomMaterial {
  readonly type: "custom";
  readonly name: string;
  readonly options: object;
  readonly contact: boolean;
  readonly [FACTORY]: SurfaceFactory;
}

interface ConfiguredMaterial<P extends object> extends CustomMaterial {
  readonly options: Readonly<P>;
  with(options: Partial<P>): ConfiguredMaterial<P>;
}

type MaterialValue = MaterialId | PlushOptions | CustomMaterial;

interface MaterialError {
  readonly phase: "load" | "create" | "draw" | "release" | "dispose";
  readonly material: MaterialValue;
  readonly cause: unknown;
}

function customFactory<P extends object>(create: MaterialSource<P>["create"]): SurfaceFactory {
  return (gl, primitives) => {
    const boundary = createBoundary(gl, primitives);
    const painter = createPainter(gl, primitives);
    const cleanups: (() => void)[] = [painter.dispose];

    function cleanup() {
      const errors: unknown[] = [];
      for (const fn of cleanups.reverse()) {
        try {
          fn();
        } catch (error) {
          errors.push(error);
        }
      }
      cleanups.length = 0;
      if (errors.length) {
        throw new AggregateError(errors, "Material cleanup failed");
      }
    }
    const renderer = boundary.run(() => {
      try {
        const result = create({
          gl,
          onDispose(fn) {
            if (typeof fn !== "function") {
              throw new TypeError("Expected a material cleanup function");
            }
            cleanups.push(fn);
          },
        });
        if (typeof result?.dispose === "function") {
          cleanups.push(() => result.dispose?.());
        }
        if (typeof result?.drawBody !== "function") {
          throw new TypeError("Expected create() to return a renderer with drawBody()");
        }
        for (const key of ["dispose", "release"] as const) {
          if (result[key] !== undefined && typeof result[key] !== "function") {
            throw new TypeError(`Expected a material ${key} function`);
          }
        }
        return result;
      } catch (error) {
        try {
          cleanup();
        } catch (failure) {
          throw new AggregateError([error, failure], "Material creation and cleanup failed");
        }
        throw error;
      }
    });

    const surface: Surface = {
      drawBody(frame, colors, pixel, input) {
        const { settings, owner, clock, size, still, contact } = input;
        if (settings.type !== "custom") {
          throw new Error("Expected custom material settings");
        }
        boundary.run(() =>
          renderer.drawBody({
            instance: owner,
            options: settings.options as P,
            clock,
            size,
            still,
            pixel,
            contact,
            viewExtent: VIEW_EXTENT,
            frame,
            colors,
            paint: painter.prepare(frame, colors, pixel, boundary.target),
          }),
        );
      },
      release(instance) {
        if (renderer.release) {
          boundary.run(() => renderer.release?.(instance));
        }
      },
      dispose() {
        boundary.run(cleanup);
      },
    };
    return surface;
  };
}

function defineMaterial<P extends object>(definition: MaterialDefinition<P>): ConfiguredMaterial<P>;

function defineMaterial(definition: MaterialDefinition): CustomMaterial;

function defineMaterial<P extends object>(
  definition: MaterialSource<P> & { defaults?: P },
): CustomMaterial {
  checkDefinition(definition, ["name", "defaults", "create", "contact"], "material");
  const { name = "custom", contact = false, defaults, create } = definition;
  if (typeof contact !== "boolean" || typeof create !== "function") {
    throw new TypeError("Expected a material create function and optional contact flag");
  }
  const factory = customFactory(create);
  const base = { type: "custom", name, contact, [FACTORY]: factory } as const;
  if (defaults === undefined) {
    return Object.freeze({ ...base, options: Object.freeze({}) });
  }
  checkObject(defaults, "material defaults");
  const keys = Object.keys(defaults);

  function select(options: P): ConfiguredMaterial<P> {
    return Object.freeze({
      ...base,
      options: Object.freeze(options),
      with(patch: Partial<P>) {
        checkFields(patch, keys, "material options");
        return select({ ...options, ...patch });
      },
    });
  }
  return select({ ...defaults });
}

function factoryOf(material: CustomMaterial) {
  return material[FACTORY];
}

export { defineMaterial, factoryOf };
export type {
  MaterialValue,
  CustomMaterial,
  ConfiguredMaterial,
  MaterialDefinition,
  MaterialContext,
  MaterialRenderer,
  MaterialError,
  BodyInput,
};
