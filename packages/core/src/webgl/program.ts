/** Set uniforms by name. The number of values selects a float, vec2, vec3 or vec4. */
type Uniform =
  | [number]
  | [number, number]
  | [number, number, number]
  | [number, number, number, number];

type Program = ReturnType<typeof createProgram>;

function linkProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  const shaders = [gl.createShader(gl.VERTEX_SHADER)!, gl.createShader(gl.FRAGMENT_SHADER)!];
  for (const [i, shader] of shaders.entries()) {
    gl.shaderSource(shader, i === 0 ? vertex : fragment);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);

  // A failed compilation also fails the link. The program keeps attached shaders alive.
  const linked: boolean = gl.getProgramParameter(program, gl.LINK_STATUS);
  const logs = linked ? [] : shaders.map((shader) => gl.getShaderInfoLog(shader));
  shaders.forEach((shader) => gl.deleteShader(shader));
  if (!linked) {
    logs.push(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    throw new Error(logs.filter(Boolean).join("\n"));
  }
  return program;
}

function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const handle = linkProgram(gl, vertex, fragment);
  const locations = new Map<string, WebGLUniformLocation | null>();

  function locate(name: string) {
    let location = locations.get(name);
    if (location === undefined) {
      location = gl.getUniformLocation(handle, name);
      locations.set(name, location);
    }
    return location;
  }

  return {
    use: () => gl.useProgram(handle),
    set(name: string, ...values: Uniform) {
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
    },
    setInt: (name: string, value: number) => gl.uniform1i(locate(name), value),
    setArray(name: string, values: readonly number[] | Float32Array, components: 2 | 4) {
      const location = locate(`${name}[0]`);
      if (components === 2) {
        gl.uniform2fv(location, values);
      } else {
        gl.uniform4fv(location, values);
      }
    },
    dispose: () => gl.deleteProgram(handle),
  };
}

export { createProgram };
export type { Program };
