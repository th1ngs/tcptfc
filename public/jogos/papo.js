import { h, quem, rosto, vibrar } from '../dom.js';
import { estourar, noMeio, pular } from '../festa.js';
import { contagem, rodadas } from '../motor.js';
import { som } from '../som.js';

export const prefere = rodadas({
  montar({ jogo, joga }) {
    const lados = jogo.lados.map((texto, n) => h('button', {
      class: `lado-escolha time-${n}`, type: 'button', 'aria-pressed': String(jogo.meu?.lado === n), disabled: Boolean(jogo.meu),
      onclick: (e) => {
        joga({ lado: n });
        som.certo();
        vibrar(20);
        pular(e.currentTarget.firstChild);
        lados.forEach((b, i) => { b.disabled = true; b.setAttribute('aria-pressed', String(i === n)); });
      },
    }, h('span', {}, texto)));
    return { el: h('div', { class: 'tela escolha' }, lados[0], h('strong', { class: 'ou' }, 'ou'), lados[1]) };
  },
  mostra(estado) {
    const { jogo } = estado;
    const { votos, maior } = jogo.revela;
    const todos = votos[0].length + votos[1].length || 1;
    return {
      titulo: maior == null ? 'Rachou no meio' : null,
      topo: h('div', { class: 'balanca' }, jogo.lados.map((texto, n) => h('div', { class: `prato time-${n} ${maior === n ? 'ganhou' : ''}`, style: { '--parte': String(votos[n].length / todos) } },
        h('b', {}, texto), h('div', { class: 'carinhas' }, votos[n].map((id) => rosto(quem(estado, id))))))),
    };
  },
});

// Régua em meia-lua: 0 na esquerda, 100 na direita.
const NS = 'http://www.w3.org/2000/svg';
const angulo = (v) => Math.PI * (1 - v / 100);
const ponto = (v, r) => `${(100 + Math.cos(angulo(v)) * r).toFixed(1)} ${(100 - Math.sin(angulo(v)) * r).toFixed(1)}`;
const fatia = (de, ate) => `M100 100L${ponto(Math.max(0, de), 92)}A92 92 0 0 1 ${ponto(Math.min(100, ate), 92)}Z`;
function regua({ alvo = null, agulhas = [], regua: [esq, dir] }) {
  const caixa = h('div', { class: 'regua-meia' });
  const zonas = alvo == null ? '' : [[26, '#ffd9a8'], [18, '#ffb35c'], [10, '#ff8a1f'], [4, '#e0142f']].map(([n, c]) => `<path d="${fatia(alvo - n, alvo + n)}" fill="${c}"/>`).join('');
  caixa.innerHTML = `<svg viewBox="0 -14 200 124" xmlns="${NS}"><path d="M4 100A96 96 0 0 1 196 100Z" fill="#fff" stroke="#1a1446" stroke-width="4"/>${zonas}<g class="agulhas"></g><circle cx="100" cy="100" r="9" fill="#1a1446"/></svg>`;
  const g = caixa.querySelector('.agulhas');
  const por = (lista) => {
    g.replaceChildren(...lista.map(({ v, j }) => {
      const um = document.createElementNS(NS, 'g');
      const linha = document.createElementNS(NS, 'path');
      linha.setAttribute('d', `M100 100L${ponto(v, 78)}`);
      linha.setAttribute('stroke', '#1a1446');
      linha.setAttribute('stroke-width', '4');
      linha.setAttribute('stroke-linecap', 'round');
      const cara = rosto(j);
      const [x, y] = ponto(v, 84).split(' ').map(Number);
      for (const [k, val] of Object.entries({ x: x - 12, y: y - 12, width: 24, height: 24 })) cara.setAttribute(k, val);
      um.append(linha, cara);
      return um;
    }));
  };
  por(agulhas);
  return { el: h('div', {}, caixa, h('div', { class: 'pontas' }, h('b', {}, esq), h('b', {}, dir))), caixa, por };
}

