/** @type {import("jest").Config} */
module.exports = {
  projects: [
    {
      // Domínio roda em Node puro: rápido, e quebra se alguém importar a plataforma.
      displayName: "dominio",
      testEnvironment: "node",
      testMatch: ["<rootDir>/src/dominio/**/*.test.ts"],
      transform: { "\\.ts$": ["babel-jest", { presets: ["babel-preset-expo"] }] },
    },
    {
      displayName: "tela",
      preset: "jest-expo",
      resolver: "react-native-reanimated/jest/resolver",
      testMatch: [
        "<rootDir>/src/{compartilhado,features,infraestrutura}/**/*.test.{ts,tsx}",
        // As rotas de `app/` se testam de fora: lá dentro, todo arquivo vira endereço.
        "<rootDir>/tests/rotas/**/*.test.tsx",
      ],
      setupFilesAfterEnv: ["<rootDir>/tests/prepararTela.js"],
    },
  ],
};
