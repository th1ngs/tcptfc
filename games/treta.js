import { fimPorPlacar, prender, simultaneo } from './motor.js';
import { embaralha, juntar, podio, randomInt, sorteia } from './util.js';

const daGalera = (meus, fn) => Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, fn(m, id)]));

export const faroeste = simultaneo({
  id: 'faroeste', nome: 'Faroeste', tipo: 'treta', min: 2, total: 4, curto: 2, tempo: 12_000, mostra: 5_500,
  resumo: 'No JÁ, escolhe em quem atirar. Quem piscar, caiu.',
  como: 'Espera o JÁ e toca em alguém antes que toquem em ti.',
  regras: 'Todo mundo com a mão no coldre. Quando aparecer JÁ, as caras da galera surgem embaralhadas: toca em quem tu quer derrubar. Quem for acertado antes de atirar, atira no vento. Derrubar alguém vale 2, ficar de pé vale 1. Sacou antes da hora, a arma trava.',
  titulo: ['é o gatilho mais rápido', 'são os gatilhos mais rápidos'],
  nova: (ctx) => {
    const espera = 1_800 + randomInt(4_200);
    return { tempo: espera + 4_500, surpresa: true, publico: { espera, ordem: embaralha(ctx.ids()) } };
  },
  jogar: (r, id, { alvo, ms, travou }) => (travou ? { travou: true, fim: true }
    : r.publico.ordem.includes(alvo) && alvo !== id ? { alvo, ms: Math.round(prender(ms, 80, 4_000)), fim: true } : undefined),
  pontuar(r, meus) {
    const caidos = new Set();
    const tiros = Object.entries(meus).filter(([, m]) => m.alvo && r.publico.ordem.includes(m.alvo)).sort((a, b) => a[1].ms - b[1].ms).map(([de, { alvo, ms }]) => {
      const valeu = !caidos.has(de) && !caidos.has(alvo);
      const morto = caidos.has(de);
      if (valeu) caidos.add(alvo);
      return { de, alvo, ms, valeu, morto };
    });
    const derrubou = (id) => tiros.find((t) => t.de === id && t.valeu);
    return {
      ganhos: daGalera(meus, (m, id) => (derrubou(id) ? 2 : 0) + (m.alvo && !caidos.has(id) ? 1 : 0)),
      linhas: daGalera(meus, (m, id) => (m.travou ? 'sacou antes da hora' : `${derrubou(id) ? 'derrubou um' : 'errou'}${caidos.has(id) ? ' e caiu' : ''}, ${m.ms} ms`)),
      revela: { tiros, caidos: [...caidos] },
    };
  },
});

export const racha = simultaneo({
  id: 'racha', nome: 'Racha ou rouba', tipo: 'treta', min: 3, total: 4, curto: 2, tempo: 12_000, mostra: 6_000,
  resumo: 'Divide com a galera ou leva tudo sozinho?',
  como: 'Combina em voz alta. E trai se tiver coragem.',
  regras: 'Tem um saco de dinheiro na mesa. Se todo mundo rachar, cada um ganha 3. Se só um roubar, leva 6 e o resto fica sem nada. Se dois ou mais roubarem, os ladrões se atrapalham: ficam sem nada, e quem rachou ganha 2.',
  titulo: ['saiu com os bolsos cheios', 'saíram com os bolsos cheios'],
  nova: () => ({ publico: {} }),
  jogar: (r, id, { rouba }) => (typeof rouba === 'boolean' ? { rouba, fim: true } : undefined),
  pontuar(r, meus) {
    const ladroes = Object.keys(meus).filter((id) => meus[id].rouba);
    const caso = Math.min(2, ladroes.length); // ninguém, um só, ou vários
    return {
      ganhos: daGalera(meus, (m) => (m.rouba ? (caso === 1 ? 6 : 0) : [3, 0, 2][caso])),
      linhas: daGalera(meus, (m) => (m.rouba ? 'roubou' : 'rachou')),
      revela: { ladroes, caso, gente: Object.keys(meus) },
    };
  },
});

