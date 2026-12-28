import type { AvatarColors, Frame } from "../drawing.js";
import { resizeBuffer } from "./buffer.js";
import { createRenderer } from "./renderer.js";
import type { SurfaceBinding, SurfaceInput } from "./surface.js";

interface DeviceListener {
  onLost(): void;
  onRestored(): void;
}

/** The drawing side of one mounted canvas. */
interface DeviceConnection {
  /** Draw and present a frame. Returns false if the context is lost. */
  draw(frame: Frame, colors: AvatarColors, input: Omit<SurfaceInput, "owner">): boolean;
  /** Start a fresh instance on the next draw, retaining any shared programs. */
  renew(): void;
  release(): void;
  disconnect(): void;
}

type Device = ReturnType<typeof createDevice>;

/** WebGL settings for transparent canvases with shader-based antialiasing. */
const CONTEXT_ATTRIBUTES: WebGLContextAttributes = {
  alpha: true,
  premultipliedAlpha: true,
  depth: false,
  stencil: false,
  antialias: false,
};

/** Offscreen devices, each shared by every avatar in a document. */
const sharedDevices = new WeakMap<Document, Device>();

/** Manage a WebGL context and the canvases that present its output, until the last one disconnects. */
function createDevice(gl: WebGL2RenderingContext, onRelease?: () => void) {
  const surface = gl.canvas;
  const outputs = new Map<DeviceListener, ImageBitmapRenderingContext | null>();
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let isCheckQueued = false;

  function notify(event: keyof DeviceListener) {
    const snapshot = Array.from(outputs.keys());

    for (const listener of snapshot) {
      if (!outputs.has(listener)) {
        continue;
      }
      try {
        listener[event]();
      } catch (error) {
        reportError(error);
      }
    }
  }

  function clearOutputs() {
    for (const output of outputs.values()) {
      output?.transferFromImageBitmap(null);
    }
  }

  // Chrome may composite a bitmap before dispatching webglcontextlost.
  // Check once per batch of avatars, ahead of that paint.
  function queueContextCheck() {
    if (isCheckQueued) {
      return;
    }

    isCheckQueued = true;
    queueMicrotask(() => {
      isCheckQueued = false;

      if (gl.isContextLost()) {
        clearOutputs();
      }
    });
  }

  function onLost(event: Event) {
    // Without this, the browser never restores the context.
    event.preventDefault();
    const lost = renderer;
    renderer = undefined;
    lost?.dispose();
    clearOutputs();
    notify("onLost");
  }

  function onRestored() {
    notify("onRestored");
  }

  function present(output: ImageBitmapRenderingContext) {
    const bitmap = (surface as OffscreenCanvas).transferToImageBitmap();

    try {
      output.transferFromImageBitmap(bitmap);
      queueContextCheck();
    } catch (error) {
      bitmap.close();
      throw error;
    }
  }

  function draw(
    { width, height }: HTMLCanvasElement,
    output: ImageBitmapRenderingContext | null,
    frame: Frame,
    colors: AvatarColors,
    input: SurfaceInput,
  ): boolean {
    if (gl.isContextLost()) {
      return false;
    }

    try {
      resizeBuffer(surface, width, height);
      renderer ??= createRenderer(gl);
      renderer.draw(frame, colors, input);
      if (gl.isContextLost()) {
        return false;
      }
      if (output) {
        present(output);
      }
      return true;
    } catch (cause) {
      // GL calls can fail before the browser delivers webglcontextlost.
      if (gl.isContextLost()) {
        return false;
      }
      throw cause;
    }
  }

  function releaseIfIdle() {
    if (outputs.size > 0) {
      return;
    }

    surface.removeEventListener("webglcontextlost", onLost);
    surface.removeEventListener("webglcontextrestored", onRestored);
    renderer?.dispose();
    onRelease?.();
  }

  /** Draw for a canvas. Without an output, the canvas must be the surface of this device. */
  function connect(
    canvas: HTMLCanvasElement,
    output: ImageBitmapRenderingContext | null,
    listener: DeviceListener,
  ): DeviceConnection {
    let binding: SurfaceBinding | undefined;
    let fresh = false;
    const connection = {
      onLost() {
        binding = undefined;
        listener.onLost();
      },
      onRestored: listener.onRestored,
    };
    outputs.set(connection, output);

    function release() {
      const last = binding;
      binding = undefined;
      if (last) {
        renderer?.release(last);
      }
    }

    function disconnect() {
      if (outputs.has(connection)) {
        try {
          release();
          output?.transferFromImageBitmap(null);
        } finally {
          // A material can destroy another avatar while this one still needs the context.
          outputs.delete(connection);
          releaseIfIdle();
        }
      }
    }

    return {
      renew() {
        fresh = true;
      },
      draw(frame, colors, input) {
        if (!outputs.has(connection)) {
          return false;
        }
        // Settings can change without replacing the live instance.
        const { create } = input;
        if (!fresh && binding?.create === create) {
          return draw(canvas, output, frame, colors, { ...input, owner: binding.owner });
        }

        const owner = {};
        let presented = false;
        try {
          presented = draw(canvas, output, frame, colors, { ...input, owner });
          return presented;
        } finally {
          if (presented) {
            release();
            binding = { create, owner };
            fresh = false;
          } else {
            renderer?.release({ create, owner });
          }
        }
      },
      release,
      disconnect,
    };
  }

  surface.addEventListener("webglcontextlost", onLost);
  surface.addEventListener("webglcontextrestored", onRestored);

  return { connect, releaseIfIdle };
}

