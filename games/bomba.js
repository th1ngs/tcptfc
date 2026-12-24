import { createRequire } from 'node:module';
import { SILABAS } from '../data/bomba.js';
import { embaralha, randomInt, sorteia } from './util.js';

export const normalizar = (texto) =>
  String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const DICIONARIO = new Set(createRequire(import.meta.url)('an-array-of-portuguese-words').map(normalizar));

export default {
  id: 'bomba',
  tipo: 'palavra',
  nome: 'Bomba',
  min: 2,
  resumo: 'Escreve rápido e passa a bomba.',
  como: 'Escreve uma palavra com a sílaba e passa a bomba.',
  regras: 'Na tua vez, escreve uma palavra que tenha a sílaba da tela. Acertou, a bomba passa. Ninguém sabe quando ela explode, e quem estiver com ela perde uma vida.',

  criar(ctx) {
    let ordem = embaralha(ctx.ids());
    const vidasIniciais = ordem.length <= 4 && !ctx.curto ? 2 : 1;
    const vidas = Object.fromEntries(ordem.map((id) => [id, vidasIniciais]));
    const usadas = new Set();
    let vez = ordem[0];
    let fase = 'jogando';
    let silaba = sorteia(SILABAS);
    let digitando = '';
    let ultima = null; // { id, palavra }
    let aviso = null; // só quem errou vê
    let explodiu = null;
    let vice = null;

    const vivos = () => ordem.filter((id) => vidas[id] > 0);
    const proximo = (depoisDe) => {
      const inicio = ordem.indexOf(depoisDe);
      for (let i = 1; i <= ordem.length; i++) {
        const id = ordem[(inicio + i) % ordem.length];
        if (vidas[id] > 0) return id;
      }
    };
    const passarPara = (id) => {
      vez = id;
      const antes = silaba;
      do silaba = sorteia(SILABAS); while (silaba === antes);
      digitando = '';
      aviso = null;
    };
    const acender = () => {
      fase = 'jogando';
      explodiu = null;
      // Com muita gente viva o pavio é mais curto, senão a partida se arrasta.
      ctx.fase(vivos().length > 4 ? 5_000 + randomInt(3_500) : 9_000 + randomInt(7_000), explodir, false);
    };
    const explodir = () => {
      vidas[vez]--;
      explodiu = vez;
      fase = 'explodiu';
      if (!vidas[vez]) vice = vez;
      if (vivos().length <= 1) return ctx.fase(2_000, fechar, false);
      ctx.fase(2_300, () => { passarPara(proximo(explodiu)); acender(); }, false);
    };
    const fechar = () => {
      const [campeao] = vivos();
      const pontos = {};
      if (campeao) pontos[campeao] = 3;
      if (vice && ctx.ids().includes(vice)) pontos[vice] = 1;
      ctx.terminar({
        titulo: campeao ? `${ctx.nome(campeao)} sobreviveu` : 'Explodiu todo mundo',
        detalhe: usadas.size === 1 ? 'Saiu 1 palavra.' : `Saíram ${usadas.size} palavras.`,
        pontos,
      });
    };
    const tentar = (texto) => {
      const palavra = normalizar(texto);
      if (!palavra) return 'Escreve uma palavra.';
      if (!palavra.includes(silaba)) return `Tem que ter "${silaba.toUpperCase()}".`;
      if (palavra.length <= silaba.length) return 'Muito curta.';
      if (usadas.has(palavra)) return 'Essa já foi.';
      if (!DICIONARIO.has(palavra)) return 'Não conheço essa palavra.';
      return null;
    };

    acender();

    return {
      ver: (id) => ({
        fase, ordem, vidas, vidasIniciais, vez, silaba, digitando, ultima, explodiu,
        aviso: id === vez ? aviso : null,
      }),
      agir(id, { acao, texto }) {
        if (fase !== 'jogando' || id !== vez) return false;
        const limpo = String(texto ?? '').replace(/[^\p{L}-]/gu, '').slice(0, 24);
        if (acao === 'digitando') { digitando = limpo; return; }
        if (acao !== 'palavra') return false;
        aviso = tentar(limpo);
        if (aviso) return;
        usadas.add(normalizar(limpo));
        ultima = { id, palavra: limpo };
        passarPara(proximo(id));
      },
      saiu(id) {
        const seguinte = proximo(id);
        ordem = ordem.filter((x) => x !== id);
        delete vidas[id];
        if (vivos().length <= 1) return fechar();
        if (id !== vez) return;
        if (fase === 'explodiu') { explodiu = null; }
        passarPara(seguinte);
        if (fase === 'explodiu') acender();
      },
    };
  },
};
