import { CATEGORIAS } from '../data/impostor.js';
import { contar, embaralha, sorteia } from './util.js';

const TEMAS = Object.entries(CATEGORIAS).flatMap(([tema, palavras]) => palavras.map((palavra) => ({ tema, palavra })));

const OLHAR = 6_000;
const RODADA = 30_000;
const VOTO = 15_000;
const CHUTE = 10_000;

export default {
  id: 'impostor',
  tipo: 'papo',
  nome: 'Impostor',
  min: 3,
  minGente: 3,
  resumo: 'Todo mundo sabe a palavra, menos um.',
  como: 'Na tua vez, pergunta pra alguém sobre a palavra, em voz alta.',
  regras: 'Todo mundo vê a mesma palavra, menos o impostor. Cada um tem uma rodada de 30 segundos: escolhe alguém da mesa e faz uma pergunta sobre a palavra, em voz alta. Depois todo mundo vota. Se o impostor cair, ainda se salva adivinhando a palavra.',

  criar(ctx) {
    const { tema, palavra } = ctx.sortear('impostor', TEMAS);
    const ordem = embaralha(ctx.ids());
    const impostor = sorteia(ordem);
    let fila = ordem; // uma rodada pra cada um perguntar
    let i = 0;
    let fase = 'olha';
    const querVotar = new Set();
    let votos = {};
    let opcoes = [];

    // Bot não pede votação, então também não conta na maioria.
    const precisa = () => Math.floor(ctx.presentes().filter((id) => !ctx.bot(id)).length / 2) + 1;

    // O jogo só diz de quem é a vez: a pergunta e a resposta são na conversa.
    const perguntar = () => {
      const aqui = ctx.presentes();
      while (i < fila.length && !aqui.includes(fila[i])) i++;
      if (i >= fila.length) return abrirVoto();
      fase = 'rodada';
      ctx.fase(RODADA, passar);
    };

    const passar = () => {
      i++;
      perguntar();
    };

    const abrirVoto = () => {
      fase = 'voto';
      ctx.fase(VOTO, apurar);
    };

    const apurar = () => {
      const total = contar(votos);
      const maior = Math.max(0, ...Object.values(total));
      const maisVotados = Object.keys(total).filter((id) => total[id] === maior);
      if (maisVotados.length === 1 && maisVotados[0] === impostor) {
        fase = 'chute';
        const outras = embaralha(CATEGORIAS[tema].filter((p) => p !== palavra)).slice(0, 5);
        opcoes = embaralha([palavra, ...outras]);
        ctx.fase(CHUTE, () => fechar(null));
      } else fechar();
    };

    const fechar = (chute) => {
      const nome = ctx.nome(impostor);
      const acertaram = Object.keys(votos).filter((id) => votos[id] === impostor);
      const pontos = {};
      let titulo;
      if (fase !== 'chute') {
        titulo = `${nome} era o impostor e escapou`;
        pontos[impostor] = 3;
        for (const id of acertaram) pontos[id] = 1;
      } else if (chute === palavra) {
        titulo = `${nome} caiu, mas adivinhou a palavra`;
        pontos[impostor] = 2;
        for (const id of acertaram) pontos[id] = 1;
      } else {
        titulo = `Pegaram o impostor: ${nome}`;
        for (const id of ctx.ids()) if (id !== impostor) pontos[id] = votos[id] === impostor ? 2 : 1;
      }
      ctx.terminar({ titulo, detalhe: `A palavra era ${palavra}.`, pontos });
    };

    const conferir = () => {
      const aqui = ctx.presentes();
      if (!aqui.length) return;
      if (fase === 'rodada' && aqui.filter((id) => querVotar.has(id)).length >= precisa()) abrirVoto();
      else if (fase === 'rodada' && !aqui.includes(fila[i])) perguntar();
      else if (fase === 'voto' && aqui.every((id) => votos[id])) apurar();
    };

    ctx.fase(OLHAR, perguntar);

    return {
      ver: (id) => ({
        fase, tema,
        souImpostor: id === impostor,
        palavra: id === impostor ? null : palavra,
        numero: i + 1, total: fila.length,
        vez: fase === 'rodada' ? fila[i] : null, depois: fase === 'rodada' ? fila[i + 1] ?? null : null,
        queroVotar: querVotar.has(id), querem: querVotar.size, precisa: precisa(),
        votei: votos[id] ?? null, jaVotaram: Object.keys(votos),
        // Só na hora do chute a identidade do impostor pode ir pros outros celulares.
        chutador: fase === 'chute' ? impostor : null,
        opcoes: fase === 'chute' && id === impostor ? opcoes : [],
      }),
      agir(id, { acao, alvo }) {
        if (acao === 'proximo' && fase === 'rodada' && fila[i] === id) return passar();
        if (acao === 'votar' && fase === 'rodada') querVotar.add(id);
        else if (acao === 'voto' && fase === 'voto' && alvo !== id && ctx.ids().includes(alvo)) votos[id] = alvo;
        else if (acao === 'chute' && fase === 'chute' && id === impostor && opcoes.includes(alvo)) return fechar(alvo);
        else return false;
        conferir();
      },
      mudouGente: conferir,
      saiu(id) {
        if (id === impostor) return ctx.terminar({ titulo: 'O impostor fugiu da sala', detalhe: `A palavra era ${palavra}.`, pontos: {} });
        const eraAVez = fila[i] === id;
        fila = fila.filter((x, k) => k < i || x !== id);
        querVotar.delete(id);
        votos = Object.fromEntries(Object.entries(votos).filter(([quem, em]) => quem !== id && em !== id));
        // Se era a vez de quem saiu, o próximo da fila assume com a rodada inteira.
        if (fase === 'rodada' && eraAVez) perguntar();
        else conferir();
      },
    };
  },
};
