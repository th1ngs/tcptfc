import { juntar, podio } from './util.js';

const FAIXA = [5, 4, 3, 2, 1, 1, 1, 1];

// Pontos pela colocação na rodada: 5, 4, 3, 2, 1... Empate leva o mesmo; quem não fez nada fica sem.
export function porOrdem(valores, { menor = false } = {}) {
  const bons = Object.entries(valores).filter(([, v]) => Number.isFinite(v) && (menor || v > 0));
  const notas = [...new Set(bons.map(([, v]) => v))].sort((a, b) => (menor ? a - b : b - a));
  return Object.fromEntries(bons.map(([id, v]) => [id, FAIXA[notas.indexOf(v)] ?? 1]));
}

// Numa partida só, o placar não diz nada: melhor contar o que a pessoa fez.
function resumir(ctx, placar, titulo, { linhas = {}, frase }) {
  const maior = Math.max(...Object.values(placar));
  const linha = frase ?? linhas[Object.keys(placar).find((id) => placar[id] === maior && maior > 0)] ?? '';
  fimPorPlacar(ctx, placar, titulo, linha && `${linha[0].toUpperCase()}${linha.slice(1)}.`);
}
const MOSTRA_CURTA = 4_500;

export const prender = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min);

export function fimPorPlacar(ctx, placar, [um, varios], detalhe = '') {
  const pontos = podio(placar);
  const melhores = Object.keys(pontos).filter((id) => pontos[id] === 3);
  ctx.terminar({
    titulo: melhores.length ? `${juntar(melhores.map(ctx.nome))} ${melhores.length > 1 ? varios : um}` : 'Ninguém pontuou nessa',
    detalhe: melhores.length ? detalhe || `Fechou com ${placar[melhores[0]]} pontos.` : '',
    pontos,
  });
}

/*
 * Motor dos jogos em que todo mundo joga ao mesmo tempo: prepara (3, 2, 1), joga, mostra o resultado, repete.
 * O jogo só diz:
 *   nova(ctx, numero, mem)      -> { publico, tempo?, fora?, surpresa? }  a rodada (o que não tá em `publico` é segredo)
 *   jogar(r, id, msg, meu, ctx) -> o novo estado da pessoa, com `fim: true` quando ela terminou; undefined recusa
 *   pontuar(r, meus, ctx, mem)  -> { ganhos, linhas, revela }  pontos, texto por pessoa e o que aparece no fim
 *   ver(r, id, meus)            -> extra só pra essa pessoa (opcional)
 * Emendando jogos (ctx.curto) são `curto` rodadas em vez de `total`, e só para no resultado se tiver o que revelar.
 */
export function simultaneo({ total = 3, curto = 1, tempo = 20_000, mostra = 5_000, preparo = 0, aovivo = false, titulo, nova, jogar, pontuar, ver, ...ficha }) {
  return {
    ...ficha,
    criar(ctx) {
      const placar = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
      const mem = {};
      const quantas = ctx.curto ? curto : typeof total === 'function' ? total(ctx) : total;
      let numero = 0;
      let fase;
      let r;
      let meus;
      let res;

      const abrir = () => {
        if (numero === quantas) return fechar();
        numero++;
        meus = {};
        res = { ganhos: {}, linhas: {} };
        r = nova(ctx, numero, mem);
        if (!preparo) return largar();
        fase = 'prepara';
        ctx.fase(preparo, largar);
      };
      const fechar = () => (quantas === 1 ? resumir(ctx, placar, titulo, res) : fimPorPlacar(ctx, placar, titulo));
      const largar = () => {
        fase = 'joga';
        // Com `surpresa` o relógio some da tela, senão a contagem entrega a hora certa.
        ctx.fase(r.tempo ?? tempo, apurar, !r.surpresa);
      };
      const apurar = () => {
        fase = 'mostra';
        res = { linhas: {}, ...pontuar(r, meus, ctx, mem) };
        for (const [id, n] of Object.entries(res.ganhos)) if (id in placar) placar[id] += n;
        if (ctx.curto && numero === quantas && !res.revela) return fechar();
        ctx.fase(ctx.curto ? Math.min(mostra, MOSTRA_CURTA) : mostra, abrir);
      };
      const falta = (id) => !meus[id]?.fim && !r.fora?.includes(id);
      const conferir = () => {
        const aqui = ctx.presentes();
        if (fase === 'joga' && aqui.length && !aqui.some(falta)) apurar();
      };

      abrir();

      return {
        ver: (id) => ({
          fase, numero, total: quantas, placar, ganhos: res.ganhos, linhas: res.linhas,
          ...(fase === 'prepara' ? r.antes : r.publico),
          ...(fase !== 'prepara' && ver?.(r, id, meus)),
          meu: meus[id] ?? null,
          prontos: Object.keys(meus).filter((x) => meus[x].fim),
          revela: fase === 'mostra' ? res.revela ?? {} : null,
        }),
        agir(id, msg) {
          if (fase !== 'joga' || msg.numero !== numero) return false;
          if (msg.acao === 'eco') {
            // Fantasma dos outros na tela: repassa e esquece.
            if (Array.isArray(msg.d) && msg.d.length <= 4 && msg.d.every(Number.isFinite)) {
              ctx.mandar(ctx.ids().filter((x) => x !== id), { t: 'eco', numero, de: id, d: msg.d });
            }
            return false;
          }
          if (msg.acao !== 'joga' || !falta(id)) return false;
          const novo = jogar(r, id, msg, meus[id] ?? {}, ctx);
          if (!novo) return false;
          meus[id] = novo;
          if (!novo.fim && !aovivo) return false;
          conferir();
        },
        mudouGente: conferir,
        saiu(id) {
          delete placar[id];
          delete meus[id];
          if (r.dono === id && fase !== 'mostra') return abrir();
          conferir();
        },
      };
    },
  };
}

