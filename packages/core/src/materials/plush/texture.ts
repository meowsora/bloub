import type { SurfaceContext } from "../../webgl/surface.js";

/** Allocate an immutable texture that lives as long as the surface. */
function createTexture(
  { gl, onDispose }: SurfaceContext,
  width: number,
  height: number,
  format: number,
  mips = false,
) {
  const texture = gl.createTexture();
  onDispose(() => gl.deleteTexture(texture));
  const filter = format === gl.RGBA32F ? gl.NEAREST : gl.LINEAR;
  const levels = mips ? 1 + Math.floor(Math.log2(width)) : 1;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, levels, format, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

export { createTexture };
