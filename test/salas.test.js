import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { iniciar } from '../server.js';
import { JOGOS } from '../games/index.js';
import { PREMIOS } from '../public/caras.js';
import { Bot, montarSala } from './bots.js';

const com = async (fn, tempos) => {
  const srv = await iniciar({ tempos });
  try { await fn(srv); } finally { await srv.parar(); }
};

describe('salas', { concurrency: true }, () => {
  test('sala aberta aparece pra quem tá no início, e a nona pessoa não entra', () => com(async ({ porta }) => {
    const nono = await new Bot(`ws://localhost:${porta}`, 'Nono').conectar();
    const { codigo } = await montarSala(porta, 8);
    await nono.ate((e) => e.salas?.[0]?.gente === 8);
    assert.equal(nono.estado.salas[0].codigo, codigo);
    nono.enviar({ t: 'entrar', codigo, nome: 'Nono' });
    await nono.ate(() => nono.erros.length);
    assert.match(nono.erros[0], /já tem 8/);
  }));

  test('código em minúscula entra, código errado avisa, nome repetido ganha número', () => com(async ({ porta }) => {
    const { codigo, url } = await montarSala(porta, 1);
    const b = await new Bot(url, 'x').conectar();
    b.enviar({ t: 'entrar', codigo: 'AAAA', nome: 'x' });
    await b.ate(() => b.erros.length);
    b.enviar({ t: 'entrar', codigo: codigo.toLowerCase(), nome: 'bot1' });
    const e = await b.ate((s) => s.t === 'sala');
    assert.equal(e.jogadores.find((j) => j.id === e.eu).nome, 'bot1 2');
  }));

  test('quem cai e volta mantém lugar e pontos', () => com(async ({ porta }) => {
    const { bots } = await montarSala(porta, 3);
    const id = bots[1].estado.eu;
    bots[1].cair();
    await bots[0].ate((e) => e.jogadores.some((j) => j.id === id && !j.on));
    bots[1].estado = null;
    await bots[1].conectar();
    await bots[1].ate((e) => e.t === 'sala' && e.eu === id);
    await bots[0].ate((e) => e.jogadores.every((j) => j.on));
  }));

  test('dono que some passa o comando, e depois sai da sala', () => com(async ({ porta }) => {
    const { bots } = await montarSala(porta, 3);
    bots[0].cair();
    await bots[1].ate((e) => e.dono === bots[1].estado.eu);
    await bots[1].ate((e) => e.jogadores.length === 2);
  }, { trocarDono: 100, removerSumido: 300 }));

  test('só o dono começa, e falta de gente é avisada', () => com(async ({ porta }) => {
    const { bots } = await montarSala(porta, 2);
    bots[1].enviar({ t: 'comecar', jogo: 'bomba' });
    await bots[1].ate(() => bots[1].erros.length);
    bots[0].enviar({ t: 'comecar', jogo: 'impostor' });
    await bots[0].ate(() => /pelo menos 3/.test(bots[0].erros[0]));
    assert.equal(bots[0].estado.fase, 'lobby');
  }));

  test('quem chega no meio espera a próxima; sala vazia some', () => com(async ({ porta }) => {
    const { bots, codigo, url } = await montarSala(porta, 2);
    bots[0].enviar({ t: 'comecar', jogo: 'sumo' });
    await bots[0].ate((e) => e.fase === 'jogo');
    const novo = await new Bot(url, 'Novo').conectar();
    novo.enviar({ t: 'entrar', codigo, nome: 'Novo' });
    await novo.ate((e) => e.jogo?.dentro === false);
    for (const b of [...bots, novo]) b.enviar({ t: 'sair' });
    await novo.ate((e) => e.t === 'inicio' && !e.salas.length);
  }));

  const todos = Object.keys(JOGOS);
  for (const n of [0, 1, 2, 3, 4]) {
  const parte = todos.filter((_, i) => i % 5 === n);
  test(`sozinho com bots dá pra jogar ${parte.join(', ')}, e a sala some quando a pessoa sai`, () => com(async ({ porta }) => {
    const { bots: [eu] } = await montarSala(porta, 1);
    eu.enviar({ t: 'comecar', jogo: 'bomba' });
    await eu.ate(() => eu.erros.length);
    eu.enviar({ t: 'bots' });
    await eu.ate((e) => e.jogadores.filter((j) => j.bot).length === 3);
    eu.jogar();
    let rodada = 0;
    for (const jogo of parte) {
      eu.enviar({ t: 'comecar', jogo });
      rodada++;
      const fim = await eu.ate((e) => e.fase === 'fim' && e.rodada === rodada, 40_000);
      assert.equal(fim.resultado.jogo, jogo);
      assert.doesNotMatch(fim.resultado.titulo, /Deu ruim|Ninguém pontuou/);
    }
    eu.enviar({ t: 'sair' });
    await eu.ate((e) => e.t === 'inicio' && !e.salas.length);
  }, { velocidade: 60 }));
  }

  test('campeonato: soma os pontos, passa sozinho pro próximo e coroa alguém', () => com(async ({ porta }) => {
    const { bots } = await montarSala(porta, 3);
    bots.forEach((b) => b.jogar());
    bots[1].enviar({ t: 'serie', id: 'porrada' });
    await bots[1].ate(() => bots[1].erros.length);
    bots[0].enviar({ t: 'serie', jogos: ['jokenpo', 'racha', '__proto__', 7, 'jokenpo'] });
    const primeiro = await bots[0].ate((e) => e.fase === 'fim' && e.rodada === 1, 30_000);
    assert.deepEqual([primeiro.resultado.serie.numero, primeiro.resultado.serie.total, primeiro.resultado.serie.proximo], [1, 3, 'racha']);
    bots[0].enviar({ t: 'proximo', rodada: 1 });
    bots[0].enviar({ t: 'proximo', rodada: 1 }); // toque repetido não pula o seguinte
    const fim = await bots[0].ate((e) => e.fase === 'fim' && e.rodada === 3, 30_000);
    const { serie } = fim.resultado;
    assert.equal(serie.proximo, null);
    assert.ok(serie.campeoes.length);
    for (const j of fim.jogadores) assert.equal(serie.pontos[j.id] ?? 0, j.pts);
    assert.equal(fim.serie, null);
  }, { velocidade: 60 }));

  test('seleção pronta sorteia jogo dos tipos certos, e parar no meio encerra', () => com(async ({ porta }) => {
    const { bots } = await montarSala(porta, 4);
    bots[0].enviar({ t: 'serie', id: 'porrada' });
    const e = await bots[0].ate((s) => s.jogo);
    assert.equal(JOGOS[e.jogo.id].tipo, 'arena');
    assert.deepEqual(e.serie, { nome: 'Porradaria', numero: 1, total: 5 });
    bots[0].enviar({ t: 'lobby' });
    await bots[0].ate((s) => s.fase === 'lobby' && s.serie === null);
  }));

  test('direto: emenda um jogo no outro sem ninguém tocar, varia o tipo, e parar mostra quem ganhou', () => com(async ({ porta }) => {
    const { bots } = await montarSala(porta, 4);
    bots.forEach((b) => b.jogar());
    bots[1].enviar({ t: 'direto' });
    await bots[1].ate(() => bots[1].erros.length);
    bots[0].enviar({ t: 'direto', tipos: ['treta', 'arena', 'x'] });
    await bots[0].ate((e) => e.fase === 'jogo' && e.rodada === 5, 60_000);
    const jogados = new Map(bots[0].historico.filter((e) => e.jogo).map((e) => [e.rodada, e.jogo.id]));
    const ids = [...jogados.values()];
    assert.equal(new Set(ids).size, ids.length);
    ids.forEach((id, i) => { if (i) assert.notEqual(JOGOS[id].tipo, JOGOS[ids[i - 1]].tipo); });
    assert.equal(bots[0].estado.serie.total, null);
    // Pular não conta como jogado e já cai no próximo.
    bots[0].enviar({ t: 'proximo', rodada: 5 });
    await bots[0].ate((e) => e.rodada === 6 && e.fase === 'jogo');
    bots[0].enviar({ t: 'lobby' });
    const fim = await bots[0].ate((e) => e.fase === 'fim' && e.resultado.serie.campeoes);
    assert.ok(fim.resultado.serie.campeoes.length);
    assert.equal(fim.serie, null);
    bots[0].enviar({ t: 'lobby' });
    await bots[0].ate((e) => e.fase === 'lobby');
  }, { velocidade: 60 }));

  test('direto: a fila nunca acaba, e jogo de falar não cai quando só tem bot', () => com(async ({ porta, hub }) => {
    const { bots, codigo } = await montarSala(porta, 1);
    bots[0].enviar({ t: 'bots' });
    await bots[0].ate((e) => e.jogadores.length === 4);
    const sala = hub.salas.get(codigo);
    const fila = sala.sortearFila([]);
    for (const id of ['mimica', 'sintonia', 'impostor']) assert.ok(!fila.includes(id));
    sala.serie = { sempre: true, tipos: ['palavra'], jogos: ['bomba'], i: 0 };
    sala.encherFila();
    assert.ok(sala.serie.jogos.length > 1 && sala.serie.jogos[1] !== 'bomba');
    sala.serie = null;
  }));

  test('caixas: cobra, entrega, guarda, e peça que não saiu não veste', () => com(async ({ porta, hub }) => {
    const a = await new Bot(`ws://localhost:${porta}`, 'a').conectar();
    const cara = { cabelo: PREMIOS.find((p) => p.parte === 'cabelo').n, cor: PREMIOS.find((p) => p.parte === 'cor').n };
    a.enviar({ t: 'salvar', personagem: { nome: 'Divo', ...cara, moedas: 9e9, itens: PREMIOS.map((p) => p.id) } });
    await a.ate((e) => e.galera?.length);
    const nu = a.estado.galera[0];
    assert.deepEqual([nu.cabelo, nu.cor, nu.moedas, nu.itens], [0, 0, 60, []]);
    for (const m of [{ caixa: 'boteco', nome: 'Ninguém' }, { caixa: 'constructor', nome: 'Divo' }, { caixa: 'patrao', nome: 'Divo' }]) a.enviar({ t: 'caixa', ...m });
    await a.ate(() => a.erros.length === 3);
    assert.match(a.erros[2], /Faltam 30 moedas/);
    a.enviar({ t: 'caixa', caixa: 'boteco', nome: 'Divo' });
    await a.ate((e) => e.galera[0].itens.length === 1);
    assert.equal(a.estado.galera[0].moedas, 30);
    const [parte, n] = a.estado.galera[0].itens[0].split(':');
    a.enviar({ t: 'salvar', antes: 'Divo', personagem: { nome: 'Divo', [parte]: Number(n) } });
    await a.ate((e) => e.galera[0][parte] === Number(n));
    assert.equal(a.estado.galera[0].moedas, 30);

    hub.galera.mudar('Divo', { moedas: 90_000 });
    for (let i = 0; i < 300; i++) hub.galera.abrirCaixa('Divo', 'patrao');
    const p = hub.galera.achar('Divo');
    assert.equal(new Set(p.itens).size, p.itens.length);
    assert.ok(p.itens.every((id) => PREMIOS.some((x) => x.id === id)) && p.itens.length > 20);
    assert.ok(p.moedas > 0 && p.moedas < 90_000);
  }));

  test('jogar rende moeda pra quem tem personagem, e bolso alheio não aparece', () => com(async ({ porta }) => {
    const { bots: [a, b], codigo, url } = await montarSala(porta, 2);
    const c = await new Bot(url, 'c').conectar();
    c.enviar({ t: 'entrar', codigo, nome: 'Rica', personagem: { nome: 'Rica', moedas: 5_000 } });
    await c.ate((e) => e.bolso?.moedas === 60);
    [a, b, c].forEach((x) => x.jogar());
    a.enviar({ t: 'comecar', jogo: 'jokenpo' });
    const e = await c.ate((s) => s.fase === 'fim', 30_000);
    assert.equal(e.bolso.moedas, 60 + e.resultado.moedas[e.eu]);
    assert.ok(e.resultado.moedas[e.eu] >= 6);
    const visto = a.estado.jogadores.find((j) => j.nome === 'Rica').cara;
    assert.ok(!('moedas' in visto) && !('itens' in visto));
  }, { velocidade: 60 }));

  test('gente de verdade entra no lugar de um bot, e bot nunca vira chefe', () => com(async ({ porta }) => {
    const { bots, codigo, url } = await montarSala(porta, 2);
    bots[0].enviar({ t: 'bots' });
    bots[0].enviar({ t: 'bots' });
    await bots[0].ate((e) => e.jogadores.length === 8);
    const novo = await new Bot(url, 'Novo').conectar();
    novo.enviar({ t: 'entrar', codigo, nome: 'Novo' });
    await novo.ate((e) => e.t === 'sala' && e.jogadores.length === 8 && e.jogadores.filter((j) => j.bot).length === 5);
    bots[0].enviar({ t: 'sair' });
    await bots[1].ate((e) => e.dono === bots[1].estado.eu);
    bots[1].enviar({ t: 'bots', tirar: true });
    await bots[1].ate((e) => e.jogadores.length === 2);
  }));

  test('personagem: fica no arquivo, entra na sala, muda no lobby e sobrevive a reiniciar', async () => {
    const pasta = await mkdtemp(path.join(tmpdir(), 'tcptf-'));
    const arquivoGalera = path.join(pasta, 'galera.json');
    const ligar = () => iniciar({ arquivoGalera });
    let srv = await ligar();
    try {
      const url = () => `ws://localhost:${srv.porta}`;
      const a = await new Bot(url(), 'a').conectar();
      const b = await new Bot(url(), 'b').conectar();
      a.enviar({ t: 'salvar', personagem: { nome: '  Yasmin ', frase: 'chora', olhos: 3, boca: 999, cor: 2, lixo: 'x' } });
      await b.ate((e) => e.galera.length === 1);
      assert.deepEqual(b.estado.galera[0], { nome: 'Yasmin', frase: 'chora', cabelo: 0, tintura: 0, olhos: 3, boca: 0, extra: 0, cor: 2, estampa: 0, moedas: 60, itens: [] });
      b.enviar({ t: 'salvar', personagem: { nome: 'yasmin' } });
      await b.ate(() => /Já tem Yasmin/.test(b.erros[0]));
      b.enviar({ t: 'salvar', personagem: { nome: ' ' } });
      await b.ate(() => b.erros.length === 2);

      a.enviar({ t: 'criar', nome: 'YASMIN' });
      const { codigo } = await a.ate((e) => e.t === 'sala' && e.jogadores[0].nome === 'Yasmin' && e.jogadores[0].cara.olhos === 3);
      a.enviar({ t: 'salvar', antes: 'Yasmin', personagem: { nome: 'Yas', olhos: 4 } });
      await a.ate((e) => e.jogadores[0].nome === 'Yas' && e.jogadores[0].cara.olhos === 4);
      // Quem só tem a cópia do celular volta pro arquivo ao entrar.
      b.enviar({ t: 'entrar', codigo, nome: 'Divo', personagem: { nome: 'Divo', cor: 1 } });
      await b.ate((e) => e.t === 'sala' && e.jogadores[1].cara.cor === 1);

      await srv.parar();
      srv = await ligar();
      const c = await new Bot(url(), 'c').conectar();
      assert.deepEqual(c.estado.galera.map((p) => p.nome), ['Yas', 'Divo']);
      c.enviar({ t: 'apagar', nome: 'divo' });
      await c.ate((e) => e.galera.length === 1);

      await srv.parar();
      await writeFile(arquivoGalera, '[{"nome": "Yas",]');
      const { error } = console;
      console.error = () => {};
      try { srv = await ligar(); } finally { console.error = error; }
      assert.deepEqual(srv.hub.galera.lista, []);
      assert.match(await readFile(`${arquivoGalera}.quebrado`, 'utf8'), /Yas/);
    } finally {
      await srv.parar();
      await rm(pasta, { recursive: true });
    }
  });

  test('mensagem estranha não derruba o servidor', () => com(async ({ porta }) => {
    const { bots } = await montarSala(porta, 2);
    bots[1].ws.send('lixo');
    bots[1].ws.send('null');
    for (const m of [{}, { t: 'acao' }, { t: 'direto', tipos: {} }, { t: 'proximo' }, { t: 'comecar', jogo: '__proto__' }, { t: 'entrar', codigo: {} }, { t: 'salvar' }, { t: 'salvar', personagem: [], antes: {} }, { t: 'apagar' }]) bots[1].enviar(m);
    bots[0].enviar({ t: 'comecar', jogo: 'constructor' });
    await bots[0].ate(() => bots[0].erros.length);
    const r = await fetch(`http://localhost:${porta}/..%2fserver.js`);
    assert.equal(r.status, 404);
    assert.equal((await fetch(`http://localhost:${porta}/`)).status, 200);
  }));
});
