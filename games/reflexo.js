import { podio, randomInt, juntar } from './util.js';

const LIMITE = 3_000;

export default {
  id: 'reflexo',
  tipo: 'dedo',
  nome: 'Reflexo',
  min: 2,
  resumo: 'Ficou verde, toca. Antes disso, queimou.',
  como: 'Só toca quando ficar VERDE.',
  regras: 'Espera a tela ficar verde e toca o mais rápido que der. A tela vai tentar te enganar.',

  criar(ctx) {
    const placar = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
    const melhor = {};
    const total = ctx.curto ? 2 : 4;
    let numero = 0;
    let fase;
    let isca = 0;
    let largada = 0;
    let tempos; // id -> ms, ou 'queimou'
    let ganhos;

    const armar = () => {
      if (numero === total) return fechar();
      numero++;
      fase = 'espera';
      isca = 0;
      tempos = {};
      ganhos = {};
      provocar(randomInt(3));
    };
    // Troca a tela por iscas antes do verde, cada hora um tanto.
    const provocar = (faltam) => {
      ctx.fase(1_000 + randomInt(1_600), () => {
        if (!faltam) return largar();
        isca++;
        provocar(faltam - 1);
      }, false);
    };
    const largar = () => {
      fase = 'ja';
      largada = Date.now();
      ctx.fase(LIMITE, mostrar, false);
      conferir();
    };
    const mostrar = () => {
      fase = 'tempos';
      const validos = Object.entries(tempos).filter(([, t]) => t !== 'queimou').sort((a, b) => a[1] - b[1]);
      validos.forEach(([id, ms], i) => {
        ganhos[id] = Math.max(1, ctx.ids().length - i);
        placar[id] += ganhos[id];
        melhor[id] = Math.min(melhor[id] ?? Infinity, ms);
      });
      ctx.fase(3_500, armar, false);
    };
    const fechar = () => {
      const pontos = podio(placar);
      const campeoes = Object.keys(pontos).filter((id) => pontos[id] === 3);
      const recorde = Object.keys(melhor).filter((id) => id in placar).sort((a, b) => melhor[a] - melhor[b])[0];
      ctx.terminar({
        titulo: campeoes.length ? `${juntar(campeoes.map(ctx.nome))} ${campeoes.length > 1 ? 'têm' : 'tem'} o dedo mais rápido` : 'Ninguém acertou o tempo',
        detalhe: recorde ? `Melhor toque: ${ctx.nome(recorde)}, em ${melhor[recorde]} ms.` : '',
        pontos,
      });
    };
    const conferir = () => {
      const aqui = ctx.presentes();
      if (!aqui.length || !aqui.every((id) => id in tempos)) return;
      if (fase === 'ja' || fase === 'espera') mostrar();
    };

    armar();

    return {
      ver: (id) => ({
        fase, numero, total, isca, meu: tempos[id] ?? null,
        tempos: fase === 'tempos' ? tempos : null, ganhos, placar,
      }),
      agir(id, { acao, ms, numero: n }) {
        if (acao !== 'toque' || n !== numero || id in tempos) return false;
        if (fase === 'espera') tempos[id] = 'queimou';
        else if (fase === 'ja') {
          // O tempo é medido no próprio celular, pra internet lenta não prejudicar ninguém.
          const teto = Date.now() - largada;
          const medido = Number.isFinite(ms) ? Math.round(ms) : teto;
          tempos[id] = Math.min(Math.max(medido, 60), Math.max(teto, 60));
        } else return false;
        conferir();
      },
      mudouGente: conferir,
      saiu(id) {
        delete placar[id];
        delete tempos[id];
        conferir();
      },
    };
  },
};
