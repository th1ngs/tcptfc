import { DICIONARIO } from './games/bomba.js';
import { PERGUNTAS as FATOS } from './data/blefe.js';
import { DE_BOT, PALAVRAS } from './data/rabisco.js';

const palavras = [...DICIONARIO].filter((p) => p.length < 9);
const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];

const acaso = (de, ate) => de + Math.random() * (ate - de);

export const NOMES = ['Zé', 'Nando', 'Tina', 'Beto', 'Lola', 'Caco', 'Duda'];

// O que um bot faria agora, ou null se não for a hora dele. `momento` identifica a decisão, pra não repetir.
export function jogada(e) {
  const j = e.jogo;
  if (e.fase !== 'jogo' || !j?.dentro) return null;
  const momento = [e.rodada, j.fase, j.numero, j.silaba, j.vez, j.aviso, j.batida, j.tentativas, j.coluna, j.palavra, j.aposta?.q, j.aposta?.f, JSON.stringify(j.meu ?? null)].join('/');
  // `demora` em ms, só quando o tempo padrão de pensar não serve.
  const faz = (acao, extra = {}, demora) => ({ momento, acao, extra, demora });
  const outros = e.jogadores.filter((x) => x.jogando && x.id !== e.eu).map((x) => x.id);

  if (j.fase === 'regras') return faz('pronto');
  if (j.id === 'impostor') {
    if (j.fase === 'rodada' && j.vez === e.eu) return faz('proximo', {}, acaso(3_000, 4_500));
    if (j.fase === 'voto') return faz('voto', { alvo: sorteia(outros) });
    if (j.fase === 'chute' && j.souImpostor) return faz('chute', { alvo: sorteia(j.opcoes) });
  }
  if (j.id === 'provavel' && j.fase === 'voto') return faz('voto', { alvo: sorteia([...outros, e.eu]) });
  if (j.id === 'bomba' && j.fase === 'jogando' && j.vez === e.eu) {
    return faz('palavra', { texto: sorteia(palavras.filter((p) => p.includes(j.silaba))) });
  }
  if (j.id === 'reflexo' && j.fase === 'ja') {
    const ms = acaso(230, 580);
    return faz('toque', { ms, numero: j.numero }, ms);
  }
  if (j.id === 'blefe') {
    if (j.fase === 'escreve' && !j.minha) return faz('mentira', { texto: sorteia(FATOS.find(([frase]) => frase === j.frase)[2]) }, acaso(3_000, 9_000));
    if (j.fase === 'voto' && j.votei == null) return faz('voto', { n: sorteia([...j.opcoes.keys()].filter((n) => !j.opcoes[n].minha)) }, acaso(2_000, 6_000));
  }
  if (j.id === 'rabisco') {
    if (j.fase === 'escolhe' && j.vez === e.eu) return faz('escolher', { alvo: j.opcoes.find((p) => DE_BOT[p]) ?? j.opcoes[0] });
    if (j.fase === 'desenha' && j.vez === e.eu) {
      // Se não sabe desenhar a palavra, faz um garrancho mesmo.
      const pontos = DE_BOT[j.palavra] ?? Array.from({ length: 40 }, () => Math.round(acaso(150, 850)));
      return faz('risco', { numero: j.numero, novo: true, cor: 0, grosso: false, pontos });
    }
    if (j.fase === 'desenha' && !j.palavra) {
      const cabe = PALAVRAS.filter((p) => String(p.split(/[\s-]/).map((x) => x.length)) === String(j.tamanho));
      return faz('palpite', { texto: sorteia(cabe) }, acaso(2_500, 6_500));
    }
  }
  if (j.id === 'guerra' && j.fase === 'puxa') return faz('toques', { n: sorteia([1, 1, 2, 2, 3]), numero: j.numero }, acaso(20, 200));
  return deRodada(e, j, faz, outros);
}

