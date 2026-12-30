import { build } from "rolldown";
import { expect, test } from "vitest";

const materials = ["flat", "plush", "sticker", "matrix"];

test.each([...materials, "defineMaterial"])(
  "tree-shakes unused materials when importing %s",
  async (name) => {
    const source = `export { mountAvatar, ${name} } from "./packages/core/src/player/index.ts";`;
    const { output } = await build({
      input: "app.ts",
      write: false,
      plugins: [
        {
          name: "app",
          resolveId: (id) => (id === "app.ts" ? id : null),
          load: (id) => (id === "app.ts" ? source : null),
        },
      ],
    });

    const modules = output.flatMap((chunk) => (chunk.type === "chunk" ? chunk.moduleIds : []));
    const included = materials.filter((material) =>
      modules.some((id) => id.includes(`/materials/${material}/`)),
    );
    expect(included).toEqual(name === "defineMaterial" ? [] : [name]);
  },
);
