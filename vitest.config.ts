import { svelte } from "@sveltejs/vite-plugin-svelte";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
        },
      },
      {
        plugins: [svelte({ configFile: false })],
        define: {
          __VUE_OPTIONS_API__: true,
          __VUE_PROD_DEVTOOLS__: false,
          __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
        },
        resolve: {
          alias: {
            "@core": `${import.meta.dirname}/packages/core/src`,
            "@meowsora/bloub-core": `${import.meta.dirname}/packages/core/src`,
          },
        },
        test: {
          name: "browser",
          include:
            process.platform === "linux"
              ? ["tests/{integration,visual}/**/*.test.ts"]
              : ["tests/integration/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
