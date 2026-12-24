import { embaralha, juntar } from './util.js';

const MAX_RODADAS = 5; // só chega aqui se der empate
const DURACAO = 10_000;
const BATIDA = 250; // de quanto em quanto tempo a tela de todo mundo anda
const TOQUES_POR_BATIDA = 6; // 24 por segundo: acima disso não é dedo
const VANTAGEM = 25; // toques a mais por pessoa pra ganhar antes do tempo

export default {
  id: 'guerra',
  tipo: 'dedo',
  nome: 'Guerra de dedo',
  min: 2,
  resumo: 'Dois times. Toca até o dedo cair.',
  como: 'Toca o mais rápido que der, com todos os dedos.',
  regras: 'A sala vira dois times. Toca na tela o mais rápido que der pra empurrar a cor do outro time pra fora. Vale usar mais de um dedo.',

  criar(ctx) {
    const times = {}; // id -> 0 ou 1
    embaralha(ctx.ids()).forEach((id, i) => { times[id] = i % 2; });
    const precisa = ctx.curto ? 1 : 2;
    const vitorias = [0, 0];
    const total = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
    let numero = 0;
    let fase;
    let batida;
    let toques;
    let venceu; // 0, 1 ou null no empate

    const doTime = (t) => Object.keys(times).filter((id) => times[id] === t);
    // Média por pessoa, pra 4 contra 3 não ser covardia.
    const media = (t) => doTime(t).reduce((n, id) => n + toques[id], 0) / Math.max(1, doTime(t).length);
    const corda = () => Math.max(-1, Math.min(1, (media(0) - media(1)) / VANTAGEM));

    const preparar = () => {
      numero++;
      fase = 'prepara';
      batida = 0;
      toques = Object.fromEntries(Object.keys(times).map((id) => [id, 0]));
      venceu = null;
      ctx.fase(numero === 1 ? 4_000 : 3_000, puxar);
    };
    const puxar = () => {
      fase = 'puxa';
      const resta = DURACAO - batida * BATIDA;
      if (resta <= 0 || Math.abs(corda()) >= 1) return apurar();
      ctx.fase(BATIDA, () => { batida++; puxar(); }, resta);
    };
    const apurar = () => {
      fase = 'placar';
      const c = corda();
      venceu = c ? Number(c < 0) : null;
      if (venceu != null) vitorias[venceu]++;
      for (const id of Object.keys(times)) total[id] += toques[id];
      const acabou = Math.max(...vitorias) >= precisa || numero >= MAX_RODADAS;
      ctx.fase(3_500, acabou ? fechar : preparar);
    };
    const fechar = () => {
      const campeao = vitorias[0] === vitorias[1] ? null : Number(vitorias[1] > vitorias[0]);
      const pontos = Object.fromEntries(Object.keys(times).map((id) => [id, times[id] === campeao ? 2 : 0]));
      const maior = Math.max(...Object.values(total));
      const dedos = maior ? Object.keys(total).filter((id) => total[id] === maior) : [];
      for (const id of dedos) pontos[id]++;
      ctx.terminar({
        titulo: campeao == null ? 'Empate de dedo' : `Deu time ${['vermelho', 'azul'][campeao]}`,
        detalhe: dedos.length ? `Dedo mais nervoso: ${juntar(dedos.map(ctx.nome))}, com ${maior} toques.` : 'Ninguém encostou na tela.',
        pontos,
      });
    };

    preparar();

    return {
      ver: (id) => ({
        fase, numero, batida, vitorias, times, venceu, meuTime: times[id],
        corda: corda(), meus: toques[id],
        toques: fase === 'placar' ? toques : null,
      }),
      agir(id, { acao, n, numero: qual }) {
        if (acao !== 'toques' || fase !== 'puxa' || qual !== numero || !Number.isInteger(n) || n < 1) return false;
        toques[id] = Math.min(toques[id] + n, (batida + 2) * TOQUES_POR_BATIDA);
        return false; // a batida seguinte leva pra todo mundo de uma vez
      },
      saiu(id) {
        delete times[id];
        delete total[id];
        delete toques[id];
        const vazio = [0, 1].find((t) => !doTime(t).length);
        if (vazio == null) return;
        ctx.terminar({
          titulo: `Time ${['vermelho', 'azul'][vazio]} fugiu da guerra`,
          pontos: Object.fromEntries(Object.keys(times).map((x) => [x, 2])),
        });
      },
    };
  },
};
