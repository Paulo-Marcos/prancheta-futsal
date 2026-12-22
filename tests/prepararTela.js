/* global jest */
// Dublês do que só existe no aparelho: armazenamento.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
require("react-native-reanimated").setUpTests();
