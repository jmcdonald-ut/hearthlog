import { defineConfig } from "eslint/config"
import js from "@eslint/js"
import tseslint from "typescript-eslint"
import boundaries from "eslint-plugin-boundaries"
import prettier from "eslint-config-prettier"

export default defineConfig([
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    plugins: {
      boundaries,
    },
    settings: {
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
      "boundaries/elements": [
        { type: "command", pattern: "src/commands/*", mode: "folder" },
        { type: "parser", pattern: "src/parser", mode: "folder" },
        { type: "sessions", pattern: "src/sessions", mode: "folder" },
        { type: "formatter", pattern: "src/formatter", mode: "folder" },
        { type: "tail", pattern: "src/tail", mode: "folder" },
        { type: "assess", pattern: "src/assess", mode: "folder" },
        { type: "shared", pattern: "src/*", mode: "file" },
      ],
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          prefer: "type-imports",
        },
      ],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "boundaries/element-types": [
        "error",
        {
          default: "allow",
          rules: [
            {
              from: ["command"],
              disallow: ["command"],
              message:
                "Commands cannot import from other commands. Move shared code to src/ or a subdirectory of src/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.test.ts"],
    rules: {
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/await-thenable": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/only-throw-error": "off",
    },
  },
  prettier,
  {
    ignores: ["build/", "coverage/"],
  },
])
