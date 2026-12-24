import { randomInt } from 'node:crypto';

export { randomInt };

export const sorteia = (lista) => lista[randomInt(lista.length)];

export function embaralha(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// 3, 2 e 1 ponto pros três primeiros lugares. Empate divide o mesmo lugar; quem zerou não ganha.
export function podio(placar) {
  const notas = [...new Set(Object.values(placar))].filter((n) => n > 0).sort((a, b) => b - a);
  const pontos = {};
  for (const [id, nota] of Object.entries(placar)) {
    const lugar = notas.indexOf(nota);
    pontos[id] = lugar >= 0 && lugar < 3 ? 3 - lugar : 0;
  }
  return pontos;
}

export const juntar = (nomes) =>
  nomes.length < 2 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;

export function contar(votos) {
  const total = {};
  for (const alvo of Object.values(votos)) total[alvo] = (total[alvo] ?? 0) + 1;
  return total;
}
