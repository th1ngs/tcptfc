import { PERGUNTAS } from '../data/blefe.js';
import { embaralha, juntar, podio } from './util.js';

const MIN_OPCOES = 4;
const MAX_TEXTO = 40;

// Tudo em minúscula e sem ponto no fim, senão o jeito de escrever entrega quem é quem.
const arrumar = (texto) => String(texto ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, MAX_TEXTO).toLowerCase().replace(/[\s.!,;]+$/, '');
const chave = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  .replace(/^((um|uma|uns|umas|o|a|os|as|de|do|da)\s+)+/, '').replace(/s$/, '');

export default {
  id: 'blefe',
  tipo: 'papo',
  nome: 'Blefe',
  min: 3,
  resumo: 'Inventa uma mentira e vê quem cai.',
  como: 'Completa o fato com uma mentira convincente.',
  regras: 'Aparece um fato absurdo com um pedaço faltando. Cada um inventa um pedaço falso, e depois todo mundo tenta achar o verdadeiro. Acertou, 2 pontos. Enganou alguém, 1 ponto por pessoa.',

  criar(ctx) {
    const placar = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
    const total = ctx.curto ? 1 : 3;
    let numero = 0;
    let fase;
    let frase;
    let verdade;
    let reserva;
    let mentiras;
    let avisos;
    let opcoes; // { texto, verdade, autores }
    let votos; // id -> posição em `opcoes`
    let ganhos;

    const perguntar = () => {
      if (numero === total) return fechar();
      numero++;
      fase = 'escreve';
      [frase, verdade, reserva] = ctx.sortear('blefe', PERGUNTAS);
      mentiras = {};
      avisos = {};
      opcoes = [];
      votos = {};
      ganhos = {};
      ctx.fase(35_000, abrirVoto);
    };
    const abrirVoto = () => {
      fase = 'voto';
      const juntas = new Map([[chave(verdade), { texto: verdade, verdade: true, autores: [] }]]);
      for (const [id, texto] of Object.entries(mentiras)) {
        const igual = juntas.get(chave(texto));
        if (igual) igual.autores.push(id);
        else juntas.set(chave(texto), { texto, verdade: false, autores: [id] });
      }
      for (const texto of reserva) {
        if (juntas.size >= MIN_OPCOES) break;
        if (!juntas.has(chave(texto))) juntas.set(chave(texto), { texto, verdade: false, autores: [] });
      }
      opcoes = embaralha([...juntas.values()]);
      ctx.fase(18_000, revelar);
    };
    const revelar = () => {
      fase = 'revela';
      for (const [id, n] of Object.entries(votos)) {
        const { verdade: certa, autores } = opcoes[n];
        for (const quem of certa ? [id, id] : autores) ganhos[quem] = (ganhos[quem] ?? 0) + 1;
      }
      for (const [id, n] of Object.entries(ganhos)) placar[id] += n;
      ctx.fase(8_000, perguntar);
    };
    const fechar = () => {
      const pontos = podio(placar);
      const melhores = Object.keys(pontos).filter((id) => pontos[id] === 3);
      ctx.terminar({
        titulo: melhores.length ? `${juntar(melhores.map(ctx.nome))} ${melhores.length > 1 ? 'mentem' : 'mente'} que é uma beleza` : 'Ninguém enganou ninguém',
        detalhe: melhores.length ? `Fez ${placar[melhores[0]]} pontos.` : '',
        pontos,
      });
    };
    const conferir = () => {
      const aqui = ctx.presentes();
      if (!aqui.length) return;
      if (fase === 'escreve' && aqui.every((id) => mentiras[id])) abrirVoto();
      else if (fase === 'voto' && aqui.every((id) => id in votos)) revelar();
    };

    perguntar();

    return {
      ver: (id) => ({
        fase, numero, total, frase, placar,
        minha: mentiras[id] ?? null, aviso: avisos[id] ?? null, votei: votos[id] ?? null,
        prontos: Object.keys(fase === 'escreve' ? mentiras : votos),
        // Quem escreveu e qual é a verdadeira só saem do servidor na revelação.
        opcoes: opcoes.map((o, n) => ({
          texto: o.texto, minha: o.autores.includes(id),
          ...(fase === 'revela' && { verdade: o.verdade, autores: o.autores, votos: Object.keys(votos).filter((v) => votos[v] === n) }),
        })),
        ganhos,
      }),
      agir(id, { acao, texto, n }) {
        if (acao === 'mentira' && fase === 'escreve') {
          const limpo = arrumar(texto);
          avisos[id] = null;
          if (!chave(limpo)) avisos[id] = 'Escreve alguma coisa.';
          else if (chave(limpo) === chave(verdade)) avisos[id] = 'Essa é a verdadeira! Fica quieto e inventa outra.';
          else mentiras[id] = limpo;
        } else if (acao === 'voto' && fase === 'voto' && Number.isInteger(n) && opcoes[n] && !opcoes[n].autores.includes(id)) {
          votos[id] = n;
        } else return false;
        conferir();
      },
      mudouGente: conferir,
      saiu(id) {
        delete placar[id];
        delete mentiras[id];
        delete votos[id];
        delete ganhos[id];
        for (const o of opcoes) o.autores = o.autores.filter((x) => x !== id);
        conferir();
      },
    };
  },
};
