/** Set uniforms by name. The number of values selects a float, vec2, vec3 or vec4. */
type Uniform =
  | [number]
  | [number, number]
  | [number, number, number]
  | [number, number, number, number];

interface Program {
  use(): void;
  set(name: string, ...values: Uniform): void;
  setInt(name: string, value: number): void;
  setArray(name: string, values: readonly number[] | Float32Array, components: 2 | 4): void;
  dispose(): void;
}

function attachShader(
  gl: WebGL2RenderingContext,
  handle: WebGLProgram,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type);

  if (!shader) {
    throw new Error("Unable to allocate a shader");
  }

  try {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "Shader compilation failed");
    }

    gl.attachShader(handle, shader);
  } finally {
    // The program keeps an attached shader alive until it is deleted itself.
    gl.deleteShader(shader);
  }
}

function linkProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const handle = gl.createProgram();

  if (!handle) {
    throw new Error("Unable to allocate a shader program");
  }

  try {
    attachShader(gl, handle, gl.VERTEX_SHADER, vertex);
    attachShader(gl, handle, gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(handle);

    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(handle) ?? "Shader linking failed");
    }
  } catch (error) {
    gl.deleteProgram(handle);
    throw error;
  }

  return handle;
}

function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const handle = linkProgram(gl, vertex, fragment);
  const locations = new Map<string, WebGLUniformLocation | null>();

  function locate(name: string): WebGLUniformLocation | null {
    let location = locations.get(name);

    if (location === undefined) {
      location = gl.getUniformLocation(handle, name);
      locations.set(name, location);
    }

    return location;
  }

  function set(name: string, ...values: Uniform) {
    const location = locate(name);
    switch (values.length) {
      case 1:
        return gl.uniform1f(location, ...values);
      case 2:
        return gl.uniform2f(location, ...values);
      case 3:
        return gl.uniform3f(location, ...values);
      case 4:
        return gl.uniform4f(location, ...values);
    }
  }

  function setArray(name: string, values: readonly number[] | Float32Array, components: 2 | 4) {
    const location = locate(`${name}[0]`);
    if (components === 2) {
      gl.uniform2fv(location, values);
    } else {
      gl.uniform4fv(location, values);
    }
  }

  return {
    use: () => gl.useProgram(handle),
    set,
    setInt: (name, value) => gl.uniform1i(locate(name), value),
    setArray,
    dispose: () => gl.deleteProgram(handle),
  };
}

export { createProgram };
export type { Program };
