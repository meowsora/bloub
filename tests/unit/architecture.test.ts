import { globSync, readFileSync } from "node:fs";
import { posix } from "node:path";

import { expect, test } from "vitest";

const ROOT = "packages/core";
const SOURCE = `${ROOT}/src/`;

/** Read the allowed runtime and type-only dependencies from the table in ARCHITECTURE.md. */
function readRules() {
  const guide = readFileSync(`${ROOT}/ARCHITECTURE.md`, "utf8");
  const section = guide.split("\n## ").find((text) => text.startsWith("Dependency rules"))!;
  const rules = new Map<string, { runtime: string[]; types: string[] }>();
  const names = (text = "") => Array.from(text.matchAll(/`([^`]+)`/g), ([, name]) => name!);
  for (const [, modules, dependencies] of section.matchAll(/^\| (`.+?) +\| (.+?) +\|$/gm)) {
    const [runtime, types] = dependencies!.split(/types from/i);
    for (const name of names(modules)) {
      rules.set(name.replace(/\/$|\.ts$/, ""), { runtime: names(runtime), types: names(types) });
    }
  }
  return rules;
}

function moduleOf(file: string) {
  return file.split("/")[0]!.replace(/\.ts$/, "");
}

const files = globSync(`${SOURCE}**/*.ts`).map((path) => path.slice(SOURCE.length));
const imports = files.flatMap((file) =>
  Array.from(
    readFileSync(SOURCE + file, "utf8").matchAll(
      /^(?:import|export) (type )?[^;]*?from "(\.[^"]+)\.js";/gm,
    ),
    ([, type, path]) => ({
      file,
      target: posix.join(posix.dirname(file), `${path}.ts`),
      typeOnly: type !== undefined,
    }),
  ),
);

test("modules only import the dependencies listed in the architecture guide", () => {
  const rules = readRules();
  expect(new Set(files.map(moduleOf))).toEqual(new Set(rules.keys()));

  const violations = imports.filter(({ file, target, typeOnly }) => {
    const { runtime, types } = rules.get(moduleOf(file))!;
    const module = moduleOf(target);
    const allowed = typeOnly ? [...runtime, ...types] : runtime;
    return module !== moduleOf(file) && !allowed.includes(module);
  });
  expect(violations).toEqual([]);
});

test("internal modules never import a public entry point", () => {
  const entries = ["index.ts", "player/index.ts"];
  expect(imports.filter(({ target }) => entries.includes(target))).toEqual([]);
});

test("only the sampler drives the shared playback engine inside the player", () => {
  const users = imports.filter(
    ({ file, target }) => file.startsWith("player/") && target === "animation/playback.ts",
  );
  expect(new Set(users.map(({ file }) => file))).toEqual(new Set(["player/sampler.ts"]));
});