const chance = (p) => Math.random() < p;
const comLetra = new Map();
const palavraCom = (letra) => {
  if (!comLetra.has(letra)) comLetra.set(letra, palavras.filter((p) => p[0] === letra && p.length > 3));
  return sorteia(comLetra.get(letra)) ?? '';
};

// Nos jogos de arena quem move o bot é o próprio servidor.
function deRodada(e, j, faz, outros) {
  const numero = j.numero;
  if (j.id === 'mimica' && j.fase === 'atua' && j.vez === e.eu) {
    return chance(.8) ? faz('acertou', { alvo: sorteia(outros) }, acaso(4_000, 9_000)) : faz('pular', {}, acaso(3_000, 6_000));
  }
  if (j.id === 'stop') {
    if (j.fase === 'escreve') return faz('escreve', { textos: j.colunas.map(() => (chance(.8) ? palavraCom(j.letra.toLowerCase()) : '')) }, acaso(9_000, 25_000));
    return null;
  }
  if (j.id === 'dado' && j.fase === 'aposta' && j.vez === e.eu) {
    const meus = j.dados[e.eu] ?? [];
    const contar = (f) => meus.filter((n) => n === f).length;
    const demora = acaso(1_800, 4_000);
    if (!j.aposta) return faz('aposta', { q: Math.max(1, contar(meus[0])), f: meus[0] ?? 1 }, demora);
    const { q, f } = j.aposta;
    const espero = contar(f) + (j.naMesa - meus.length) / 6;
    if (q >= j.naMesa || q > espero + acaso(.3, 1.5)) return faz('duvido', {}, demora);
    const maior = [6, 5, 4, 3, 2, 1].find((n) => n > f && contar(n));
    return faz('aposta', maior ? { q, f: maior } : { q: q + 1, f: sorteia(meus) ?? f }, demora);
  }
  if (j.fase !== 'joga' || j.meu?.fim) return null;
  const joga = (extra, demora) => faz('joga', { numero, ...extra }, demora);
  const resta = j.resta ?? 20_000;
  switch (j.id) {
    case 'prefere': return joga({ lado: sorteia([0, 1]) }, acaso(1_500, 6_000));
    case 'sintonia': return j.dono === e.eu ? null : joga({ valor: Math.round(acaso(5, 95)) }, acaso(7_000, 14_000));
    case 'jokenpo': return joga({ mao: sorteia([0, 1, 2]) }, acaso(800, 3_500));
    case 'racha': return joga({ rouba: chance(.35) }, acaso(1_500, 6_000));
    case 'sozinho': return joga({ n: 1 + Math.floor(Math.random() * j.ate) }, acaso(1_000, 5_000));
    case 'faroeste': {
      const ms = acaso(650, 1_900);
      return joga({ alvo: sorteia(j.ordem.filter((id) => id !== e.eu)), ms }, j.espera + ms);
    }
    case 'campo': {
      const abertas = j.meu?.abertas ?? [];
      if (abertas.length && chance(abertas.length * .12)) return joga({ parar: true }, acaso(700, 1_500));
      return joga({ casa: sorteia(Array.from({ length: j.casas }, (_, n) => n).filter((n) => !abertas.includes(n))) }, acaso(700, 1_600));
    }
    case 'mosca': { const valor = j.alvo + acaso(-900, 900); return joga({ valor }, valor); }
    case 'toupeira': { const a = Math.round(acaso(7, 16)); const erros = Math.round(acaso(0, 3)); return joga({ a, e: erros, valor: a - erros * 2, fim: true }, Math.min(resta, j.duracao)); }
    case 'cores': return joga({ a: Math.round(acaso(6, 13)), e: Math.round(acaso(0, 3)), fim: true }, Math.min(resta, j.duracao));
    case 'voa': { const demora = acaso(5_000, 22_000); return joga({ valor: Math.floor(demora / 1_500), fim: true }, demora); }
    case 'torre': { const demora = acaso(8_000, 24_000); return joga({ valor: Math.floor(demora / 1_400), fim: true }, demora); }
    default: return null;
  }
}
