import { VIEW_EXTENT } from "../constants.js";
import type { AvatarColors, Frame } from "../drawing.js";
import type { StateValue } from "../states/index.js";
import { createBoundary } from "../webgl/boundary.js";
import { createPainter } from "../webgl/paint.js";
import type { Paint } from "../webgl/paint.js";
import type { Contact, SurfaceFactory } from "../webgl/surface.js";
import { createMaterial } from "./value.js";
import type { MaterialValue } from "./value.js";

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
  /** Selected state ID or original custom state. Transitions expose the target and actions keep it. */
  readonly state: StateValue;
  readonly still: boolean;
  readonly contact: Contact | null;
  readonly frame: Frame;
  readonly colors: AvatarColors;
  readonly paint: Paint;
}

interface MaterialRenderer<P extends object = object> {
  drawBody: (input: BodyInput<P>) => void;
  release?(instance: object): void;
  dispose?(): void;
}

type CreateRenderer<P extends object> = (
  this: void,
  context: MaterialContext,
) => MaterialRenderer<P>;

/** Use a direct callback for drawing or a factory for device resources. */
type MaterialSource<P extends object> = {
  readonly name?: string;
  readonly contact?: boolean;
} & (
  | { drawBody: (this: void, input: BodyInput<P>) => void; create?: never }
  | { create: CreateRenderer<P>; drawBody?: never }
);

type MaterialDefinition<P extends object = never> = [P] extends [never]
  ? MaterialSource<object> & { readonly defaults?: never }
  : MaterialSource<P> & { readonly defaults: P };

interface ConfiguredMaterial<P extends object> extends MaterialValue {
  readonly options: Readonly<P>;
  with(options: Partial<P>): ConfiguredMaterial<P>;
}

function customFactory<P extends object>(create: CreateRenderer<P>): SurfaceFactory {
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
      if (errors.length) {
        throw new AggregateError(errors, "Material cleanup failed");
      }
    }

    const renderer = boundary.run(() => {
      try {
        return create({ gl, onDispose: (fn) => cleanups.push(fn) });
      } catch (cause) {
        try {
          cleanup();
        } catch (failure) {
          throw new AggregateError([cause, failure], "Material creation and cleanup failed");
        }
        throw cause;
      }
    });
    if (renderer.dispose) {
      cleanups.push(renderer.dispose.bind(renderer));
    }
    const release = renderer.release?.bind(renderer);

    return {
      drawBody(frame, colors, pixel, input) {
        const { options, owner, clock, size, still, contact } = input;
        boundary.run(() =>
          renderer.drawBody({
            instance: owner,
            state: input.state,
            options: options as P,
            clock,
            size,
            still,
            pixel,
            contact,
            viewExtent: VIEW_EXTENT,
            frame,
            colors,
            paint: painter.prepare(frame, pixel, boundary.target),
          }),
        );
      },
      release(instance) {
        if (release) {
          boundary.run(() => release(instance));
        }
      },
      dispose() {
        boundary.run(cleanup);
      },
    };
  };
}

function defineMaterial<P extends object>(definition: MaterialDefinition<P>): ConfiguredMaterial<P>;

function defineMaterial(definition: MaterialDefinition): MaterialValue;

function defineMaterial<P extends object>({
  name = "custom",
  contact,
  defaults,
  create,
  drawBody,
}: MaterialSource<P> & { defaults?: P }): MaterialValue {
  const factory = customFactory(drawBody ? () => ({ drawBody }) : create);
  const material = createMaterial(name, factory, contact);

  function configure(options: P): ConfiguredMaterial<P> {
    return {
      ...material,
      options,
      with: (patch) => configure({ ...options, ...patch }),
    };
  }

  return defaults ? configure({ ...defaults }) : material;
}

export { defineMaterial };
export type {
  ConfiguredMaterial,
  MaterialDefinition,
  MaterialContext,
  MaterialRenderer,
  BodyInput,
};
