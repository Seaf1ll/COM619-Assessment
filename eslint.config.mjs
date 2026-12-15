import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";

export default defineConfig([
  {
    // Compiled, generated and installed code is not ours to lint.
    ignores: [
      "dist/**",
      "server/dist/**",
      "server/src/generated/**",
      "node_modules/**",
      "server/node_modules/**",
      "site-deploy/**",
      "coverage/**",
      "server/coverage/**",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      // Unused values are errors, unless the name starts with an underscore.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // Some request bodies are typed loosely. Warn about it, do not fail the build.
      "@typescript-eslint/no-explicit-any": "warn",
      // Prettier puts the [method] of request(app)[method](...) on a new line,
      // which this rule misreads. Prettier already handles that formatting.
      "no-unexpected-multiline": "off",
    },
  },
]);