export const sintonia = rodadas({
  montar({ estado, jogo, joga }) {
    const eu = quem(estado, estado.eu);
    const dono = quem(estado, jogo.dono);
    if (jogo.dono === estado.eu) {
      const r = regua({ alvo: jogo.alvo, regua: jogo.regua });
      return { el: h('div', { class: 'tela' }, h('p', { class: 'rotulo' }, 'Só tu tá vendo'), h('h1', { class: 'grande' }, 'Fala uma coisa que caiba no vermelho'), r.el,
        h('p', { class: 'detalhe' }, `Tipo uma comida, um filme ou uma pessoa que fique nesse ponto entre "${jogo.regua[0].toLowerCase()}" e "${jogo.regua[1].toLowerCase()}".`)) };
    }
    let v = jogo.meu?.valor ?? 50;
    const r = regua({ regua: jogo.regua, agulhas: [{ v, j: eu }] });
    let mexendo = false;
    const botao = h('button', { class: 'botao', type: 'button', disabled: Boolean(jogo.meu), onclick: () => { joga({ valor: v }); som.certo(); botao.disabled = true; botao.textContent = 'Travado'; } }, jogo.meu ? 'Travado' : 'Travar aqui');
    const mirar = (e) => {
      if (botao.disabled) return;
      const b = r.caixa.getBoundingClientRect();
      // O centro da meia-lua fica em 100 de 200 na largura e 114 de 124 na altura do desenho.
      const a = Math.atan2(b.top + b.height * (114 / 124) - e.clientY, e.clientX - (b.left + b.width / 2));
      const novo = Math.round(100 - (Math.min(Math.PI, Math.max(0, a < -Math.PI / 2 ? Math.PI : a)) / Math.PI) * 100);
      if (Math.floor(novo / 4) !== Math.floor(v / 4)) som.tique();
      v = novo;
      r.por([{ v, j: eu }]);
    };
    r.caixa.addEventListener('pointerdown', (e) => { mexendo = true; r.caixa.setPointerCapture(e.pointerId); mirar(e); });
    r.caixa.addEventListener('pointermove', (e) => { if (mexendo) mirar(e); });
    r.caixa.addEventListener('pointerup', () => { mexendo = false; });
    r.caixa.tabIndex = 0;
    r.caixa.setAttribute('role', 'slider');
    r.caixa.setAttribute('aria-label', 'Agulha');
    r.caixa.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key];
      if (d && !botao.disabled) { v = Math.min(100, Math.max(0, v + d)); r.por([{ v, j: eu }]); }
    });
    return { el: h('div', { class: 'tela' }, h('p', { class: 'rotulo' }, `Escuta a dica de ${dono.nome}`), h('h1', { class: 'grande' }, 'Arrasta a agulha'), r.el, botao) };
  },
  mostra(estado) {
    const { jogo } = estado;
    return { topo: regua({ alvo: jogo.revela.alvo, regua: jogo.regua, agulhas: Object.entries(jogo.revela.miras).map(([id, v]) => ({ v, j: quem(estado, id) })) }).el };
  },
});

export function mimica({ estado, agir }) {
  const { jogo } = estado;
  const artista = quem(estado, jogo.vez);
  const minha = jogo.vez === estado.eu;
  if (jogo.fase === 'prepara') return [`mimica-${jogo.numero}-p`, () => contagem(estado, 'Mímica', minha ? 'Tua vez! Levanta daí' : `${artista.nome} vai fazer mímica`)];
  if (jogo.fase === 'mostra') {
    const certas = jogo.feitas.filter((f) => f.quem);
    return [`mimica-${jogo.numero}-m`, () => h('div', { class: 'tela' }, h('p', { class: 'rotulo' }, `Vez de ${artista.nome}`),
      h('h1', { class: 'grande' }, certas.length ? `${certas.length} ${certas.length > 1 ? 'acertos' : 'acerto'}` : 'Ninguém entendeu nada'),
      h('ul', { class: 'apuracao' }, jogo.feitas.map((f) => h('li', { class: f.quem ? 'lider' : '' }, h('span', { class: 'quem' }, f.palavra), f.quem ? rosto(quem(estado, f.quem)) : h('small', {}, 'pulou')))))];
  }
  if (!minha) {
    return [`mimica-${jogo.numero}`, () => {
      const conta = h('p', { class: 'detalhe' });
      const atualizar = (e) => { const n = e.jogo.feitas.filter((f) => f.quem).length; conta.textContent = n ? `Já foram ${n}` : 'Grita o que tu acha que é'; };
      atualizar(estado);
      return { el: h('div', { class: 'tela centro' }, rosto(artista, 'enorme dancando'), h('h1', { class: 'grande' }, `Olha pra ${artista.nome}`), conta), atualizar };
    }];
  }
  return [`mimica-${jogo.numero}-${jogo.feitas.length}`, () => h('div', { class: 'tela' },
    h('div', { class: 'carta aberta' }, h('span', { class: 'rotulo' }, 'Faz a mímica de'), h('strong', {}, jogo.palavra)),
    h('section', {}, h('h2', {}, 'Quem acertou?'), h('div', { class: 'votacao' }, estado.jogadores.filter((j) => j.jogando && j.id !== estado.eu).map((j) => h('button', {
      class: 'voto', type: 'button', onclick: (e) => { som.certo(); estourar(...noMeio(e.currentTarget), { n: 20 }); agir('acertou', { alvo: j.id }); },
    }, rosto(j), h('span', {}, j.nome))))),
    h('button', { class: 'discreto', type: 'button', onclick: () => agir('pular') }, 'Pular essa'))];
}

