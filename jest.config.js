/** @type {import("jest").Config} */
module.exports = {
  // Domínio roda em Node puro: rápido, e quebra se alguém importar a plataforma.
  projects: [
    {
      displayName: "dominio",
      testEnvironment: "node",
      testMatch: ["<rootDir>/src/dominio/**/*.test.ts"],
      transform: { "\\.ts$": ["babel-jest", { presets: ["babel-preset-expo"] }] },
    },
  ],
};
