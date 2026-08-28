// Flat config (ESLint 10 dropped .eslintrc support). Same architecture-boundary
// rule the task brief specifies as `.eslintrc.cjs` — engine/ and store/ core
// files may not import from ui/, mcp/, or React.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  { ignores: ["dist/**", "coverage/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },
  {
    files: [
      "src/engine/**/*.ts",
      "src/store/reducer.ts",
      "src/store/actions.ts",
      "src/store/selectors.ts",
      "src/store/persist.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["**/ui/**", "**/mcp/**", "react", "react-dom"],
        },
      ],
    },
  },
  {
    // The WebMCP layer may import store/engine/data/types (and, for the two
    // React bridge files, `react` + `../store/StoreProvider`) — but never `ui/`.
    files: ["src/mcp/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["**/ui/**"] },
      ],
    },
  },
);
