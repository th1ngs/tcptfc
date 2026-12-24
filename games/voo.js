import { porOrdem, prender, simultaneo } from './motor.js';
import { randomInt } from './util.js';

// Rodam no próprio celular, com a mesma semente pra todo mundo ter o mesmo caminho.
const noCelular = (def) => simultaneo({
  tipo: 'dedo', min: 2, total: 2, preparo: 2_900,
  nova: (ctx, numero) => ({ tempo: 36_500, publico: { semente: randomInt(1e6), nivel: ctx.curto ? 2 : numero + 1, duracao: 35_000 } }),
  jogar: (r, id, { valor, fim }) => ({ valor: Math.round(prender(valor, 0, 400)), fim: Boolean(fim) }),
  ...def,
});

export const voa = noCelular({
  id: 'voa', nome: 'Voa, tampinha', resumo: 'Toca pra bater asa e passa nos canos.', como: 'Cada toque é uma batida de asa.',
  regras: 'Toca na tela pra tua tampinha subir e passa entre as garrafas. Bateu, acabou. Tu vê a galera voando junto contigo.',
  titulo: ['nasceu com asa', 'nasceram com asa'],
  pontuar: (r, meus) => ({
    ganhos: porOrdem(Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.valor]))),
    linhas: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.valor === 1 ? 'passou 1 garrafa' : `passou ${m.valor} garrafas`])),
  }),
});

export const torre = noCelular({
  id: 'torre', nome: 'Torre de engradado', resumo: 'Empilha sem deixar sobrar pra fora.', como: 'Toca pra soltar bem em cima do outro.',
  regras: 'O engradado vai de um lado pro outro. Toca pra soltar em cima da pilha. O que sobrar pra fora cai, e a base vai ficando menor. Encaixe perfeito não perde nada.',
  titulo: ['empilha que é uma beleza', 'empilham que é uma beleza'],
  pontuar: (r, meus) => ({
    ganhos: porOrdem(Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.valor]))),
    linhas: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.valor === 1 ? '1 andar' : `${m.valor} andares`])),
  }),
});
