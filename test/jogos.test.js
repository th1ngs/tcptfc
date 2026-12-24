import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar } from '../server.js';
import { DICIONARIO } from '../games/bomba.js';
import { SILABAS } from '../data/bomba.js';
import { CATEGORIAS } from '../data/impostor.js';
import { PERGUNTAS as FATOS } from '../data/blefe.js';
import { DE_BOT, PALAVRAS } from '../data/rabisco.js';
import { montarSala } from './bots.js';

async function comSala(quantos, fn, velocidade = 40, explicar = false) {
  const srv = await iniciar({ tempos: { velocidade, explicar } });
  try { await fn(await montarSala(srv.porta, quantos), srv); } finally { await srv.parar(); }
}

describe('jogos', { concurrency: true }, () => {
  for (const [jogo, min] of [['impostor', 3], ['blefe', 3], ['rabisco', 2], ['guerra', 2], ['provavel', 3], ['bomba', 2], ['reflexo', 2]]) {
    for (const quantos of [min, 8]) {
      test(`${jogo} com ${quantos} pessoas vai até o fim, sozinho e emendando`, () => comSala(quantos, async ({ bots }) => {
        bots.forEach((b) => b.jogar());
        for (const rodada of [1, 2]) {
          bots[0].enviar(rodada === 1 ? { t: 'comecar', jogo } : { t: 'serie', jogos: [jogo] });
          const finais = await Promise.all(bots.map((b) => b.ate((e) => e.fase === 'fim' && e.rodada === rodada)));
          const { resultado } = finais[0];
          assert.equal(resultado.jogo, jogo);
          assert.ok(resultado.titulo);
          assert.doesNotMatch(resultado.titulo + resultado.detalhe, /undefined|NaN|Quem saiu|Deu ruim/);
          assert.ok(Object.values(resultado.ganhos).every((p) => p >= 0 && p <= 3));
          for (const f of finais) assert.deepEqual(f.resultado, resultado);
        }
        assert.ok(bots[0].estado.jogadores.some((j) => j.pts > 0));
        // Emendando jogos a vinheta aparece sempre.
        const comRegras = new Set(bots[0].historico.filter((e) => e.jogo?.fase === 'regras').map((e) => e.rodada));
        assert.deepEqual([...comRegras], [1, 2]);
      }, jogo === 'rabisco' ? 100 : 40, true));
    }
    test(`${jogo} termina mesmo com todo mundo parado`, () => comSala(4, async ({ bots }) => {
      bots[0].enviar({ t: 'comecar', jogo });
      await bots[0].ate((e) => e.fase === 'fim');
    }, 100));
    test(`${jogo} aguenta gente saindo no meio`, () => comSala(5, async ({ bots }) => {
      bots[0].enviar({ t: 'comecar', jogo });
      await bots[0].ate((e) => e.fase === 'jogo');
      bots.slice(0, 2).forEach((b) => b.jogar());
      bots[4].enviar({ t: 'sair' });
      await bots[0].ate((e) => e.jogadores.length === 4);
      bots[3].cair();
      await bots[0].ate((e) => e.fase === 'fim');
      assert.doesNotMatch(bots[0].estado.resultado.titulo, /Deu ruim/);
    }, 100));
  }

  test('impostor: ninguém recebe o segredo dos outros', () => comSala(5, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'impostor' });
    const vistas = (await Promise.all(bots.map((b) => b.ate((e) => e.jogo)))).map((e) => e.jogo);
    const impostores = vistas.filter((v) => v.souImpostor);
    assert.equal(impostores.length, 1);
    assert.equal(impostores[0].palavra, null);
    const palavra = vistas.find((v) => !v.souImpostor).palavra;
    assert.ok(palavra);
    assert.ok(!JSON.stringify(impostores[0]).includes(palavra));
    for (const v of vistas) assert.equal(v.chutador, null);
  }));

  test('impostor: votado por todos pode chutar e se salvar', () => comSala(4, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'impostor' });
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo)));
    const imp = bots.find((b) => b.estado.jogo.souImpostor);
    const outros = bots.filter((b) => b !== imp);
    const { palavra } = outros[0].estado.jogo;
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo.fase === 'rodada')));
    // Maioria pediu: pula as rodadas que faltam.
    bots.slice(0, 3).forEach((b) => b.agir('votar'));
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo.fase === 'voto')));
    outros.forEach((b) => b.agir('voto', { alvo: imp.estado.eu }));
    imp.agir('voto', { alvo: outros[0].estado.eu });
    await imp.ate((e) => e.jogo.fase === 'chute');
    assert.ok(imp.estado.jogo.opcoes.includes(palavra));
    await outros[0].ate((e) => e.jogo.fase === 'chute');
    assert.deepEqual(outros[0].estado.jogo.opcoes, []);
    imp.agir('chute', { alvo: palavra });
    const fim = await imp.ate((e) => e.fase === 'fim');
    assert.equal(fim.resultado.ganhos[imp.estado.eu], 2);
  }, 1));

  test('impostor: uma rodada pra cada um perguntar, e só quem tá na vez passa', () => comSala(8, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'impostor' });
    const vezes = new Set();
    for (let n = 1; n <= 8; n++) {
      await Promise.all(bots.map((b) => b.ate((e) => e.jogo.fase === 'rodada' && e.jogo.numero === n)));
      const { vez, total } = bots[0].estado.jogo;
      assert.equal(total, 8);
      vezes.add(vez);
      bots.find((b) => b.estado.eu !== vez).agir('proximo');
      await new Promise((ok) => setTimeout(ok, 30));
      assert.equal(bots[0].estado.jogo.numero, n);
      bots.find((b) => b.estado.eu === vez).agir('proximo');
    }
    await bots[0].ate((e) => e.jogo.fase === 'voto');
    assert.equal(vezes.size, 8);
  }, 10));

  test('impostor: cada rodada dura 30 segundos se ninguém passar', () => comSala(3, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'impostor' });
    await bots[0].ate((e) => e.jogo.numero === 1 && e.jogo.fase === 'rodada');
    const t = performance.now();
    await bots[0].ate((e) => e.jogo.numero === 2);
    const s = ((performance.now() - t) * 20) / 1000;
    assert.ok(s > 28 && s < 34, String(s));
  }, 20));

  test('impostor: se quem tá na vez cai ou sai, a rodada passa pro próximo', () => comSala(6, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'impostor' });
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo.fase === 'rodada')));
    const imp = bots.find((b) => b.estado.jogo.souImpostor);
    const vez1 = bots.find((b) => b.estado.eu === imp.estado.jogo.vez);
    if (vez1 === imp) return imp.cair(), void await bots.find((b) => b !== imp).ate((e) => e.jogo.vez !== imp.estado.eu);
    vez1.enviar({ t: 'sair' });
    await imp.ate((e) => e.jogo.vez && e.jogo.vez !== vez1.estado.eu && e.jogadores.length === 5);
    assert.equal(imp.estado.jogo.fase, 'rodada');
  }, 1));

  test('bomba: recusa palavra errada e passa com a certa', () => comSala(2, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'bomba' });
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo)));
    const { silaba, vez } = bots[0].estado.jogo;
    const eu = bots.find((b) => b.estado.eu === vez);
    const outro = bots.find((b) => b !== eu);
    outro.agir('palavra', { texto: [...DICIONARIO].find((p) => p.includes(silaba) && p.length > 4) });
    eu.agir('palavra', { texto: 'zzzz' });
    await eu.ate((e) => /Tem que ter/.test(e.jogo.aviso));
    eu.agir('palavra', { texto: `${silaba}qzx` });
    await eu.ate((e) => /Não conheço/.test(e.jogo.aviso));
    assert.equal(eu.estado.jogo.vez, vez);
    eu.agir('palavra', { texto: [...DICIONARIO].find((p) => p.includes(silaba) && p.length > 4).toUpperCase() });
    await eu.ate((e) => e.jogo.vez === outro.estado.eu);
  }, 1));

  test('reflexo: tocar antes queima', () => comSala(2, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'reflexo' });
    await bots[0].ate((e) => e.jogo);
    bots[0].agir('toque', { ms: 0, numero: 1 });
    await bots[0].ate((e) => e.jogo.meu === 'queimou');
  }, 1));

  test('blefe: a verdade não vaza, não vale escrever a certa e os pontos fecham', () => comSala(3, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'blefe' });
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo)));
    const [, verdade] = FATOS.find(([frase]) => frase === bots[0].estado.jogo.frase);
    bots[0].agir('mentira', { texto: `Um ${verdade.toUpperCase()}. ` });
    await bots[0].ate((e) => /verdadeira/.test(e.jogo.aviso));
    assert.equal(bots[1].estado.jogo.aviso, null);
    bots[0].agir('mentira', { texto: 'Mentira  Um.' });
    bots[1].agir('mentira', { texto: 'mentira um' });
    bots[2].agir('mentira', { texto: 'outra' });
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo.fase === 'voto')));
    for (const b of bots) {
      assert.equal(b.estado.jogo.opcoes.length, 4);
      for (const o of b.estado.jogo.opcoes) assert.deepEqual(Object.keys(o), ['texto', 'minha']);
      assert.equal(b.estado.jogo.opcoes.filter((o) => o.minha).length, 1);
    }
    const onde = (texto) => bots[0].estado.jogo.opcoes.findIndex((o) => o.texto === texto);
    bots[0].agir('voto', { n: onde('mentira um') }); // a própria não vale
    bots[0].agir('voto', { n: onde(verdade) });
    bots[1].agir('voto', { n: onde('outra') });
    bots[2].agir('voto', { n: onde('mentira um') });
    const { jogo } = await bots[0].ate((e) => e.jogo.fase === 'revela');
    const [a, b, c] = bots.map((x) => x.estado.eu);
    assert.deepEqual(jogo.ganhos, { [a]: 3, [b]: 1, [c]: 1 });
  }, 1));

  test('rabisco: só quem desenha vê a palavra, riscos chegam e o quase é particular', () => comSala(3, async ({ bots }) => {
    const chegou = new Map(bots.map((b) => [b, []]));
    for (const b of bots) b.ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'risco' || m.t === 'desenho') chegou.get(b).push(m); });
    const ate = async (teste) => { for (let i = 0; i < 200 && !teste(); i++) await new Promise((ok) => setTimeout(ok, 10)); assert.ok(teste()); };
    bots[0].enviar({ t: 'comecar', jogo: 'rabisco' });
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo)));
    const artista = bots.find((b) => b.estado.eu === b.estado.jogo.vez);
    const [x, y] = bots.filter((b) => b !== artista);
    assert.deepEqual(x.estado.jogo.opcoes, []);
    const palavra = [...artista.estado.jogo.opcoes].sort((a, b) => b.length - a.length)[0];
    artista.agir('escolher', { alvo: palavra });
    await Promise.all(bots.map((b) => b.ate((e) => e.jogo.fase === 'desenha')));
    assert.equal(artista.estado.jogo.palavra, palavra);
    assert.ok(!JSON.stringify(x.estado).includes(palavra));
    const risco = { numero: 1, novo: true, cor: 1, grosso: false, pontos: [10, 10, 500, 500] };
    x.agir('risco', risco); // quem não é o artista não risca
    for (const pontos of [[1], ['a', 2], [5, 5000], 'oi', []]) artista.agir('risco', { ...risco, pontos });
    artista.agir('risco', { ...risco, cor: 99 });
    artista.agir('risco', risco);
    artista.agir('risco', { ...risco, novo: false, pontos: [600, 600] });
    await ate(() => chegou.get(x).length === 2 && chegou.get(y).length === 2);
    assert.equal(chegou.get(artista).length, 0);
    y.agir('desenho');
    await ate(() => chegou.get(y).length === 3);
    assert.deepEqual(chegou.get(y)[2].tracos, [{ cor: 1, grosso: false, pontos: [10, 10, 500, 500, 600, 600] }]);
    artista.agir('desfazer', { numero: 1 });
    await ate(() => chegou.get(x).at(-1).tracos?.length === 0);
    if (palavra.length > 5) {
      x.agir('palpite', { texto: palavra.slice(0, -1) });
      await x.ate((e) => /quase/.test(e.jogo.aviso));
      assert.equal(y.estado.jogo.palpites.length, 0);
    }
    x.agir('palpite', { texto: palavra.toUpperCase() });
    await x.ate((e) => e.jogo.palavra === palavra);
    await y.ate((e) => e.jogo.palpites.some((p) => p.certo));
    assert.equal(y.estado.jogo.palavra, null);
    y.agir('palpite', { texto: palavra });
    const { jogo } = await y.ate((e) => e.jogo.fase === 'mostra');
    assert.deepEqual(jogo.ganhos, { [x.estado.eu]: 3, [y.estado.eu]: 2, [artista.estado.eu]: 2 });
  }, 1));

  test('guerra: times equilibrados, dedo impossível não vale, e quem toca ganha', () => comSala(5, async ({ bots }) => {
    bots[0].enviar({ t: 'comecar', jogo: 'guerra' });
    await bots[0].ate((e) => e.jogo?.fase === 'puxa');
    const { times } = bots[0].estado.jogo;
    assert.deepEqual([0, 1].map((t) => Object.values(times).filter((x) => x === t).length), [3, 2]);
    bots[0].agir('toques', { n: 100000, numero: 1 });
    await bots[0].ate((e) => e.jogo.meus > 0);
    assert.ok(bots[0].estado.jogo.meus <= 18 + 6 * bots[0].estado.jogo.batida);
    const relogio = setInterval(() => bots[0].agir('toques', { n: 6, numero: bots[0].estado.jogo?.numero }), 5);
    const fim = await bots[0].ate((e) => e.fase === 'fim');
    clearInterval(relogio);
    assert.equal(fim.resultado.ganhos[bots[0].estado.eu], 3);
  }, 20));

  test('conteúdo: toda sílaba tem palavra de sobra e todo tema dá 6 opções', () => {
    const todas = [...DICIONARIO];
    for (const s of SILABAS) assert.ok(todas.filter((p) => p.includes(s)).length > 300, s);
    for (const [frase, verdade, reserva] of FATOS) {
      assert.equal(frase.split('___').length, 2, frase);
      assert.equal(new Set([verdade, ...reserva]).size, 4, frase);
      for (const texto of [verdade, ...reserva]) assert.ok(texto.length <= 40 && texto === texto.toLowerCase(), texto);
    }
    assert.equal(new Set(PALAVRAS).size, PALAVRAS.length);
    for (const [palavra, pontos] of Object.entries(DE_BOT)) assert.ok(PALAVRAS.includes(palavra) && pontos.length % 2 === 0, palavra);
    for (const [tema, l] of Object.entries(CATEGORIAS)) assert.ok(new Set(l).size >= 6 && new Set(l).size === l.length, tema);
  });
});
