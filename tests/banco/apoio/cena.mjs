// Duas equipes completas. Tudo que uma tem a outra também tem, para o isolamento ser
// testado contra dados que existem.

let proxima = 0;

/** Entra pela primeira vez: o perfil quem cria é o gatilho. */
export async function cadastrar(sessoes, nome) {
  const [{ id }] = await sessoes.admin(
    `insert into auth.users (email, raw_user_meta_data)
     values ($1, jsonb_build_object('full_name', $2::text)) returning id`,
    [`pessoa${++proxima}@exemplo.test`, nome],
  );
  return { id, ...sessoes.como(id) };
}

async function montarEquipe(sessoes, nome) {
  const dono = await cadastrar(sessoes, `Dono ${nome}`);
  const equipe = (await dono.pedir("select prancheta.criar_equipe($1) as id", [nome])).linhas[0].id;

  async function entrar(papel, apelido) {
    const pessoa = await cadastrar(sessoes, `${apelido} ${nome}`);
    await sessoes.admin(
      "insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, $3)",
      [equipe, pessoa.id, papel],
    );
    return pessoa;
  }

  return {
    id: equipe,
    dono,
    editor: await entrar("editor", "Editor"),
    atleta: await entrar("atleta", "Atleta"),
    colega: await entrar("atleta", "Colega"),
  };
}

export async function montarCena(sessoes) {
  const azul = await montarEquipe(sessoes, "Azul");
  const verde = await montarEquipe(sessoes, "Verde");
  return {
    ...sessoes,
    azul,
    verde,
    dono: azul.dono,
    editor: azul.editor,
    atleta: azul.atleta,
    colega: azul.colega,
    estranho: verde.dono,
  };
}
