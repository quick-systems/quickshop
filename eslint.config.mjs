import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

// `next lint` is gone in Next 16, so its rules run through the ESLint CLI.
const eslintConfig = [
  ...nextCoreWebVitals,
  {
    ignores: [".next/**", "node_modules/**"],
  },
];

export default eslintConfig;