export const sozinho = simultaneo({
  id: 'sozinho', nome: 'Ninguém comigo', tipo: 'treta', min: 2, total: 4, curto: 2, tempo: 10_000, mostra: 5_500,
  resumo: 'Escolhe um número que ninguém mais escolha.',
  como: 'O número só vale se ninguém mais escolher o mesmo.',
  regras: 'Cada um escolhe um número em segredo e ganha esses pontos. Mas se mais alguém escolher o mesmo, ninguém ganha nada. O maior é tentador, e todo mundo sabe disso.',
  titulo: ['lê a mente da galera', 'leem a mente da galera'],
  nova: (ctx) => ({ publico: { ate: Math.min(6, Math.max(3, ctx.ids().length)) } }),
  jogar: (r, id, { n }) => (Number.isInteger(n) && n >= 1 && n <= r.publico.ate ? { n, fim: true } : undefined),
  pontuar(r, meus) {
    const so = (m) => Object.values(meus).filter((o) => o.n === m.n).length === 1;
    return {
      ganhos: daGalera(meus, (m) => (so(m) ? m.n : 0)),
      linhas: daGalera(meus, (m) => (so(m) ? `sozinho no ${m.n}` : `trombou no ${m.n}`)),
      revela: { escolhas: daGalera(meus, (m) => m.n) },
    };
  },
});

const MAOS = ['pedra', 'papel', 'tesoura'];
export const jokenpo = simultaneo({
  id: 'jokenpo', nome: 'Pedra, papel, tesoura', tipo: 'treta', min: 2, total: 3, curto: 2, tempo: 6_000, mostra: 4_500,
  resumo: 'Todo mundo contra todo mundo.', como: 'Uma mão só contra a sala inteira.',
  regras: 'Cada um escolhe a sua mão, e todas aparecem juntas. Tu ganha 1 ponto por pessoa que derrotar. É rápido: tu tem 6 segundos.',
  titulo: ['tem a mão abençoada', 'têm a mão abençoada'],
  nova: () => ({ publico: {} }),
  jogar: (r, id, { mao }) => (MAOS[mao] ? { mao, fim: true } : undefined),
  pontuar: (r, meus) => ({
    ganhos: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, Object.values(meus).filter((o) => (m.mao - o.mao + 3) % 3 === 1).length])),
    linhas: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, MAOS[m.mao]])),
    revela: { maos: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.mao])) },
  }),
});

const CASAS = 20;
export const campo = simultaneo({
  id: 'campo', nome: 'Só mais uma', tipo: 'treta', min: 2, total: 3, tempo: 16_000, mostra: 5_000, aovivo: true,
  resumo: 'Abre tampinha até a coragem acabar.', como: 'Abre à vontade, mas para antes da bomba.',
  regras: 'São 20 tampinhas e 4 bombas escondidas. Cada tampinha boa vale 1 ponto, mas se abrir uma bomba tu perde tudo da rodada. Para quando quiser pra garantir.',
  titulo: ['sabe a hora de parar', 'sabem a hora de parar'],
  nova: () => ({ bombas: embaralha([...Array(CASAS).keys()]).slice(0, 4), publico: { casas: CASAS } }),
  ver: (r, id, meus) => ({ andamento: Object.fromEntries(Object.entries(meus).map(([x, m]) => [x, m.boom ? 'boom' : `${m.abertas.length}${m.fim ? ' ok' : ''}`])) }),
  jogar(r, id, { casa, parar }, meu) {
    const abertas = meu.abertas ?? [];
    if (parar) return { abertas, fim: true };
    if (!Number.isInteger(casa) || casa < 0 || casa >= CASAS || abertas.includes(casa)) return undefined;
    if (r.bombas.includes(casa)) return { abertas, boom: casa, fim: true };
    const todas = [...abertas, casa];
    return { abertas: todas, fim: todas.length === CASAS - r.bombas.length };
  },
  // Quem não parou a tempo leva só metade: indeciso também paga.
  pontuar: (r, meus) => ({
    ganhos: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.boom != null ? 0 : m.fim ? m.abertas.length : Math.floor(m.abertas.length / 2)])),
    linhas: Object.fromEntries(Object.entries(meus).map(([id, m]) => [id, m.boom != null ? `explodiu com ${m.abertas.length}` : m.fim ? 'parou a tempo' : 'não parou, levou metade'])),
    revela: { bombas: r.bombas },
  }),
});

