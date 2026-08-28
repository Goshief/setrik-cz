import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".codex-runtime/**",
    // OpenNext / Wrangler artifacts — linting them after `cf:build` is not useful.
    ".open-next/**",
    ".wrangler/**",
    "coverage/**",
    // Letáky Admin je samostatný projekt (`parser/leaflet-review-app`) — lintuj tam: `cd parser/leaflet-review-app && npm run lint`.
    "parser/**",
  ]),
]);

export default eslintConfig;
