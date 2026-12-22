const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

const proibir = (group, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ group, message }] }],
});

/** As setas apontam para dentro: app -> features -> compartilhado/infra -> dominio. */
module.exports = defineConfig([
  expo,
  { ignores: ["dist/*", ".expo/*", "docs/*"] },
  { files: ["**/*.{ts,tsx}"], rules: { "@typescript-eslint/no-explicit-any": "error" } },
  {
    files: ["app/**", "src/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXOpeningElement[name.name='Link']:has(> JSXAttribute[name.name='asChild']):has(> JSXAttribute[name.name='onPress'])",
          message:
            "Na web, o onPress do Link com asChild toma o lugar da navegação e a página recarrega. Ponha no filho.",
        },
      ],
    },
  },
  {
    files: ["src/dominio/**"],
    rules: proibir(
      [
        "react",
        "react-*",
        "expo",
        "expo-*",
        "@expo/*",
        "@react-native*/*",
        "@supabase/*",
        "@/features/*",
        "@/compartilhado/*",
        "@/infraestrutura/*",
        "**/features/**",
        "**/compartilhado/**",
        "**/infraestrutura/**",
      ],
      "O domínio é TypeScript puro: não conhece tela, plataforma nem banco.",
    ),
  },
  {
    files: ["src/compartilhado/**", "src/infraestrutura/**"],
    rules: proibir(
      ["@/features/*", "**/features/**"],
      "Compartilhado e infraestrutura não conhecem features.",
    ),
  },
  {
    files: ["src/features/**"],
    rules: proibir(
      ["@/features/*", "@supabase/*"],
      "Feature não importa outra feature (componha em app/) nem fala com o Supabase direto.",
    ),
  },
]);
