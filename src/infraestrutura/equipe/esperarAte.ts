/** Fica com `senao` se a espera passar do prazo. O que se esperava continua, sem ninguém olhando. */
export async function esperarAte<T, S>(espera: Promise<T>, ms: number, senao: S): Promise<T | S> {
  let prazo;
  const cansou = new Promise<S>((avisar) => {
    prazo = setTimeout(avisar, ms, senao);
  });
  try {
    return await Promise.race([espera, cansou]);
  } finally {
    clearTimeout(prazo);
  }
}
