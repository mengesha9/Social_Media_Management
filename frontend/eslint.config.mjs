// import globals from "globals"
// import pluginJs from "@eslint/js"
// import tseslint from "typescript-eslint"
// import pluginReact from "eslint-plugin-react"
// import eslintPluginUnicorn from "eslint-plugin-unicorn"
// import { FlatCompat } from "@eslint/eslintrc"
// import { fileURLToPath } from "url"
// import { dirname } from "path"

// const __filename = fileURLToPath(import.meta.url)
// const __dirname = dirname(__filename)

// const compat = new FlatCompat({
//   baseDirectory: __dirname,
// })

// /** @type {import('eslint').Linter.Config[]} */
// const eslintConfig = [
//   { ignores: [".next/**", "public/**", "next.config.js", "postcss.config.js"] },
//   { files: ["**/*.{js,mjs,cjs,ts,jsx,tsx}"] },
//   { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
//   pluginJs.configs.recommended,
//   ...tseslint.configs.recommended,
//   pluginReact.configs.flat.recommended,
//   eslintPluginUnicorn.configs["flat/recommended"],
//   ...compat.config({
//     extends: ["next"],
//     settings: {
//       next: {
//         rootDir: ".",
//       },
//     },
//   }),
//   ...compat.config({
//     extends: ["plugin:drizzle/all"],
//   }),
//   {
//     rules: {
//       "no-undef": "error",
//       "react/react-in-jsx-scope": "off",
//       "@typescript-eslint/no-unused-vars": [
//         "error", // or "error"
//         {
//           argsIgnorePattern: "^_",
//           varsIgnorePattern: "^_",
//           caughtErrorsIgnorePattern: "^_",
//         },
//       ],
//       "unicorn/prevent-abbreviations": "off",
//     },
//   },
//   {
//     files: ["**/*.{jsx,tsx}"],
//     rules: {
//       "no-console": "error",
//     },
//   },
// ]
// export default eslintConfig

import { dirname } from "path"
import { fileURLToPath } from "url"
import { FlatCompat } from "@eslint/eslintrc"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const compat = new FlatCompat({
  baseDirectory: __dirname,
})

const eslintConfig = [
  {
    ignores: ["app/brand-audit/**"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unsafe-declaration-merging": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "react/no-unescaped-entities": "warn",
      "prefer-const": "warn",
    },
  },
]

export default eslintConfig
