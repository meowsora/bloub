import { VIEW_EXTENT } from "../constants.js";
import { createPrimitives } from "./primitives.js";
import { createProgram } from "./program.js";
import type { Surface, SurfaceErrorListener, SurfaceFactory, SurfaceInput } from "./surface.js";

/** GPU programs are shared. Each instance has its own error listener. */
interface SharedSurface {
  readonly surface: Surface;
  readonly instances: Map<object, SurfaceErrorListener>;
  cleanUp(onError: SurfaceErrorListener): void;
}

/** One avatar's use of a shared surface. */
interface SurfaceBinding {
  readonly create: SurfaceFactory;
  readonly instance: object;
}

function createRenderer(gl: WebGL2RenderingContext) {
  const primitives = createPrimitives(gl);
  const surfaces = new Map<SurfaceFactory, SharedSurface>();

  function open(create: SurfaceFactory, onError: SurfaceErrorListener): SharedSurface {
    const cleanups: (() => void)[] = [];

    function cleanUp(report: SurfaceErrorListener) {
      for (const cleanup of cleanups.reverse()) {
        try {
          cleanup();
        } catch (cause) {
          report("dispose", cause);
        }
      }
    }

    try {
      const surface = create({
        gl,
        primitives,
        onDispose: (cleanup) => cleanups.push(cleanup),
        program(vertex, fragment) {
          const program = createProgram(gl, vertex, fragment);
          cleanups.push(program.dispose);
          return program;
        },
      });
      return { surface, instances: new Map(), cleanUp };
    } catch (cause) {
      cleanUp(onError);
      throw cause;
    }
  }

  function release({ create, instance }: SurfaceBinding) {
    const entry = surfaces.get(create);
    const onError = entry?.instances.get(instance);
    if (!entry || !onError) {
      return;
    }
    try {
      entry.surface.release?.(instance);
    } catch (cause) {
      onError("release", cause);
    }
    // Releasing can destroy other avatars. Keep this instance registered until its callback returns.
    entry.instances.delete(instance);
    if (entry.instances.size === 0) {
      surfaces.delete(create);
      entry.cleanUp(onError);
    }
  }

  /** Run every material's callbacks after a context loss. The GPU objects are already gone. */
  function dispose() {
    for (const [create, { instances }] of surfaces) {
      for (const instance of instances.keys()) {
        release({ create, instance });
      }
    }
  }

  function draw(
    { create, instance }: SurfaceBinding,
    input: Omit<SurfaceInput, "instance" | "pixel">,
    onError: SurfaceErrorListener,
  ) {
    let entry = surfaces.get(create);
    try {
      if (!entry) {
        entry = open(create, onError);
        surfaces.set(create, entry);
      }
      // Register before drawing so a partially initialized instance can be released.
      entry.instances.set(instance, onError);

      const { drawingBufferWidth, drawingBufferHeight } = gl;
      const pixel = VIEW_EXTENT / Math.min(drawingBufferWidth, drawingBufferHeight);
      primitives.bind();
      gl.viewport(0, 0, drawingBufferWidth, drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);
      entry.surface.drawBody({ ...input, instance, pixel });
    } catch (cause) {
      if (!gl.isContextLost()) {
        onError(entry ? "draw" : "create", cause);
      }
      throw cause;
    }
  }

  return { draw, dispose, release };
}

export { createRenderer };
export type { SurfaceBinding };
