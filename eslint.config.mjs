/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  {
    rules: {
      // `_`-prefixed names mark intentionally unused parameters.
      "no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // React Three Fiber components drive Three.js imperatively: uniforms are
    // advanced in useFrame and the camera from useThree is moved by design.
    // The React Compiler immutability rule can't model that, so it is off for
    // the 3D scene only — React UI code elsewhere keeps the rule.
    files: [
      "src/features/world/components/**/*.jsx",
      "src/features/world/explorer/building-interior.jsx",
      "src/features/world/explorer/displays.jsx",
    ],
    rules: { "react-hooks/immutability": "off" },
  },
  globalIgnores([".next/**", "out/**", "build/**"]),
]);

export default eslintConfig;
