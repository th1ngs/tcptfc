import { CORES, DEFS, desenhoDaCara, estampaDaCara } from './caras.js';

export function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, valor] of Object.entries(v)) el.style.setProperty(p, valor);
    else if (k === 'class') el.className = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false));
  return el;
}

// Tampinha de garrafa tem 21 dentes. A nossa também.
const DENTES = 21;
const CONTORNO = (() => {
  const passos = DENTES * 8;
  let d = '';
  for (let i = 0; i < passos; i++) {
    const a = (i / passos) * Math.PI * 2;
    const r = 46.5 + 3 * Math.cos(a * DENTES);
    d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
})();

// Com `cara` sai o rosto do personagem; sem ela, as letras.
export function tampinha(texto, cor = 0, classe = '', cara = null) {
  const [fundo, tinta] = CORES[cor % CORES.length];
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', `tampinha ${classe}`);
  svg.setAttribute('aria-hidden', 'true');
  const peca = (nome, attrs) => {
    const el = document.createElementNS(NS, nome);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
    return el;
  };
  peca('path', { class: 'borda', d: CONTORNO, fill: fundo });
  const estampa = peca('g', {});
  // Volume de metal: sombra embaixo, aro e um brilho em cima.
  peca('path', { d: 'M8 62A44 44 0 0 0 92 62 48 48 0 0 1 8 62Z', fill: '#1a1446', 'fill-opacity': .16 });
  peca('circle', { cx: 50, cy: 50, r: 38, fill: 'none', stroke: tinta, 'stroke-opacity': .2, 'stroke-width': 2.5 });
  peca('path', { d: 'M17 36A36 36 0 0 1 44 14', fill: 'none', stroke: '#fff', 'stroke-opacity': .75, 'stroke-width': 4, 'stroke-linecap': 'round' });
  if (cara) {
    // Só desenhos fixos de caras.js, escolhidos por número.
    estampa.innerHTML = estampaDaCara(cara);
    peca('g', {}).innerHTML = desenhoDaCara(cara);
    return svg;
  }
  const letras = [...texto].slice(0, 2).join('');
  peca('text', {
    // Dentro do canvas a fonte do site não chega: vale esta, que o aparelho já tem.
    'font-family': 'Arial Black, Arial, sans-serif',
    x: 50, y: 51, fill: tinta, 'text-anchor': 'middle', 'dominant-baseline': 'central',
    'font-size': [...letras].length > 1 ? 32 : 46,
  }).textContent = letras.toUpperCase();
  return svg;
}

export const desenhoDentes = CONTORNO;

export const rosto = (j, classe) => tampinha(j.nome ?? '', j.cara?.cor ?? j.cor, classe, j.cara);

export const vibrar = (p) => { try { navigator.vibrate?.(p); } catch { /* sem suporte */ } };
export const quem = (estado, id) => estado.jogadores.find((j) => j.id === id) ?? { nome: 'Quem saiu', cor: 7 };

export function tampinhaLisa(cor) {
  const svg = tampinha('', 0);
  svg.querySelector('.borda').setAttribute('fill', cor);
  return svg;
}

// Os degradês ficam uma vez só na página.
export function porDegrades() {
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${DEFS}</svg>`);
}

// Rosto pronto pra desenhar no canvas. Cada um vira imagem uma vez só.
const imagens = new Map();
export function imagemDe(j) {
  const chave = JSON.stringify([j.cara ?? j.nome, j.cor]);
  let img = imagens.get(chave);
  if (!img) {
    const svg = rosto(j);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('viewBox', '-40 -40 180 160');
    svg.setAttribute('width', '540');
    svg.setAttribute('height', '480');
    const borda = svg.querySelector('.borda');
    borda.setAttribute('stroke', '#1a1446');
    borda.setAttribute('stroke-width', '3');
    svg.insertAdjacentHTML('afterbegin', DEFS);
    img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(svg.outerHTML)}`;
    if (imagens.size > 80) imagens.clear();
    imagens.set(chave, img);
  }
  return img;
}
export function porRosto(ctx, j, x, y, r, giro = 0) {
  const img = imagemDe(j);
  if (!img.complete || !img.naturalWidth) return;
  const e = r / 50;
  ctx.save();
  ctx.translate(x, y);
  if (giro) ctx.rotate(giro);
  ctx.drawImage(img, -90 * e, -90 * e, 180 * e, 160 * e);
  ctx.restore();
}
