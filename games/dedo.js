import { porOrdem, prender, simultaneo } from './motor.js';
import { embaralha, randomInt, sorteia } from './util.js';

export const toupeira = simultaneo({
  id: 'toupeira', nome: 'Acerta a galera', tipo: 'dedo', min: 2, total: 2, preparo: 2_900,
  resumo: 'As caras pulam do buraco. Tapa nelas.', como: 'Bate em todo mundo, menos na tua cara.',
  regras: 'As tampinhas da galera saem dos buracos, e tu bate nelas o mais rápido que der. A dourada vale 3. Se bater na tua própria cara ou na bomba, perde 2.',
  titulo: ['tem a mão mais pesada', 'têm a mão mais pesada'],
  nova(ctx, rodada) {
    const numero = rodada + 1;
    const ids = ctx.ids();
    const agenda = [];
    const ocupado = Array(9).fill(0);
    for (let t = 300; t < 13_000; t += Math.max(190, 560 - numero * 90 - t / 90)) {
      const livres = ocupado.flatMap((ate, i) => (ate < t ? [i] : []));
      if (!livres.length) continue;
      const onde = sorteia(livres);
      const fica = Math.max(620, 1_250 - numero * 130 - t / 60);
      const dado = randomInt(100);
      ocupado[onde] = t + fica + 200;
      agenda.push({ t: Math.round(t), onde, fica: Math.round(fica), quem: dado < 12 ? 'bomba' : dado < 20 ? 'ouro' : sorteia(ids) });
    }
    return { tempo: 16_000, publico: { duracao: 14_500, agenda } };
  },
  jogar: (r, id, { a, e, valor, fim }) => ({ a: Math.round(prender(a, 0, r.publico.agenda.length)), e: Math.round(prender(e, 0, 99)), valor: Math.round(prender(valor, -99, r.publico.agenda.length * 3)), fim: Boolean(fim) }),
  pontuar: (r, meus) => ({
    ganhos: porOrdem(Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.valor]))),
    linhas: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, `${m.valor} pontos, ${m.a} tapas${m.e ? `, ${m.e} na tampa errada` : ''}`])),
  }),
});

export const mosca = simultaneo({
  id: 'mosca', nome: 'Na mosca', tipo: 'dedo', min: 2, total: 3, preparo: 2_900, mostra: 4_500,
  resumo: 'Para o relógio no tempo certo, sem ver.', como: 'O relógio some. Conta de cabeça e toca.',
  regras: 'O relógio corre até um tempo, tipo 7 segundos, mas some no meio do caminho. Conta de cabeça e para o mais perto que conseguir. Errar por menos de meio décimo vale 3 a mais.',
  titulo: ['tem um relógio na cabeça', 'têm um relógio na cabeça'],
  nova(ctx, numero, mem) {
    mem.alvos ??= embaralha([4, 5, 6, 7, 8]);
    const alvo = mem.alvos[numero - 1] * 1000;
    return { tempo: alvo + 3_500, antes: { alvo }, publico: { alvo, some: 1_800 } };
  },
  jogar: (r, id, { valor }) => ({ valor: Math.round(prender(valor, 0, 60_000)), fim: true }),
  pontuar(r, meus) {
    const { alvo } = r.publico;
    const erro = (m) => Math.abs(m.valor - alvo);
    const ganhos = porOrdem(Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, erro(m)])), { menor: true });
    for (const [id, m] of Object.entries(meus)) if (erro(m) <= 50) ganhos[id] += 3;
    return { ganhos, linhas: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, `${(m.valor / 1000).toFixed(2).replace('.', ',')} s`])), revela: { alvo } };
  },
});

const CHUVA = 13_000;
const PERGUNTAS = 60;
export const cores = simultaneo({
  id: 'cores', nome: 'Cor ou palavra', tipo: 'dedo', min: 2, total: 2, preparo: 2_900,
  resumo: 'Tá escrito azul, mas a tinta é rosa.', como: 'Olha a COR DA TINTA, não o que tá escrito.',
  regras: 'Aparece o nome de uma cor pintado de outra cor. Fica ligado no que a rodada pede: a cor da tinta ou o que tá escrito. Errar trava por um instante.',
  titulo: ['não se engana com cor nenhuma', 'não se enganam com cor nenhuma'],
  // O celular corrige na hora e manda o total.
  nova(ctx, numero) {
    const pede = numero === 2 ? 'escrito' : 'tinta';
    const dica = pede === 'tinta' ? 'Toca na COR DA TINTA' : 'Agora é O QUE TÁ ESCRITO';
    let antes = -1;
    const lista = Array.from({ length: PERGUNTAS }, () => {
      const [tinta, escrito, ...resto] = embaralha([0, 1, 2, 3, 4, 5].filter((c) => c !== antes));
      antes = tinta;
      const o = embaralha([tinta, escrito, ...resto.slice(0, 2)]);
      return { escrito, tinta, o, c: o.indexOf(pede === 'tinta' ? tinta : escrito) };
    });
    return { tempo: CHUVA + 1_500, antes: { dica }, publico: { duracao: CHUVA, dica, lista } };
  },
  jogar: (r, id, { a, e, fim }) => ({ a: Math.round(prender(a, 0, PERGUNTAS)), e: Math.round(prender(e, 0, 500)), fim: Boolean(fim) }),
  pontuar: (r, meus) => ({
    ganhos: porOrdem(Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.a - m.e * .34]))),
    linhas: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, `${m.a} ${m.a === 1 ? 'certa' : 'certas'}${m.e ? `, ${m.e} ${m.e === 1 ? 'erro' : 'erros'}` : ''}`])),
  }),
});
