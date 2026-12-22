import AsyncStorage from "@react-native-async-storage/async-storage";
import { guardar, guardarOuFalhar } from "./memoria";

const cheio = Object.assign(new Error("cheio"), { name: "QuotaExceededError" });
const gravacao = jest.mocked(AsyncStorage.setItem);

/** Posição e convite de instalar guardam sem esperar resposta: uma falha solta viraria erro na página. */
it("guardar só diz que não deu, mesmo sem espaço", async () => {
  gravacao.mockRejectedValueOnce(cheio).mockRejectedValueOnce(new Error("bloqueado"));
  await expect(guardar("chave", "valor")).resolves.toBe(false);
  await expect(guardar("chave", "valor")).resolves.toBe(false);
  await expect(guardar("chave", "valor")).resolves.toBe(true);
});

it("guardarOuFalhar conta que falta espaço, e só isso", async () => {
  gravacao.mockRejectedValueOnce(cheio).mockRejectedValueOnce(new Error("bloqueado"));
  await expect(guardarOuFalhar("chave", "valor")).rejects.toBe(cheio);
  await expect(guardarOuFalhar("chave", "valor")).resolves.toBe(false);
});
