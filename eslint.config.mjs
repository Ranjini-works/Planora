import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // React Compiler advisory rules: reported as warnings; existing patterns (dialog form resets, icon lookups) are intentional.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/use-memo": "warn",
      "@next/next/no-location-assign-relative-destination": "off",
    },
  },
  globalIgnores([
    "mobile/**",
    "scripts/**",
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/sw.js",
    "android/**",
    "bloom-planner-kiro-master-prompt (1)/**",
  ]),
]);
