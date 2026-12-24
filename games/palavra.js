import { COLUNAS, COLUNAS_DOIDAS, LETRAS_STOP } from '../data/palavras.js';
import { fimPorPlacar } from './motor.js';
import { embaralha, sorteia } from './util.js';

const letras = (texto) => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/g, '');

export const stop = {
  id: 'stop', nome: 'Stop', tipo: 'palavra', min: 2,
  resumo: 'Uma letra, umas colunas, e corre.', como: 'Preenche tudo com a letra e grita STOP.',
  regras: 'Sai uma letra e tu preenche tudo com palavras que comecem com ela. Quem terminar grita STOP. Resposta única vale 10, repetida vale 5. Depois a sala olha tudo: toca nas respostas ruins, e se a maioria marcar, não vale.',
  criar(ctx) {
    const placar = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
    const [rodadas, quantas, escrever] = ctx.curto ? [1, 3, 40_000] : [2, 4, 60_000];
    let numero = 0;
    let fase;
    let letra;
    let colunas;
    let folhas; // id -> textos
    let parou;
    let coluna;
    let contra; // autor -> quem não aceitou
    let ganhos;
    const usadas = new Set();

    const abrir = () => {
      if (numero === rodadas) return fimPorPlacar(ctx, placar, ['é o rei do Stop', 'são os reis do Stop']);
      numero++;
      letra = sorteia([...LETRAS_STOP].filter((l) => !usadas.has(l)));
      usadas.add(letra);
      colunas = [...embaralha(COLUNAS).slice(0, quantas - 1), ctx.sortear('stop', COLUNAS_DOIDAS)];
      folhas = {};
      parou = null;
      fase = 'escreve';
      ctx.fase(escrever, () => conferir(0));
    };
    const conferir = (n) => {
      fase = 'confere';
      coluna = n;
      contra = {};
      ctx.fase(ctx.curto ? 7_000 : 9_000, somar);
    };
    const texto = (id) => folhas[id]?.[coluna] ?? '';
    const vale = (id) => letras(texto(id)).startsWith(letra.toLowerCase());
    const derrubada = (id) => (contra[id]?.length ?? 0) > (ctx.presentes().length - 1) / 2;
    const somar = () => {
      fase = 'soma';
      ganhos = {};
      const boas = ctx.ids().filter((id) => vale(id) && !derrubada(id));
      for (const id of boas) ganhos[id] = boas.some((x) => x !== id && letras(texto(x)) === letras(texto(id))) ? 5 : 10;
      for (const [id, n] of Object.entries(ganhos)) placar[id] += n;
      ctx.fase(2_600, () => (coluna + 1 < colunas.length ? conferir(coluna + 1) : abrir()));
    };
    abrir();
    return {
      ver: (id) => ({
        fase, numero, total: rodadas, letra, colunas, placar, parou, coluna: fase === 'escreve' ? null : coluna,
        minhas: folhas[id] ?? [], ganhos: fase === 'soma' ? ganhos : {},
        respostas: fase === 'escreve' ? null : ctx.ids().map((x) => ({ id: x, texto: texto(x), vale: vale(x), contra: contra[x]?.length ?? 0, eu: Boolean(contra[x]?.includes(id)), caiu: derrubada(x) })),
      }),
      agir(id, { acao, textos, alvo }) {
        if (acao === 'escreve' && fase === 'escreve' && Array.isArray(textos)) {
          folhas[id] = colunas.map((_, i) => String(textos[i] ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 28));
          return false;
        }
        if (acao === 'stop' && fase === 'escreve' && !parou && folhas[id]?.every((t) => letras(t).startsWith(letra.toLowerCase()))) {
          parou = id;
          ctx.fase(3_000, () => conferir(0));
          return;
        }
        if (acao === 'contra' && fase === 'confere' && alvo !== id && ctx.ids().includes(alvo) && vale(alvo)) {
          const lista = contra[alvo] ?? [];
          contra[alvo] = lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];
          return;
        }
        return false;
      },
      saiu(id) {
        delete placar[id];
        delete folhas[id];
        if (contra) for (const x of Object.keys(contra)) contra[x] = contra[x].filter((y) => y !== id);
      },
    };
  },
};
