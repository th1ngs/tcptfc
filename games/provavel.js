import { PERGUNTAS } from '../data/provavel.js';
import { contar, juntar, podio } from './util.js';

export default {
  id: 'provavel',
  tipo: 'papo',
  nome: 'Quem é mais provável',
  min: 3,
  resumo: 'A sala aponta o dedo pra alguém.',
  como: 'Vota em quem a maioria vai votar.',
  regras: 'Aparece uma pergunta e todo mundo vota em alguém, até em si mesmo. Marca quem votou igual à maioria.',

  criar(ctx) {
    const acertos = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
    const total = ctx.curto ? 2 : 5;
    let numero = 0;
    let fase;
    let pergunta;
    let votos;
    let maisVotados;

    const perguntar = () => {
      if (numero === total) return fechar();
      numero++;
      fase = 'voto';
      votos = {};
      maisVotados = [];
      pergunta = ctx.sortear('provavel', PERGUNTAS);
      ctx.fase(12_000, revelar);
    };
    const revelar = () => {
      fase = 'revela';
      const soma = contar(votos);
      const maior = Math.max(0, ...Object.values(soma));
      maisVotados = Object.keys(soma).filter((id) => soma[id] === maior);
      for (const [id, alvo] of Object.entries(votos)) if (maisVotados.includes(alvo)) acertos[id]++;
      ctx.fase(5_500, perguntar);
    };
    const fechar = () => {
      const pontos = podio(acertos);
      const melhores = Object.keys(pontos).filter((id) => pontos[id] === 3);
      ctx.terminar({
        titulo: melhores.length ? `${juntar(melhores.map(ctx.nome))} ${melhores.length > 1 ? 'conhecem' : 'conhece'} bem a turma` : 'Ninguém votou em nada',
        detalhe: melhores.length ? `Votou com a maioria em ${acertos[melhores[0]]} de ${total}.` : '',
        pontos,
      });
    };
    const conferir = () => {
      const aqui = ctx.presentes();
      if (fase === 'voto' && aqui.length && aqui.every((id) => votos[id])) revelar();
    };

    perguntar();

    return {
      ver: (id) => ({
        fase, numero, total, pergunta, maisVotados,
        votei: votos[id] ?? null, jaVotaram: Object.keys(votos),
        votos: fase === 'revela' ? votos : null,
      }),
      agir(id, { acao, alvo }) {
        if (acao !== 'voto' || fase !== 'voto' || !ctx.ids().includes(alvo)) return false;
        votos[id] = alvo;
        conferir();
      },
      mudouGente: conferir,
      saiu(id) {
        delete acertos[id];
        votos = Object.fromEntries(Object.entries(votos).filter(([quem, em]) => quem !== id && em !== id));
        maisVotados = maisVotados.filter((x) => x !== id);
        conferir();
      },
    };
  },
};
