import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "convex/_generated/**", "next-env.d.ts"] },
  ...nextVitals,
  ...nextTypescript,
  {
    rules: {
      // Quill Deltas are stored as untyped JSON.
      "@typescript-eslint/no-explicit-any": "off",
      // Used to read browser-only state (URL, storage) after hydration and to
      // reset dialogs when they open.
      "react-hooks/set-state-in-effect": "off",
    },
  },
];

export default config;
