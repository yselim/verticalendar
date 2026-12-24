// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require("eslint/config")
const expoConfig = require("eslint-config-expo/flat")
const prettierConfig = require("eslint-config-prettier/flat")
const prettierPlugin = require("eslint-plugin-prettier")

module.exports = defineConfig([
  globalIgnores(["node_modules", "ios", "android", ".expo", "dist"]),
  expoConfig,
  prettierConfig,
  {
    files: ["**/*.{js,ts,tsx}"],
    plugins: { prettier: prettierPlugin },
    languageOptions: { globals: { __dirname: "readonly" } },
    rules: {
      "prettier/prettier": "error",
      // eslint
      "no-use-before-define": 0,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            // Prefer named exports from 'react' instead of importing `React`
            {
              name: "react",
              importNames: ["default"],
              message: "Import named exports from 'react' instead.",
            },
            {
              name: "react-native",
              importNames: ["SafeAreaView"],
              message: "Use the SafeAreaView from 'react-native-safe-area-context' instead.",
            },
            {
              name: "react-native",
              importNames: ["Text"],
              message: "Use the Text wrapper from '@/components/Text' (applies the app font).",
            },
          ],
        },
      ],
      // react
      "react/prop-types": 0,
      // eslint-config-standard overrides
      "comma-dangle": 0,
      "no-global-assign": 0,
      "quotes": 0,
      "space-before-function-paren": 0,
      // eslint-import
      "import/namespace": 0, // false positives for enums; TypeScript checks this
      "import/order": [
        "error",
        {
          "alphabetize": {
            order: "asc",
            caseInsensitive: true,
          },
          "newlines-between": "always",
          "groups": [
            ["builtin", "external"],
            "internal",
            "unknown",
            ["parent", "sibling"],
            "index",
          ],
          "distinctGroup": false,
          "pathGroups": [
            {
              pattern: "react",
              group: "external",
              position: "before",
            },
            {
              pattern: "react-native",
              group: "external",
              position: "before",
            },
            {
              pattern: "expo{,-*}",
              group: "external",
              position: "before",
            },
            {
              pattern: "@/**",
              group: "unknown",
              position: "after",
            },
          ],
          "pathGroupsExcludedImportTypes": ["react", "react-native", "expo", "expo-*"],
        },
      ],
      "import/newline-after-import": 1,
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/array-type": 0,
      "@typescript-eslint/ban-ts-comment": 0,
      "@typescript-eslint/no-explicit-any": 0,
      "@typescript-eslint/no-require-imports": 0,
      "@typescript-eslint/no-empty-object-type": 0,
    },
  },
])
