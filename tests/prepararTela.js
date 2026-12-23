/* global jest, beforeAll */
// Dublês do que só existe no aparelho: armazenamento.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
require("react-native-reanimated").setUpTests();
// O Jest não sabe fazer `import()`: o pacote da equipe vem por `require`, e só quando alguém o pede,
// depois dos dublês de cada teste. Quem abre o app é que o liga; uma tela testada sozinha não passa por lá.
jest.mock("../src/features/levar/buscarDaEquipe", () => ({
  buscarDaEquipe: jest.fn(async () => require("../src/features/levar/daEquipe")),
}));
beforeAll(() => {
  const { ligarPacote } = require("../src/compartilhado/lugar/pacote");
  ligarPacote(require("../src/features/levar/buscarDaEquipe").buscarDaEquipe);
});
