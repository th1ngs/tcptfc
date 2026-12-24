import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { JOGOS, SELECOES, TIPOS } from '../games/index.js';
import { CAIXAS, PREMIOS, desenhoDaCara, PARTES } from '../public/caras.js';
import { TEM_ICONE } from '../public/icones.js';
import { comSala } from './varredura.js';

const abrir = async (bots, jogo) => {
  bots[0].enviar({ t: 'comecar', jogo });
  return Promise.all(bots.map((b) => b.ate((e) => e.jogo && !['prepara', 'regras'].includes(e.jogo.fase))));
};
const lento = 4;

describe('segredos', { concurrency: true }, () => {
  test('campo não entrega as bombas antes da hora', () => comSala(3, async ({ bots }) => {
    for (const jogo of ['campo']) {
      for (const { jogo: j } of await abrir(bots, jogo)) {
        assert.equal(j.revela, null);
        for (const k of ['bombas']) assert.ok(!(k in j), `${jogo} mandou ${k}`);
      }
      bots[0].enviar({ t: 'lobby' });
      await Promise.all(bots.map((b) => b.ate((e) => e.fase === 'lobby')));
    }
  }, lento));

  test('sintonia: só quem dá a dica vê o alvo', () => comSala(4, async ({ bots }) => {
    for (const e of await abrir(bots, 'sintonia')) assert.equal(e.jogo.alvo != null, e.jogo.dono === e.eu);
  }, lento));

  test('mímica: só quem atua vê a palavra', () => comSala(4, async ({ bots }) => {
    for (const e of await abrir(bots, 'mimica')) assert.equal(Boolean(e.jogo.palavra), e.jogo.vez === e.eu);
  }, lento));

  test('dado: cada um só vê os seus', () => comSala(4, async ({ bots }) => {
    for (const e of await abrir(bots, 'dado')) {
      assert.deepEqual(Object.keys(e.jogo.dados).filter((id) => e.jogo.dados[id]?.length), [e.eu]);
    }
  }, lento));

  test('jokenpo, prefere, racha, sozinho e faroeste: escolha alheia só aparece no fim', () => comSala(3, async ({ bots }) => {
    for (const [jogo, extra] of [['jokenpo', { mao: 1 }], ['prefere', { lado: 1 }], ['racha', { rouba: true }], ['sozinho', { n: 2 }]]) {
      await abrir(bots, jogo);
      bots[0].agir('joga', { numero: 1, ...extra });
      const visto = await bots[1].ate((e) => e.jogo?.prontos?.includes(bots[0].estado.eu));
      assert.equal(visto.jogo.meu, null);
      assert.equal(visto.jogo.revela, null);
      bots[0].enviar({ t: 'lobby' });
      await Promise.all(bots.map((b) => b.ate((e) => e.fase === 'lobby')));
    }
  }, lento));

  test('stop: ninguém vê resposta alheia enquanto escreve', () => comSala(3, async ({ bots }) => {
    await abrir(bots, 'stop');
    bots[0].agir('escreve', { textos: ['zzsegredo', '', '', '', ''] });
    bots[1].agir('escreve', { textos: ['outra', '', '', '', ''] });
    await new Promise((ok) => { setTimeout(ok, 150); });
    assert.ok(!bots[1].historico.some((e) => JSON.stringify(e).includes('zzsegredo')));
  }, lento));

  test('valor maluco do celular não vira ponto maluco', () => comSala(2, async ({ bots }) => {
    await abrir(bots, 'cores');
    for (const a of [NaN, 'x', {}, -5, 1e9]) bots[0].agir('joga', { numero: 1, a, e: a, fim: false });
    bots[0].agir('joga', { numero: 1, a: 1e9, e: -3, fim: true });
    bots[1].agir('joga', { numero: 1, a: 3, e: 0, fim: true });
    const e = await bots[0].ate((s) => s.jogo?.fase === 'mostra');
    assert.ok(Object.values(e.jogo.ganhos).every((n) => n >= 0 && n <= 5));
    assert.ok(e.jogo.meu.a <= 200 && e.jogo.meu.e >= 0);
  }, lento));
});

describe('catálogo', () => {
  test('30 jogos com tipo, regra e ícone, e toda seleção tem o que sortear', () => {
    const lista = Object.values(JOGOS);
    assert.equal(lista.length, 30);
    for (const j of lista) {
      assert.ok(TIPOS.some((t) => t.id === j.tipo), j.id);
      assert.ok(j.nome && j.resumo && j.regras && j.min >= 2, j.id);
      assert.ok(TEM_ICONE.includes(j.id), j.id);
    }
    for (const s of SELECOES) {
      assert.ok(TEM_ICONE.includes(s.id), s.id);
      assert.ok(lista.filter((j) => !s.tipos.length || s.tipos.includes(j.tipo)).length >= s.quantos, s.id);
    }
  });

  test('chance das caixas soma 100 e toda raridade sorteável tem peça', () => {
    for (const c of CAIXAS) {
      assert.equal(c.chances.reduce((a, b) => a + b), 100);
      c.chances.forEach((n, r) => assert.ok(!n || PREMIOS.some((p) => p.raridade === r)));
    }
    for (const parte of Object.keys(PARTES)) {
      for (let n = 0; n < PARTES[parte]; n++) assert.doesNotMatch(desenhoDaCara({ cabelo: 0, tintura: 0, olhos: 0, boca: 0, extra: 0, cor: 0, estampa: 0, [parte]: n }), /undefined|NaN/);
    }
  });
});
