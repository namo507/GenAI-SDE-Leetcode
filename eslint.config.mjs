import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // VS Code loads local extensions as CommonJS, so require() is the correct import form there.
    files: [".vscode/**/*.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  globalIgnores([".next/**", ".next-export/**", "out/**", "build/**", "phd-workspace/build/**", "macos/.build/**", "macos/.cache/**", ".fixtures-cache/**", "next-env.d.ts", "public/workers/**", "playwright-report/**", "test-results/**"]),
]);
