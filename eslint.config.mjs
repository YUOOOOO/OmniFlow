import js from "@eslint/js";
import ts from "typescript-eslint";
export default [
  { ignores: ["**/out/**", ".alma-snapshots/**"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ["packages/core/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "react*",
            "electron*",
            "@xyflow/*",
            "node:*",
            "@omniflow/*",
          ],
        },
      ],
    },
  },
  {
    files: ["apps/desktop/src/renderer/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["electron*", "node:*", "**/main/**"] },
      ],
    },
  },
];