/*
 * Motor de arena: o servidor simula tudo a 20 passos por segundo e manda só as posições.
 *   mundo(ctx, numero, mem) -> { publico, passo(entradas, tique), quadro(), acabou(), pontuar(), tirar(id) }
 * Com `relogio: false` o limite existe mas não aparece: quem acaba com a partida é o próprio jogo.
 */
const PASSO = 50;
const SUSPIRO = 1_000; // tempo de ver o último tombo antes de trocar de tela
export function arena({ total: cheio = 3, mostra = 3_800, limite: teto = 40_000, relogio = true, titulo, mundo, ...ficha }) {
  return {
    ...ficha,
    criar(ctx) {
      const placar = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
      const mem = {};
      // Nos testes o relógio corre: em vez de acordar mil vezes por segundo, dá vários passos por vez.
      const porVolta = Math.max(1, Math.round(ctx.velocidade / 3));
      const total = ctx.curto ? 1 : cheio;
      const limite = typeof teto === 'function' ? teto(ctx) : teto;
      let numero = 0;
      let fase;
      let m;
      let tique;
      let entradas;
      let res;

      const mandar = () => ctx.mandar(ctx.ids(), { t: 'quadro', numero, n: tique, ...m.quadro() });
      const abrir = () => {
        if (numero === total) return fechar();
        numero++;
        tique = 0;
        entradas = {};
        res = { ganhos: {}, linhas: {} };
        m = mundo(ctx, numero, mem);
        fase = 'prepara';
        ctx.fase(2_900, () => { fase = 'joga'; girar(); });
      };
      const fechar = () => (total === 1 ? resumir(ctx, placar, titulo, res) : fimPorPlacar(ctx, placar, titulo));
      const girar = () => ctx.fase(PASSO * porVolta, () => {
        for (let i = 0; i < porVolta && !m.acabou(); i++) m.passo(entradas, ++tique);
        mandar();
        if (m.acabou() || tique * PASSO >= limite) return ctx.fase(SUSPIRO, apurar, false);
        girar();
        return false;
      }, relogio && limite - tique * PASSO);
      const apurar = () => {
        res = m.pontuar();
        for (const [id, n] of Object.entries(res.ganhos)) if (id in placar) placar[id] += n;
        if (total === 1) return fechar();
        fase = 'mostra';
        ctx.fase(mostra, abrir);
      };

      abrir();

      return {
        ver: () => ({ fase, numero, total, placar, ganhos: res.ganhos, linhas: res.linhas ?? {}, revela: res.revela ?? {}, ...m.publico }),
        agir(id, { acao, x, y, dash, numero: n }) {
          if (acao === 'mexe' && n === numero && Number.isFinite(x) && Number.isFinite(y)) {
            const forca = Math.max(1, Math.hypot(x, y));
            entradas[id] = { x: x / forca, y: y / forca, dash: Boolean(dash) || Boolean(entradas[id]?.dash) };
          } else if (acao === 'desenho') ctx.mandar([id], { t: 'quadro', numero, n: tique, ...m.quadro(true) });
          return false;
        },
        saiu(id) {
          delete placar[id];
          m.tirar(id);
        },
      };
    },
  };
}
