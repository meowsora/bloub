# Bloub Engineering Standards

Follow these standards when working on Bloub.

## Rules

1. Plan names up front. Do not use `as` to rename imports or `:` to rename properties during destructuring.
2. Declare key GLSL settings as named constants at the top of each shader. Do not hardcode their values inline.
3. Keep GLSL free of comments.
4. Put shared TypeScript constants in `constants.ts` and local constants at the top of their files. Add a short comment explaining each constant's purpose and units.
5. Define shared shader constants once in TypeScript. Name the corresponding GLSL file and constant in the TypeScript comment. Use template literals to insert each value into its GLSL declaration.
6. Use blank lines to separate functions, type declarations, and other logical sections. In HTML and JSX, separate groups of related elements with blank lines.
7. Do not introduce circular dependencies.
8. Write Tailwind CSS classes directly on elements. Put only essential shared styles in the CSS entry file. Never store shared class strings in variables.
9. Bloub does not support server-side rendering (SSR).
10. Breaking changes are always allowed. Never preserve support for old usage patterns. Remove obsolete code and compatibility layers completely, and update all affected call sites, tests, and documentation.
11. Keep unit, integration, and visual tests in the root `tests/` directory. Run them with `pnpm test`.
12. Use JSON, TypeScript, or another suitable format for project configuration. Do not use JavaScript.
13. Prefer tool defaults. Avoid unnecessary overrides such as setting a custom port for Astro.
14. Use English in every file except localization files in packages that support multiple languages.
15. Keep all text concise and self-explanatory, including comments and documentation.
16. Review every export. Remove unused exports unless the package is intended for publication and consumers need them in its public API.
17. Import React APIs by name and call them directly, as in `useState()`. Do not use namespace imports or calls such as `React.useState()`.
18. Include comments in packages intended for publication. Keep all other packages free of comments.
19. Bloub does not support accessibility features.
20. Prefix standalone async calls with `void` to show that you intentionally ignore the returned promise.
21. Check whether a bug stems from the architecture or code organization. If so, fix the underlying design even if that requires breaking changes. Avoid accumulating patches and compatibility workarounds.
22. Never use corner quotation marks (`U+300C` and `U+300D`) anywhere in the repository.
23. Prefer functional programming. Use classes only when necessary.
24. Assume callers follow the declared TypeScript types. Avoid runtime checks, compatibility branches, and defensive fallbacks for cases those types already rule out.
25. Do not repeat work. Reuse the result of a check or calculation while its inputs remain unchanged.
26. Write concise, elegant code with a clear visual structure. Simplify aggressively. Avoid overly defensive code, compatibility layers, redundancy, and overengineering.

## Naming

- Use one name for each concept across the public API, internals and documentation. Never reuse a name for a second concept or shadow a global type.
- Name files and directories in kebab-case after their main export or content. React, Vue and Svelte components use PascalCase.
- Start functions that act or create with a verb: `create` for instances, `define` for public definitions, `resolve` for converting input to its internal form, `check` for validating and returning a value. Name a pure lookup by its result and input, such as `radiusAt` or `styleOf`. Math helpers keep their conventional names, such as `lerp`.
- Write fixed data in `UPPER_SNAKE_CASE`. Use `camelCase` for functions, instances and runtime caches.
- Name booleans as conditions, such as `paused` or `allowActions`.
- Store time in seconds. Add an `Ms` suffix to milliseconds.
- Suffix shader sources with `Vertex` or `Fragment` and shared snippets with `Glsl`. Prefix uniforms with `u`.

## Parameters

- Pass up to three arguments by position when their order is natural and each one is clear at the call site, as in `lerp(from, to, t)`. Points along a timeline and the bounds of `checkNumber` may exceed three.
- Use a named object for four or more arguments, boolean flags, adjacent values of the same type without a natural order, and options that callers often skip. Keep the subject of the call as the leading positional argument.
- Never pass `undefined`, `null` or a sentinel such as `-1` only to reach a later argument.

## Git Branch

Use the following branch naming format:

```text
<type>/<short-description>
```

Allowed types:

- `feat`: Introduces a new feature to the codebase.
- `fix`: Patches a bug in the codebase.
- `refactor`: Refactors code without fixing a bug or adding a feature.
- `perf`: Improves code performance.
- `docs`: Changes documentation.
- `test`: Adds, removes, or modifies tests.
- `style`: Changes code style without affecting its meaning, such as formatting or whitespace.
- `build`: Changes the build system, dependencies, or external dependencies.
- `chore`: Performs maintenance tasks that do not modify application behavior.
- `ci`: Changes continuous integration configuration, scripts, or workflows.

Requirements:

- Write branch names in English.
- Format the short description in lowercase kebab-case.
- Keep the short description concise and specific.

## Git Commit

Use Conventional Commits:

```text
<type>[optional scope][!]: <description>

[optional body]
```

Allowed types:

- `feat`: Introduces a new feature to the codebase.
- `fix`: Patches a bug in the codebase.
- `refactor`: Refactors code without fixing a bug or adding a feature.
- `perf`: Improves code performance.
- `docs`: Changes documentation.
- `test`: Adds, removes, or modifies tests.
- `style`: Changes code style without affecting its meaning, such as formatting or whitespace.
- `build`: Changes the build system, dependencies, or external dependencies.
- `chore`: Performs maintenance tasks that do not modify application behavior.
- `ci`: Changes continuous integration configuration, scripts, or workflows.

Requirements:

- Write commit messages in English.
- The optional `!` indicates a breaking change and must appear immediately before `:`.
- The commit body is optional and may provide additional context about the changes. Use `- ` bullets for multiple items.
- Do not add `Co-Authored-By`, AI attribution, generated-by notices, or other attribution trailers.
