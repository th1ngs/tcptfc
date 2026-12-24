import { h, rosto, vibrar } from './dom.js';
import { estourar, noMeio, pular } from './festa.js';
import { icone } from './icones.js';
import { som } from './som.js';

export const plural = (n, um, varios) => `${n} ${Math.abs(n) === 1 ? um : varios}`;

// Sorteio com semente: a mesma semente dá o mesmo jogo em todos os celulares.
export function semente(n) {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 3, 2, 1. Conta pelo relógio que veio do servidor.
export function contagem(estado, nomeJogo, dica) {
  const ate = performance.now() + (estado.jogo.resta ?? 0);
  const numero = h('strong', { class: 'contagem' });
  let ultimo = null;
  const passar = () => {
    const n = Math.ceil((ate - performance.now()) / 1000);
    if (n === ultimo || n < 1) return;
    ultimo = n;
    if (n > 3) return;
    numero.textContent = String(n);
    pular(numero);
    som.conta();
  };
  const relogio = setInterval(passar, 60);
  passar();
  const { numero: rodada, total } = estado.jogo;
  return {
    el: h('div', { class: 'tela centro preparo' }, icone(estado.jogo.id, 'gigantesco'),
      h('div', {}, h('p', { class: 'rotulo' }, total > 1 ? `Rodada ${rodada} de ${total}` : nomeJogo), h('h1', { class: 'grande' }, dica ?? nomeJogo)), numero),
    atualizar() {},
    sair() { clearInterval(relogio); som.vai(); },
  };
}

// Quem já terminou acende; quem falta fica apagado.
export function faixaProntos(estado) {
  const { prontos, dono } = estado.jogo;
  return h('div', { class: 'prontos' }, estado.jogadores.filter((j) => j.jogando && j.id !== dono)
    .map((j) => h('span', { class: prontos.includes(j.id) ? 'ja' : '', title: j.nome }, rosto(j))));
}

export function resultado(estado, { topo, titulo } = {}) {
  const { jogo } = estado;
  const gente = estado.jogadores.filter((j) => j.jogando)
    .sort((a, b) => (jogo.ganhos[b.id] ?? 0) - (jogo.ganhos[a.id] ?? 0) || (jogo.placar[b.id] ?? 0) - (jogo.placar[a.id] ?? 0));
  const melhor = Math.max(0, ...Object.values(jogo.ganhos));
  const euGanhei = melhor > 0 && jogo.ganhos[estado.eu] === melhor;
  const el = h('div', { class: 'tela resultado' },
    jogo.total > 1 ? h('p', { class: 'rotulo' }, `Rodada ${jogo.numero} de ${jogo.total}`) : null,
    titulo ? h('h1', { class: 'grande' }, titulo) : null,
    topo,
    h('ol', { class: `placar entrando ${gente.length > 5 ? 'apertado' : ''}` }, gente.map((j, i) => {
      const n = jogo.ganhos[j.id] ?? 0;
      return h('li', { class: `${n && n === melhor ? 'melhor' : ''} ${j.id === estado.eu ? 'eu-mesmo' : ''}`, style: { '--i': String(i) } },
        rosto(j), h('span', { class: 'quem' }, j.nome, jogo.linhas?.[j.id] || !(j.id in jogo.ganhos) ? h('small', {}, jogo.linhas?.[j.id] ?? 'não jogou') : null),
        h('span', { class: 'ganho' }, n > 0 ? `+${n}` : ''), h('span', { class: 'pts' }, String(jogo.placar[j.id] ?? 0)));
    })));
  return {
    el,
    atualizar() {},
    pronta() {
      if (euGanhei) {
        som.certo();
        vibrar(40);
        const meu = el.querySelector('.eu-mesmo .tampinha');
        if (meu) setTimeout(() => meu.isConnected && estourar(...noMeio(meu), { n: 18 }), 350);
      } else som.pop();
    },
  };
}

/*
 * Tela dos jogos em rodadas. O jogo passa:
 *   dica(jogo)          frase da contagem
 *   montar({ estado, jogo, joga, eco, resta }) -> { el, atualizar?, evento?, pronta?, sair? }
 *   mostra(estado)      -> { titulo, topo } do resultado
 */
export const rodadas = ({ dica, montar, mostra, semFaixa }) => ({ estado, agir, jogos }) => {
  const { jogo } = estado;
  const { numero, fase } = jogo;
  const nome = jogos.find((j) => j.id === jogo.id)?.nome ?? '';
  if (fase === 'prepara') return [`${jogo.id}-${numero}-p`, () => contagem(estado, nome, dica?.(jogo))];
  if (fase === 'mostra') return [`${jogo.id}-${numero}-m`, () => resultado(estado, mostra?.(estado))];
  return [`${jogo.id}-${numero}-j`, () => {
    const dentro = montar({
      estado, jogo, resta: jogo.resta ?? 0,
      joga: (dados) => agir('joga', { numero, ...dados }),
      eco: (...d) => agir('eco', { numero, d }),
    });
    if (semFaixa) return dentro;
    const pe = h('div', { class: 'pe' }, faixaProntos(estado));
    dentro.el.append(pe);
    return { ...dentro, atualizar: (novo) => { pe.replaceChildren(faixaProntos(novo)); dentro.atualizar?.(novo); } };
  }];
};

// Botão que responde no toque, sem esperar o dedo levantar. Teclado também funciona.
export const rapido = (props, fazer, ...filhos) => h('button', {
  type: 'button', ...props,
  onpointerdown: (e) => { e.preventDefault(); fazer(e); },
  onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); fazer(e); } },
}, ...filhos);

/*
 * Palco de canvas com tamanho lógico fixo, que cabe inteiro no espaço que tiver.
 * `desenhar(ctx, dt, agora)` roda a cada quadro, já na escala lógica.
 */
export function palco({ l, a, desenhar, classe = '' }) {
  const tela = h('canvas', { class: `palco ${classe}` });
  const caixa = h('div', { class: 'palco-caixa' }, tela);
  const ctx = tela.getContext('2d');
  let vivo = true;
  let antes = performance.now();
  const medir = () => {
    const e = Math.min(caixa.clientWidth / l, caixa.clientHeight / a);
    if (!(e > 0)) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    tela.style.width = `${l * e}px`;
    tela.style.height = `${a * e}px`;
    tela.width = Math.round(l * e * dpr);
    tela.height = Math.round(a * e * dpr);
  };
  const olheiro = new ResizeObserver(medir);
  olheiro.observe(caixa);
  const girar = (agora) => {
    if (!vivo) return;
    const dt = Math.min(.05, (agora - antes) / 1000);
    antes = agora;
    if (tela.width > 1) {
      ctx.setTransform(tela.width / l, 0, 0, tela.height / a, 0, 0);
      desenhar(ctx, dt, agora);
    }
    requestAnimationFrame(girar);
  };
  requestAnimationFrame(girar);
  return { el: caixa, tela, sair() { vivo = false; olheiro.disconnect(); } };
}

