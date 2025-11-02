// eslint.config.mjs
import path from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

import tsPlugin from "@typescript-eslint/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import unusedImports from "eslint-plugin-unused-imports";
import importPlugin from "eslint-plugin-import";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({ baseDirectory: __dirname });

const config = [
  // Next.js + TypeScript presetleri
  ...compat.extends("next/core-web-vitals", "next/typescript"),

  // Ortak kurallar (Flat style)
  {
    files: ["**/*.{ts,tsx,js,jsx}"],
    plugins: {
      "@typescript-eslint": tsPlugin,
      "react-hooks": reactHooks,
      "unused-imports": unusedImports,
      "import": importPlugin,
    },
    rules: {
      // ——— Build’i gerçekten etkileyenler ———
      "react-hooks/rules-of-hooks": "error",
      "@next/next/no-html-link-for-pages": "error",

      // ——— Uyarıya çekilenler (temizlik turunda düzelteceğiz) ———
      "@typescript-eslint/no-explicit-any": "warn",
      "@next/next/no-img-element": "warn",
      "react/no-unescaped-entities": "warn",
      "import/order": ["warn", { "newlines-between": "always", "alphabetize": { "order": "asc" } }],

      // Eksik plugin uyarısı veren kuralı kapat
      "no-instanceof/no-instanceof": "off",

      // Faydalı sıkılaştırmalar
      "unused-imports/no-unused-imports": "error",
      "prefer-const": "error",
    },
  },

  // Ignore'lar
  {
    ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts"],
  },

  // ——— OVERRIDES: Node/Tooling dosyaları ———

  // 1) Supabase Edge Functions: "@ts-nocheck" yasağını kapat
  {
    files: ["supabase/functions/**/index.ts", "supabase/functions/**/*.ts"],
    rules: {
      "@typescript-eslint/ban-ts-comment": "off",
    },
  },

  // 2) Tailwind config: Node ortamı → require() serbest
  {
    files: ["tailwind.config.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "import/no-anonymous-default-export": "off",
    },
  },
];

export default config;
