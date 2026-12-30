import type { Primitives } from "./primitives.js";

/** Isolate the GL state of custom materials without synchronous queries. */
function createBoundary(gl: WebGL2RenderingContext, primitives: Primitives) {
  /** Restore the default framebuffer, drawing state and shared vertex array. */
  function bindCanvas() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.enable(gl.DITHER);
    for (const capability of [
      gl.CULL_FACE,
      gl.SCISSOR_TEST,
      gl.DEPTH_TEST,
      gl.STENCIL_TEST,
      gl.RASTERIZER_DISCARD,
      gl.SAMPLE_COVERAGE,
      gl.SAMPLE_ALPHA_TO_COVERAGE,
    ]) {
      gl.disable(capability);
    }
    gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 0);
    gl.drawBuffers([gl.BACK]);
    gl.readBuffer(gl.BACK);
    primitives.bind();
  }

  function restore() {
    bindCanvas();
    gl.useProgram(null);
    for (const buffer of [gl.ARRAY_BUFFER, gl.PIXEL_PACK_BUFFER, gl.PIXEL_UNPACK_BUFFER]) {
      gl.bindBuffer(buffer, null);
    }
    for (const layout of [
      gl.PACK_ROW_LENGTH,
      gl.PACK_SKIP_ROWS,
      gl.PACK_SKIP_PIXELS,
      gl.UNPACK_ROW_LENGTH,
      gl.UNPACK_SKIP_ROWS,
      gl.UNPACK_SKIP_PIXELS,
      gl.UNPACK_SKIP_IMAGES,
      gl.UNPACK_IMAGE_HEIGHT,
      gl.UNPACK_FLIP_Y_WEBGL,
      gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
    ]) {
      gl.pixelStorei(layout, 0);
    }
    gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    // The bundled renderers sample 2D textures on units 0 through 2.
    for (let unit = 2; unit >= 0; unit--) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindSampler(unit, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  /** Materials start with their own vertex array. */
  function run<T>(callback: () => T): T {
    bindCanvas();
    gl.bindVertexArray(null);
    try {
      return callback();
    } finally {
      restore();
    }
  }

  return { run, bindCanvas };
}

export { createBoundary };
