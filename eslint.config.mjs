// Next.js recommended lint rules, including accessibility checks (jsx-a11y via core-web-vitals).
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

export default [
  // Build output and dependencies are not our source.
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "no-console": ["error", { allow: ["warn", "error"] }],
      "react/no-danger": "error",
    },
  },
  { files: ["src/components/JsonLd.tsx"], rules: { "react/no-danger": "off" } },
  { files: ["scripts/**"], rules: { "no-console": "off" } },
  // Tests poke at loosely typed results (redacted logs, Mongo filters).
  { files: ["tests/**"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
];
