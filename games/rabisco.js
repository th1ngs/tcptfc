import { PALAVRAS } from '../data/rabisco.js';
import { embaralha, juntar, podio } from './util.js';

const TEMPO = 45_000;
const MAX_PONTOS = 9_000;
const MAX_TRACOS = 600;
const POR_RECADO = 240;
export const TINTAS = 8;

const chave = (texto) => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

// Errou por uma letra só?
function quase(a, b) {
  if (Math.abs(a.length - b.length) > 1 || b.length < 4) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const resto = (n, m) => a.slice(i + n) === b.slice(i + m);
  return resto(1, 1) || resto(1, 0) || resto(0, 1);
}

export default {
  id: 'rabisco',
  tipo: 'palavra',
  nome: 'Rabisco',
  min: 2,
  resumo: 'Um desenha, o resto adivinha.',
  como: 'Um desenha com o dedo, os outros digitam.',
  regras: 'Na tua vez, escolhe uma palavra e desenha com o dedo, sem escrever nada. Os outros digitam o que acham que é. Quanto antes acertar, mais pontos, e quem desenhou ganha por cada acerto.',

  criar(ctx) {
    const placar = Object.fromEntries(ctx.ids().map((id) => [id, 0]));
    let fila = ctx.curto ? [ctx.vezDeQuem(ctx.ids())] : embaralha(ctx.ids());
    let numero = 0;
    let fase;
    let vez;
    let opcoes;
    let palavra;
    let tracos; // { cor, grosso, pontos }
    let quantos; // números guardados no desenho
    let acertaram;
    let palpites;
    let avisos;
    let tentativas;
    let ganhos;

    const outros = () => ctx.ids().filter((id) => id !== vez);

    const proximo = () => {
      if (!fila.length) return fechar();
      vez = fila.shift();
      numero++;
      fase = 'escolhe';
      opcoes = [1, 2, 3].map(() => ctx.sortear('rabisco', PALAVRAS));
      palavra = null;
      tracos = [];
      quantos = 0;
      acertaram = [];
      palpites = [];
      avisos = {};
      tentativas = {};
      ganhos = {};
      ctx.fase(8_000, () => desenhar(opcoes[0]));
    };
    const desenhar = (escolhida) => {
      palavra = escolhida;
      fase = 'desenha';
      ctx.fase(TEMPO, mostrar);
    };
    const mostrar = () => {
      fase = 'mostra';
      acertaram.forEach((id, i) => { ganhos[id] = Math.max(1, 3 - i); });
      if (acertaram.length) ganhos[vez] = Math.min(3, acertaram.length);
      for (const [id, n] of Object.entries(ganhos)) if (id in placar) placar[id] += n;
      ctx.fase(4_500, proximo);
    };
    const fechar = () => {
      const pontos = podio(placar);
      const melhores = Object.keys(pontos).filter((id) => pontos[id] === 3);
      ctx.terminar({
        titulo: melhores.length ? `${juntar(melhores.map(ctx.nome))} ${melhores.length > 1 ? 'mandam' : 'manda'} no rabisco` : 'Ninguém entendeu desenho nenhum',
        detalhe: melhores.length ? `Fez ${placar[melhores[0]]} pontos desenhando e adivinhando.` : '',
        pontos,
      });
    };
    const conferir = () => {
      const aqui = ctx.presentes().filter((id) => id !== vez);
      if (fase === 'desenha' && aqui.length && aqui.every((id) => acertaram.includes(id))) mostrar();
    };
    const mandarTudo = (ids) => ctx.mandar(ids, { t: 'desenho', numero, tracos });

    // Riscos não passam pelo estado da sala: seriam pesados demais pra repetir a cada pedacinho.
    const riscar = ({ novo, cor, grosso, pontos }) => {
      if (!Array.isArray(pontos) || !pontos.length || pontos.length % 2 || pontos.length > POR_RECADO) return;
      if (!pontos.every((p) => Number.isInteger(p) && p >= 0 && p <= 1000)) return;
      if (quantos + pontos.length > MAX_PONTOS * 2) return;
      if (novo || !tracos.length) {
        if (tracos.length >= MAX_TRACOS || !Number.isInteger(cor) || cor < 0 || cor >= TINTAS) return;
        tracos.push({ cor, grosso: Boolean(grosso), pontos: [] });
      }
      const traco = tracos.at(-1);
      traco.pontos.push(...pontos);
      quantos += pontos.length;
      ctx.mandar(outros(), { t: 'risco', numero, novo: traco.pontos.length === pontos.length, cor: traco.cor, grosso: traco.grosso, pontos });
    };

    proximo();

    return {
      ver: (id) => ({
        fase, numero, total: numero + fila.length, vez, placar, acertaram, ganhos,
        opcoes: fase === 'escolhe' && id === vez ? opcoes : [],
        palavra: palavra && (id === vez || fase === 'mostra' || acertaram.includes(id)) ? palavra : null,
        // Só o tamanho de cada pedaço: "guarda-chuva" vira [6, 5].
        tamanho: palavra ? palavra.split(/[\s-]/).map((p) => p.length) : [],
        palpites: palpites.slice(-4), aviso: avisos[id] ?? null, tentativas: tentativas[id] ?? 0,
      }),
      agir(id, msg) {
        const { acao } = msg;
        if (acao === 'desenho') { mandarTudo([id]); return false; }
        if (id === vez) {
          if (acao === 'escolher' && fase === 'escolhe' && opcoes.includes(msg.alvo)) return desenhar(msg.alvo);
          if (fase !== 'desenha' || msg.numero !== numero) return false;
          if (acao === 'risco') riscar(msg);
          else if (acao === 'desfazer' || acao === 'limpar') {
            tracos = acao === 'limpar' ? [] : tracos.slice(0, -1);
            quantos = tracos.reduce((n, t) => n + t.pontos.length, 0);
            mandarTudo(outros());
          }
          return false;
        }
        if (acao !== 'palpite' || fase !== 'desenha' || acertaram.includes(id)) return false;
        const texto = String(msg.texto ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 24);
        if (!chave(texto)) return false;
        tentativas[id] = (tentativas[id] ?? 0) + 1;
        avisos[id] = null;
        if (chave(texto) === chave(palavra)) {
          acertaram.push(id);
          palpites.push({ id, certo: true });
        } else {
          // Quem quase acertou é avisado sozinho; o palpite não vai pra sala, pra não entregar.
          if (quase(chave(texto), chave(palavra))) avisos[id] = `"${texto}" tá quase`;
          else palpites.push({ id, texto });
        }
        conferir();
      },
      mudouGente: conferir,
      saiu(id) {
        delete placar[id];
        delete ganhos[id];
        fila = fila.filter((x) => x !== id);
        acertaram = acertaram.filter((x) => x !== id);
        palpites = palpites.filter((p) => p.id !== id);
        if (id === vez && fase !== 'mostra') proximo();
        else conferir();
      },
    };
  },
};
