import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

// `next lint` is gone in Next 16, so the rules it used to bundle are wired up
// here and run through the ESLint CLI instead.
const eslintConfig = [
  ...nextCoreWebVitals,
  {
    ignores: [".next/**", "node_modules/**"],
  },
];

export default eslintConfig;
