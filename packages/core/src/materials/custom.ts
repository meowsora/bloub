import { VIEW_EXTENT } from "../constants.js";
import type { Rgb } from "../frame.js";
import { createBoundary } from "../webgl/boundary.js";
import { createPainter } from "../webgl/paint.js";
import type { Paint } from "../webgl/paint.js";
import type { SurfaceFactory, SurfaceInput } from "../webgl/surface.js";
import { createMaterial } from "./material.js";
import type { MaterialValue } from "./material.js";

interface MaterialContext {
  readonly gl: WebGL2RenderingContext;
  /** Register cleanup immediately, including during partial initialization. */
  onDispose(cleanup: () => void): void;
}

interface BodyInput<P extends object = object> extends SurfaceInput<P> {
  /** Short canvas side in reference radii. */
  readonly viewExtent: number;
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

function createCustomFactory<P extends object>(create: CreateRenderer<P>): SurfaceFactory {
  return (context) => {
    const { gl, primitives, onDispose } = context;
    const boundary = createBoundary(gl, primitives);
    const prepare = createPainter(context);

    /** Draw with the shared state, then leave the material its own vertex array. */
    function withSharedState(draw: (color: Rgb) => void) {
      return (color: Rgb) => {
        boundary.bindCanvas(true);
        draw(color);
        gl.bindVertexArray(null);
      };
    }

    const renderer = boundary.run(() =>
      create({ gl, onDispose: (cleanup) => onDispose(() => boundary.run(cleanup)) }),
    );
    onDispose(() => boundary.run(() => renderer.dispose?.()));

    return {
      drawBody(input) {
        const paint = prepare(input.frame, input.pixel);
        boundary.run(() =>
          renderer.drawBody({
            ...input,
            options: input.options as P,
            viewExtent: VIEW_EXTENT,
            paint: { body: withSharedState(paint.body), eyes: withSharedState(paint.eyes) },
          }),
        );
      },
      release: (instance) => boundary.run(() => renderer.release?.(instance)),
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
  const factory = createCustomFactory(create ?? (() => ({ drawBody })));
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
