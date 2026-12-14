import { config as reactConfig } from "@repo/eslint-config/react-internal";
import { globalIgnores } from "eslint/config";

const noEffects = {
  name: "react",
  importNames: ["useEffect", "useLayoutEffect", "useInsertionEffect"],
  message:
    "No effects in apps/web. Load data in route loaders (ensureQueryData) + useSuspenseQuery, " +
    "react in event handlers / mutation callbacks, subscribe with useSyncExternalStore, derive " +
    "values during render.",
};

export default [
  ...reactConfig,
  globalIgnores([".output/**", ".nitro/**", ".tanstack/**", "dist/**", ".next/**", "src/routeTree.gen.ts"]),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { paths: [noEffects] }],
      // Also catches `React.useEffect(...)`.
      "no-restricted-properties": [
        "error",
        { object: "React", property: "useEffect", message: noEffects.message },
        { object: "React", property: "useLayoutEffect", message: noEffects.message },
        { object: "React", property: "useInsertionEffect", message: noEffects.message },
      ],
      "no-console": "error",
    },
  },
  {
    // Server env is read per request at runtime, never baked into the build output, so it is
    // not part of turbo's build hash (same as apps/api).
    files: ["src/config/env.ts"],
    rules: { "turbo/no-undeclared-env-vars": "off" },
  },
];
