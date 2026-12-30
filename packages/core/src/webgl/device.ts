import { resizeBuffer } from "./buffer.js";
import { createRenderer } from "./renderer.js";
import type { SurfaceBinding } from "./renderer.js";
import type { SurfaceErrorListener, SurfaceFactory, SurfaceInput } from "./surface.js";

interface DeviceListener {
  onLost(): void;
  onRestored(): void;
}

interface DrawRequest extends Omit<SurfaceInput, "instance" | "pixel"> {
  readonly create: SurfaceFactory;
  readonly onError: SurfaceErrorListener;
}

type Device = ReturnType<typeof createDevice>;

type DeviceConnection = ReturnType<Device["connect"]>;

/** WebGL settings for transparent canvases with shader-based antialiasing. */
const CONTEXT_ATTRIBUTES: WebGLContextAttributes = {
  depth: false,
  antialias: false,
};

/** Offscreen devices, each shared by every avatar in a document. */
const sharedDevices = new WeakMap<Document, Device>();

/** Manage a WebGL context and the canvases that present its output, until the last one disconnects. */
function createDevice(
  offscreen: OffscreenCanvas,
  gl: WebGL2RenderingContext,
  onRelease: () => void,
) {
  const outputs = new Map<DeviceListener, ImageBitmapRenderingContext>();
  const events = new AbortController();
  const { signal } = events;
  let renderer: ReturnType<typeof createRenderer> | undefined;

  function notify(event: keyof DeviceListener) {
    for (const listener of outputs.keys()) {
      try {
        listener[event]();
      } catch (error) {
        reportError(error);
      }
    }
  }

  function onLost(event: Event) {
    // Without this, the browser never restores the context.
    event.preventDefault();
    const lost = renderer;
    renderer = undefined;
    lost?.dispose();
    for (const output of outputs.values()) {
      output.transferFromImageBitmap(null);
    }
    notify("onLost");
  }

  function present(output: ImageBitmapRenderingContext) {
    output.transferFromImageBitmap(offscreen.transferToImageBitmap());
    // Chrome may composite a bitmap before dispatching webglcontextlost. Check ahead of that paint.
    queueMicrotask(() => {
      if (gl.isContextLost()) {
        output.transferFromImageBitmap(null);
      }
    });
  }

  function connect(
    canvas: HTMLCanvasElement,
    output: ImageBitmapRenderingContext,
    listener: DeviceListener,
  ) {
    let binding: SurfaceBinding | undefined;
    let fresh = false;
    outputs.set(listener, output);

    return {
      /** Draw and present a frame. Returns false if the context is lost. */
      draw({ create, onError, ...input }: DrawRequest) {
        if (gl.isContextLost()) {
          return false;
        }
        const previous = binding;
        const next = !fresh && previous?.create === create ? previous : { create, instance: {} };
        binding = next;
        fresh = false;
        try {
          resizeBuffer(offscreen, canvas.width, canvas.height);
          renderer ??= createRenderer(gl);
          renderer.draw(next, input, onError);
        } catch (cause) {
          // GL calls can fail before the browser delivers webglcontextlost.
          if (!gl.isContextLost()) {
            binding = undefined;
            renderer?.release(next);
            throw cause;
          }
        } finally {
          // Acquire the new instance first so replay can reuse the shared programs.
          if (previous && previous !== next) {
            renderer?.release(previous);
          }
        }

        if (gl.isContextLost()) {
          return false;
        }
        present(output);
        return true;
      },
      /** Start a fresh instance on the next draw, retaining any shared programs. */
      renew() {
        fresh = true;
      },
      disconnect() {
        // Releasing can destroy other avatars while this one still needs the context.
        if (binding) {
          renderer?.release(binding);
        }
        output.transferFromImageBitmap(null);
        outputs.delete(listener);
        if (outputs.size === 0) {
          events.abort();
          onRelease();
          gl.getExtension("WEBGL_lose_context")?.loseContext();
        }
      },
    };
  }

  offscreen.addEventListener("webglcontextlost", onLost, { signal });
  offscreen.addEventListener("webglcontextrestored", () => notify("onRestored"), { signal });

  return { connect };
}

function openDevice(doc: Document) {
  const offscreen = new OffscreenCanvas(1, 1);
  const gl = offscreen.getContext("webgl2", CONTEXT_ATTRIBUTES);
  if (!gl) {
    throw new Error("WebGL 2 is unavailable");
  }
  const device = createDevice(offscreen, gl, () => sharedDevices.delete(doc));
  sharedDevices.set(doc, device);
  return device;
}

/** Share a device with every avatar in the document. The canvas must not have any other context. */
function connectDevice(canvas: HTMLCanvasElement, listener: DeviceListener): DeviceConnection {
  const output = canvas.getContext("bitmaprenderer");
  if (!output) {
    throw new Error("The canvas already has another drawing context");
  }
  const doc = canvas.ownerDocument;
  const device = sharedDevices.get(doc) ?? openDevice(doc);
  return device.connect(canvas, output, listener);
}

export { connectDevice };
export type { DeviceConnection };