const DADOS = 2;
const PENSAR = 15_000;
export const dado = {
  id: 'dado', nome: 'Dado mentiroso', tipo: 'treta', min: 2,
  resumo: 'Tu só vê os teus dados. O resto é papo.', como: 'Aumenta a aposta ou duvida de quem apostou.',
  regras: 'Cada um tem 2 dados escondidos. Na tua vez, diz quantos dados de um número existem na mesa toda, sempre subindo a aposta. Se achar que é mentira, duvida. Quem errar perde um dado, e quem ficar sem dado tá fora.',
  criar(ctx) {
    let ordem = embaralha(ctx.ids());
    const quantos = Object.fromEntries(ordem.map((id) => [id, DADOS]));
    let dados;
    let numero = 0;
    let fase;
    let vez = ordem[0];
    let aposta; // { q, f, de }
    let fim; // { aposta, tem, duvidou, perdeu }

    const vivos = () => ordem.filter((id) => quantos[id] > 0);
    const naMesa = () => vivos().reduce((n, id) => n + quantos[id], 0);
    const depois = (id) => {
      const i = ordem.indexOf(id);
      for (let k = 1; k <= ordem.length; k++) if (quantos[ordem[(i + k) % ordem.length]] > 0) return ordem[(i + k) % ordem.length];
    };
    const rolar = () => {
      if (vivos().length < 2 || numero === (ctx.curto ? 2 : 10)) return fechar();
      numero++;
      dados = Object.fromEntries(vivos().map((id) => [id, Array.from({ length: quantos[id] }, () => 1 + randomInt(6)).sort()]));
      aposta = null;
      fim = null;
      fase = 'aposta';
      ctx.fase(PENSAR, demorou);
    };
    const demorou = () => {
      if (aposta) return duvidar(vez);
      apostar(vez, 1, sorteia(dados[vez]));
    };
    const apostar = (id, q, f) => {
      aposta = { q, f, de: id };
      vez = depois(id);
      ctx.fase(PENSAR, demorou);
    };
    const duvidar = (id) => {
      const tem = Object.values(dados).flat().filter((d) => d === aposta.f).length;
      const perdeu = tem >= aposta.q ? id : aposta.de;
      quantos[perdeu]--;
      fim = { ...aposta, tem, duvidou: id, perdeu };
      fase = 'mostra';
      vez = quantos[perdeu] > 0 ? perdeu : depois(perdeu);
      ctx.fase(ctx.curto ? 5_000 : 6_500, rolar);
    };
    const fechar = () => {
      const pontos = podio(quantos);
      const melhores = Object.keys(pontos).filter((id) => pontos[id] === 3);
      ctx.terminar({
        titulo: `${juntar(melhores.map(ctx.nome))} ${melhores.length > 1 ? 'mentem' : 'mente'} sem piscar`,
        detalhe: `Terminou com ${quantos[melhores[0]]} ${quantos[melhores[0]] > 1 ? 'dados' : 'dado'} na mão.`, pontos,
      });
    };
    rolar();
    return {
      ver: (id) => ({
        fase, numero, vez, ordem, quantos, aposta, fim, naMesa: fase === 'mostra' ? Object.values(dados).flat().length : naMesa(),
        dados: fase === 'mostra' ? dados : { [id]: dados[id] ?? [] },
      }),
      agir(id, { acao, q, f }) {
        if (fase !== 'aposta' || id !== vez) return false;
        if (acao === 'duvido' && aposta) return duvidar(id);
        if (acao !== 'aposta' || !Number.isInteger(q) || !Number.isInteger(f) || f < 1 || f > 6 || q < 1 || q > naMesa()) return false;
        if (aposta && !(q > aposta.q || (q === aposta.q && f > aposta.f))) return false;
        apostar(id, q, f);
      },
      saiu(id) {
        const eraVez = id === vez;
        const proximo = depois(id);
        ordem = ordem.filter((x) => x !== id);
        delete quantos[id];
        if (eraVez) vez = proximo;
        // Com dado a menos na mesa a aposta perde o sentido: rola de novo.
        if (fase === 'aposta') { numero--; rolar(); }
      },
    };
  },
};
