import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar } from '../server.js';
import { JOGOS } from '../games/index.js';
import { montarSala } from './bots.js';

const PARTIDA = 45_000;

export async function comSala(quantos, fn, velocidade = 60, explicar = false) {
  const srv = await iniciar({ tempos: { velocidade, explicar } });
  try { await fn(await montarSala(srv.porta, quantos), srv); } finally { await srv.parar(); }
}

// Joga cada jogo com o mínimo e com 8, com todo mundo parado e com gente saindo no meio.
export function varrer(...ids) {
  describe(ids.join(', '), { concurrency: true }, () => {
    for (const jogo of ids) {
      const { min } = JOGOS[jogo];
      for (const quantos of [min, 8]) {
        test(`${jogo} com ${quantos} pessoas vai até o fim, sozinho e emendando`, () => comSala(quantos, async ({ bots }) => {
          bots.forEach((b) => b.jogar());
          for (const rodada of [1, 2]) {
            bots[0].enviar(rodada === 1 ? { t: 'comecar', jogo } : { t: 'serie', jogos: [jogo] });
            const finais = await Promise.all(bots.map((b) => b.ate((e) => e.fase === 'fim' && e.rodada === rodada, PARTIDA)));
            const { resultado } = finais[0];
            assert.equal(resultado.jogo, jogo);
            assert.ok(resultado.titulo);
            assert.doesNotMatch(resultado.titulo + resultado.detalhe, /undefined|NaN|null|Quem saiu|Deu ruim/);
            assert.ok(Object.values(resultado.ganhos).every((p) => p >= 0 && p <= 3));
            for (const f of finais) assert.deepEqual(f.resultado, resultado);
          }
          for (const { jogo: j } of bots[0].historico) {
            assert.doesNotMatch(JSON.stringify(j?.linhas ?? {}), /undefined|NaN|null/);
            for (const n of Object.values(j?.ganhos ?? {})) assert.ok(Number.isFinite(n));
          }
        }, 60, true));
      }
      test(`${jogo} termina mesmo com todo mundo parado`, () => comSala(Math.max(4, min), async ({ bots }) => {
        bots[0].enviar({ t: 'comecar', jogo });
        await bots[0].ate((e) => e.fase === 'fim', PARTIDA);
        assert.doesNotMatch(bots[0].estado.resultado.titulo, /Deu ruim/);
      }, 150));
      test(`${jogo} aguenta gente saindo no meio`, () => comSala(5, async ({ bots }) => {
        bots[0].enviar({ t: 'comecar', jogo });
        await bots[0].ate((e) => e.fase === 'jogo');
        bots.slice(0, 2).forEach((b) => b.jogar());
        bots[4].enviar({ t: 'sair' });
        await bots[0].ate((e) => e.jogadores.length === 4);
        bots[3].cair();
        await bots[0].ate((e) => e.fase === 'fim', PARTIDA);
        assert.doesNotMatch(bots[0].estado.resultado.titulo, /Deu ruim/);
      }, 100));
    }
  });
}
