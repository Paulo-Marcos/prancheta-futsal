import { readFileSync } from "node:fs";
import { sortearId } from "./registros";

const MIGRACAO = "supabase/migrations/20261221000300_taticas.sql";

/** O banco recusa id de outro formato: mudar o sorteio sem mudar a migração trancaria tudo do lado de fora. */
it("o id sorteado aqui é aceito pelo banco", () => {
  const [, formato] = /create domain prancheta\.id_do_aparelho[^']*'([^']+)'/.exec(
    readFileSync(MIGRACAO, "utf8"),
  )!;
  for (let vez = 0; vez < 200; vez++) {
    expect(sortearId()).toMatch(new RegExp(formato!));
  }
});
