import impostor from './impostor.js';
import provavel from './provavel.js';
import bomba from './bomba.js';
import reflexo from './reflexo.js';
import blefe from './blefe.js';
import rabisco from './rabisco.js';
import guerra from './guerra.js';
import { mimica, prefere, sintonia } from './papo.js';
import { stop } from './palavra.js';
import { cores, mosca, toupeira } from './dedo.js';
import { batata, batatinha, chao, coroa, pinta } from './caos.js';
import { futebol, minhoca, sumo } from './arena.js';
import { torre, voa } from './voo.js';
import { campo, dado, faroeste, jokenpo, racha, sozinho } from './treta.js';

// Pra adicionar um jogo: cria em games/, soma aqui, faz a tela em public/jogos/, o ícone em public/icones.js e a jogada em robo.js.
export const JOGOS = Object.fromEntries([
  batata, coroa, chao, pinta, batatinha, sumo, futebol, minhoca,
  faroeste, racha, sozinho, dado, campo, jokenpo,
  reflexo, guerra, toupeira, voa, torre, mosca, cores,
  impostor, blefe, provavel, prefere, sintonia, mimica,
  bomba, rabisco, stop,
].map((j) => [j.id, j]));

export const TIPOS = [
  ['arena', 'Arena'], ['treta', 'Treta'], ['dedo', 'Dedo'], ['papo', 'Papo'], ['palavra', 'Palavra'],
].map(([id, nome]) => ({ id, nome }));

// Sequências de jogos com placar próprio. `tipos` vazio sorteia de tudo.
export const SELECOES = [
  { id: 'campeonato', nome: 'Campeonato', resumo: 'Um pouco de cada tipo, e sai um campeão.', quantos: 7, tipos: [] },
  { id: 'porrada', nome: 'Porradaria', resumo: 'Arena do começo ao fim.', quantos: 5, tipos: ['arena'] },
  { id: 'traicao', nome: 'Traição', resumo: 'Tiro, roubo e mentira.', quantos: 5, tipos: ['treta', 'papo'] },
  { id: 'maratona', nome: 'Maratona', resumo: 'Doze jogos. Leva água.', quantos: 12, tipos: [] },
];