// Older browsers lack one of these, whatever their types say.
function supportsTransfer(doc: Document): boolean {
  const output = doc.createElement("canvas").getContext("bitmaprenderer");

  return (
    window.OffscreenCanvas?.prototype.transferToImageBitmap !== undefined &&
    output?.transferFromImageBitmap !== undefined
  );
}

function openSharedDevice(doc: Document): Device | undefined {
  const existing = sharedDevices.get(doc);

  if (existing) {
    return existing;
  }

  // Check the whole path first. Once a canvas has a context, it cannot switch to another type.
  if (!supportsTransfer(doc)) {
    return undefined;
  }

  const gl = new OffscreenCanvas(1, 1).getContext("webgl2", CONTEXT_ATTRIBUTES);

  if (!gl) {
    return undefined;
  }

  const device = createDevice(gl, () => {
    sharedDevices.delete(doc);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  });

  sharedDevices.set(doc, device);

  return device;
}

/** Draw through the shared device, so that a page can show more avatars than the browser allows contexts. */
function connectShared(
  canvas: HTMLCanvasElement,
  listener: DeviceListener,
): DeviceConnection | undefined {
  const device = openSharedDevice(canvas.ownerDocument);
  if (!device) {
    return undefined;
  }

  try {
    const output = canvas.getContext("bitmaprenderer");
    return output ? device.connect(canvas, output, listener) : undefined;
  } finally {
    // A blocked bitmap context or a canvas already bound to WebGL leaves no subscriber.
    device.releaseIfIdle();
  }
}

/** Draw straight into the canvas with its own context. */
function connectDirect(
  canvas: HTMLCanvasElement,
  listener: DeviceListener,
): DeviceConnection | undefined {
  const gl = canvas.getContext("webgl2", { ...CONTEXT_ATTRIBUTES, preserveDrawingBuffer: true });

  // The context outlives the device, since frameworks may mount the same canvas again.
  return gl ? createDevice(gl).connect(canvas, null, listener) : undefined;
}

/** Connect a canvas to WebGL 2. Returns undefined if it is not available. */
function connectDevice(
  canvas: HTMLCanvasElement,
  listener: DeviceListener,
): DeviceConnection | undefined {
  let connection: DeviceConnection | undefined;

  try {
    connection = connectShared(canvas, listener);
  } catch {
    // Some environments expose the transfer API but block its context.
  }

  return connection ?? connectDirect(canvas, listener);
}

export { connectDevice };
export type { DeviceConnection };
