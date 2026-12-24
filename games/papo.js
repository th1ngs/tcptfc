import { DILEMAS, MIMICAS, REGUAS } from '../data/papo.js';
import { prender, fimPorPlacar, simultaneo } from './motor.js';
import { embaralha, randomInt } from './util.js';

export const prefere = simultaneo({
  id: 'prefere', nome: 'Tu prefere', tipo: 'papo', min: 3, total: 5, curto: 2, tempo: 10_000, mostra: 5_500,
  resumo: 'Duas opções terríveis. Vai com a maioria.', como: 'Escolhe o lado que a maioria vai escolher.',
  regras: 'Aparecem duas opções e cada um escolhe a sua. Quem tiver com a maioria ganha 2 pontos. Se empatar, todo mundo ganha 1. Depois discute.',
  titulo: ['pensa igual a todo mundo', 'pensam igual a todo mundo'],
  nova: (ctx) => ({ publico: { lados: ctx.sortear('prefere', DILEMAS) } }),
  jogar: (r, id, { lado }) => (lado === 0 || lado === 1 ? { lado, fim: true } : undefined),
  pontuar(r, meus) {
    const votos = [0, 1].map((l) => Object.keys(meus).filter((id) => meus[id].lado === l));
    const maior = votos[0].length === votos[1].length ? null : Number(votos[1].length > votos[0].length);
    return { ganhos: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, maior == null ? 1 : m.lado === maior ? 2 : 0])), revela: { votos, maior } };
  },
});

export const sintonia = simultaneo({
  id: 'sintonia', nome: 'Sintonia', tipo: 'papo', min: 2, minGente: 2, tempo: 35_000, mostra: 5_500,
  resumo: 'Uma dica só, e todo mundo mira na régua.', como: 'Um dá a dica em voz alta, o resto mira.',
  regras: 'Uma pessoa vê um ponto secreto numa régua, tipo de "frio" até "quente", e fala em voz alta uma coisa que caiba ali. O resto arrasta a agulha pra onde acha que é. Quem deu a dica ganha junto.',
  titulo: ['lê pensamento', 'leem pensamento'],
  // Cada pessoa dá uma dica; bot não fala, então fica de fora.
  total: (ctx) => Math.min(4, Math.max(2, ctx.ids().filter((id) => !ctx.bot(id)).length)),
  nova(ctx) {
    const falam = ctx.ids().filter((id) => !ctx.bot(id));
    const dono = ctx.vezDeQuem(falam.length ? falam : ctx.ids());
    return { dono, fora: [dono], alvo: 6 + randomInt(89), publico: { regua: ctx.sortear('sintonia', REGUAS), dono } };
  },
  ver: (r, id) => ({ alvo: id === r.dono ? r.alvo : null }),
  jogar: (r, id, { valor }) => ({ valor: Math.round(prender(valor, 0, 100)), fim: true }),
  pontuar(r, meus) {
    const ganhos = {};
    const linhas = {};
    for (const [id, m] of Object.entries(meus)) {
      const erro = Math.abs(m.valor - r.alvo);
      ganhos[id] = erro <= 4 ? 4 : erro <= 10 ? 3 : erro <= 18 ? 2 : erro <= 26 ? 1 : 0;
      linhas[id] = erro <= 4 ? 'na mosca' : `errou por ${erro}`;
    }
    const notas = Object.values(ganhos);
    if (notas.length) ganhos[r.dono] = Math.round(notas.reduce((a, b) => a + b, 0) / notas.length);
    linhas[r.dono] = 'deu a dica';
    return { ganhos, linhas, revela: { alvo: r.alvo, miras: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.valor])) } };
  },
});

export const mimica = {
  id: 'mimica', nome: 'Mímica', tipo: 'papo', min: 3, minGente: 2,
  resumo: 'Sem falar nada. O corpo que se vire.', como: 'Quem tá na vez faz a mímica, o resto grita.',
  regras: 'Quem tá na vez vê uma palavra no celular e faz a mímica pra sala. Os outros gritam. Quando alguém acertar, quem tá fazendo toca no nome da pessoa e já vem outra. São 30 segundos.',
  criar(ctx) {
    const placar = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
    const falam = ctx.ids().filter((id) => !ctx.bot(id));
    let fila = ctx.curto ? [ctx.vezDeQuem(falam.length ? falam : ctx.ids())] : embaralha(falam);
    let numero = 0;
    let fase;
    let vez;
    let palavra;
    let feitas;

    const proximo = () => {
      if (!fila.length) return fimPorPlacar(ctx, placar, ['se garante na mímica', 'se garantem na mímica']);
      numero++;
      vez = fila.shift();
      feitas = [];
      fase = 'prepara';
      ctx.fase(4_000, () => {
        fase = 'atua';
        palavra = ctx.sortear('mimica', MIMICAS);
        ctx.fase(30_000, () => { fase = 'mostra'; ctx.fase(4_000, proximo); });
      });
    };
    proximo();
    return {
      ver: (id) => ({ fase, numero, total: numero + fila.length, vez, placar, feitas, palavra: fase === 'atua' && id === vez ? palavra : null }),
      agir(id, { acao, alvo }) {
        if (fase !== 'atua' || id !== vez) return false;
        if (acao === 'acertou' && alvo !== vez && ctx.ids().includes(alvo)) {
          placar[alvo]++;
          placar[vez]++;
          feitas.push({ palavra, quem: alvo });
        } else if (acao === 'pular') feitas.push({ palavra, quem: null });
        else return false;
        palavra = ctx.sortear('mimica', MIMICAS);
      },
      saiu(id) {
        delete placar[id];
        fila = fila.filter((x) => x !== id);
        if (id === vez && fase !== 'mostra') proximo();
      },
    };
  },
};
