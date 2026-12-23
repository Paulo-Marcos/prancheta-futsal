// O que fica guardado num aparelho, em memória. `lotar` faz gravar falhar, por falta de espaço ou, com
// outro nome de erro, porque a navegação é privada.
const guardado = new Map();
let lotado = () => false;
let nomeDoErro;

function conferirEspaco(chave) {
  if (!lotado(chave)) return;
  throw Object.assign(new Error("cheio"), { name: nomeDoErro });
}

export default {
  getItem: async (chave) => guardado.get(chave) ?? null,
  async setItem(chave, valor) {
    conferirEspaco(chave);
    guardado.set(chave, valor);
  },
  removeItem: async (chave) => void guardado.delete(chave),
  getAllKeys: async () => [...guardado.keys()],
  multiGet: async (chaves) => chaves.map((chave) => [chave, guardado.get(chave) ?? null]),
  multiRemove: async (chaves) => chaves.forEach((chave) => guardado.delete(chave)),
  /** Só dos testes. */
  lotar(quais, nome = "QuotaExceededError") {
    lotado = quais;
    nomeDoErro = nome;
  },
  /** Mesmo sem espaço: o que já estava lá quando o aparelho lotou. */
  porDireto: (chave, valor) => void guardado.set(chave, valor),
  chaves: () => [...guardado.keys()].sort(),
};
