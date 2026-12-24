import { h, porRosto, quem, vibrar } from '../dom.js';
import { estourar, subir, tremer } from '../festa.js';
import { palco, resultado } from '../motor.js';
import { som } from '../som.js';
import { alavanca, anel, barulho, marcaEu, N, naTela, sombra, telaArena, texto, TINTAS } from './arena.js';

const T = 1000;
const BEIRA = 34; // sobra em volta da arena, pra seta e coroa não cortarem
const PALCO = T + BEIRA * 2;
const R = 50;
const segundos = (tiques) => (tiques / 20).toFixed(1).replace('.', ',');

/*
 * Arena quadrada com alavanca. O jogo passa:
 *   chao(ctx, dt, agora)               o fundo, já na escala do mundo
 *   gente(ctx, linha, agora, solto)    por cima de cada tampinha (opcional)
 *   lado(q, antes)                     texto do canto
 *   quadro(q, antes, ponto, p)         sons e festa quando chega quadro (opcional)
 */
function quadrada(tudo, dica, ajuda, montar) {
  const { estado } = tudo;
  if (estado.jogo.fase === 'mostra') return [`${estado.jogo.id}-${estado.jogo.numero}-m`, () => resultado(estado)];
  return telaArena(tudo, dica, (base) => {
    const { quadros, inicio, mandar } = base;
    const controle = alavanca(mandar);
    const canto = h('span', { class: 'fogo' });
    const ponto = (x, y) => naTela(p.tela, x + BEIRA, y + BEIRA, PALCO, PALCO);
    const jogo = montar({ ...base, estado, ponto, canto });
    const p = palco({
      l: PALCO, a: PALCO,
      desenhar(ctx, dt, agora) {
        ctx.clearRect(0, 0, PALCO, PALCO);
        ctx.save();
        ctx.translate(BEIRA, BEIRA);
        jogo.chao(ctx, dt, agora);
        const pos = [...quadros.em(agora, (q) => q.p).values()];
        if (!jogo.voa) for (const [, x, y] of pos) sombra(ctx, x, y, R);
        for (const linha of pos) {
          const [id, x, y, recarga] = linha;
          const alto = jogo.voa?.(linha) ?? 0;
          if (jogo.voa) sombra(ctx, x, y + alto * .6, R);
          jogo.antes?.(ctx, linha, agora);
          porRosto(ctx, quem(estado, id), x, y - alto, R + 2 + alto * .12);
          jogo.gente?.(ctx, linha, agora);
          if (id === estado.eu) marcaEu(ctx, x, y - alto, R, recarga, agora);
        }
        jogo.cima?.(ctx, dt, agora);
        inicio.desenhar(ctx, agora, T / 2, T / 2, dica);
        ctx.restore();
      },
    });
    const el = h('div', { class: 'tela arena' }, h('div', { class: 'placarzinho' }, h('span', {}, ajuda), canto), p.el, controle.base, controle.raio);
    controle.ligar(el);
    return {
      el,
      quadro(q, antes) {
        barulho(p, q.b);
        jogo.quadro?.(q, antes, p, controle);
      },
      sair() { p.sair(); controle.sair(); },
    };
  });
}

const parede = (ctx) => { ctx.strokeStyle = N; ctx.lineWidth = 14; ctx.strokeRect(0, 0, T, T); };
function xadrez(ctx, a, b, n = 8) {
  const l = T / n;
  for (let i = 0; i < n * n; i++) { ctx.fillStyle = (i + Math.floor(i / n)) % 2 ? a : b; ctx.fillRect((i % n) * l, Math.floor(i / n) * l, l + 1, l + 1); }
}
// Quem sumiu do quadro caiu ou explodiu.
const sumidos = (q, antes) => (antes?.p ?? []).filter((v) => !q.p.some((o) => o[0] === v[0]));

/* ---------- Batata quente ---------- */
function bombinha(ctx, x, y, r, agora, pressa) {
  const bate = 1 + Math.sin(agora / (pressa ? 45 : 130)) * (pressa ? .16 : .07);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(bate, bate);
  ctx.fillStyle = pressa && Math.floor(agora / 90) % 2 ? '#ff4b3e' : N;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 7; ctx.strokeStyle = '#d9873a';
  ctx.beginPath(); ctx.moveTo(r * .6, -r * .8); ctx.quadraticCurveTo(r * 1.2, -r * 1.7, r * 1.6, -r * 1.2); ctx.stroke();
  ctx.fillStyle = Math.floor(agora / 60) % 2 ? '#ffd02e' : '#ff8a1f';
  ctx.beginPath(); ctx.arc(r * 1.6, -r * 1.2, 9 + Math.random() * 8, 0, 7); ctx.fill();
  ctx.restore();
}
export const batata = (tudo) => quadrada(tudo, 'Foge da bomba!', 'Encosta pra passar a bomba', ({ estado, jogo, quadros, ponto, canto }) => {
  let comigo = false;
  let proximoBip = 0;
  canto.textContent = `${jogo.todos.length} vivos`;
  return {
    chao(ctx, dt, agora) {
      xadrez(ctx, '#6a38d6', '#7644e6');
      const f = quadros.ultimo?.f ?? 0;
      // Quanto menos pavio, mais vermelho pulsa a sala inteira.
      if (f && f < 45) { ctx.fillStyle = `rgb(255 40 40 / ${(1 - f / 45) * .4 * (.6 + Math.sin(agora / 80) * .4)})`; ctx.fillRect(0, 0, T, T); }
      parede(ctx);
      if (f && agora > proximoBip) { som.tique(); proximoBip = agora + 90 + f * 7; }
    },
    antes(ctx, [, x, y, , , com], agora) { if (com) { ctx.fillStyle = `rgb(255 138 31 / ${.4 + Math.sin(agora / 90) * .2})`; ctx.beginPath(); ctx.arc(x, y, R + 24, 0, 7); ctx.fill(); } },
    gente(ctx, [, x, y, , , com], agora) { if (com) bombinha(ctx, x, y - R - 22, 30, agora, (quadros.ultimo?.f ?? 100) < 30); },
    quadro(q, antes, p, controle) {
      canto.textContent = `${q.p.length} ${q.p.length > 1 ? 'vivos' : 'vivo'}`;
      const eu = q.p.find((o) => o[0] === estado.eu);
      if (Boolean(eu?.[5]) !== comigo) {
        comigo = Boolean(eu?.[5]);
        if (comigo) { som.errado(); vibrar([60, 40, 60]); subir('Tá contigo!', ...ponto(eu[1], eu[2] - 90), '#ff4b3e', 34); } else if (eu) { som.certo(); subir('Passou!', ...ponto(eu[1], eu[2] - 90), '#22e07a', 30); }
      }
      for (const [id, x, y] of sumidos(q, antes)) {
        som.boom();
        tremer(p.el, 16);
        estourar(...ponto(x, y), { n: 50, forca: 620, r: 9, cores: ['#ff8a1f', '#ffd02e', '#1a1446', '#ffffff'] });
        subir('BUM!', ...ponto(x, y), '#ffd02e', 44);
        if (id === estado.eu) { vibrar([200, 60, 300]); controle.raio.disabled = true; }
      }
    },
  };
});

/* ---------- Rouba a coroa ---------- */
function coroinha(ctx, x, y, e = 1, giro = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.scale(e, e);
  ctx.fillStyle = '#ffd02e'; ctx.strokeStyle = N; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-38, 18); ctx.lineTo(-44, -24); ctx.lineTo(-20, -6); ctx.lineTo(0, -36); ctx.lineTo(20, -6); ctx.lineTo(44, -24); ctx.lineTo(38, 18); ctx.closePath();
  ctx.stroke(); ctx.fill();
  ctx.fillStyle = '#ff4b3e';
  for (const [a, b] of [[-20, 6], [0, 2], [20, 6]]) { ctx.beginPath(); ctx.arc(a, b, 5, 0, 7); ctx.fill(); }
  ctx.restore();
}
export const coroa = (tudo) => quadrada(tudo, 'Pega a coroa!', 'Encosta em quem tá com ela', ({ estado, quadros, ponto, canto }) => {
  return {
    chao(ctx) { xadrez(ctx, '#c22548', '#cf2f53'); parede(ctx); },
    antes(ctx, [id, x, y], agora) {
      if (quadros.ultimo?.d !== id) return;
      ctx.fillStyle = `rgb(255 208 46 / ${.35 + Math.sin(agora / 140) * .12})`;
      ctx.beginPath(); ctx.arc(x, y, R + 30, 0, 7); ctx.fill();
    },
    gente(ctx, [id, x, y, , , tempo], agora) {
      if (tempo) texto(ctx, segundos(tempo), x, y + R + 34, 32, quadros.ultimo?.d === id ? '#ffd02e' : '#fff');
      if (quadros.ultimo?.d === id) coroinha(ctx, x, y - R - 14, 1, Math.sin(agora / 160) * .1);
    },
    cima(ctx, dt, agora) { const c = quadros.ultimo?.c; if (c) coroinha(ctx, c[0], c[1] + Math.sin(agora / 200) * 8, 1.4, Math.sin(agora / 300) * .15); },
    quadro(q, antes) {
      canto.textContent = `Tu: ${segundos(q.p.find((o) => o[0] === estado.eu)?.[5] ?? 0)} s`;
      if (!antes || antes.d === q.d || !q.d) return;
      const novo = q.p.find((o) => o[0] === q.d);
      if (q.d === estado.eu) { som.moeda(); vibrar(60); subir('É tua! Foge!', ...ponto(novo[1], novo[2] - 100), '#ffd02e', 34); } else if (antes.d === estado.eu) { som.errado(); vibrar([80, 40, 80]); subir('Roubaram!', ...ponto(novo[1], novo[2] - 100), '#fff', 32); } else som.pop();
      estourar(...ponto(novo[1], novo[2] - 50), { n: 14, cores: ['#ffd02e', '#fff3a8'] });
    },
  };
});

/* ---------- Chão sumindo ---------- */
export const chao = (tudo) => quadrada(tudo, 'Não para de correr!', 'O raio pula buraco', ({ estado, jogo, ponto, canto, quadros }) => {
  const n = jogo.pisos;
  const l = T / n;
  const caindo = new Map(); // azulejo -> quanto já caiu
  canto.textContent = `${jogo.todos.length} de pé`;
  return {
    voa: ([, , , recarga]) => (recarga > 29 ? Math.sin(((36 - recarga) / 7) * Math.PI) * 46 : 0),
    chao(ctx, dt, agora) {
      const g = quadros.ultimo?.g ?? '0'.repeat(n * n);
      ctx.fillStyle = '#120d33';
      ctx.fillRect(0, 0, T, T);
      for (let i = 0; i < n * n; i++) {
        let [x, y] = [(i % n) * l, Math.floor(i / n) * l];
        let e = 1;
        if (g[i] === '2') {
          const c = (caindo.get(i) ?? 0) + dt * 3.2;
          caindo.set(i, c);
          if (c >= 1) continue;
          e = 1 - c;
        } else if (g[i] === '1') { x += Math.sin(agora / 22 + i) * 4; y += Math.cos(agora / 19 + i) * 4; }
        const m = (l - 8) * e;
        ctx.globalAlpha = e;
        ctx.fillStyle = N;
        ctx.fillRect(x + (l - m) / 2, y + (l - m) / 2 + 10 * e, m, m);
        ctx.fillStyle = g[i] === '0' ? ((i % 2) ? '#7fe3ea' : '#9deef3') : '#ff8a1f';
        ctx.fillRect(x + (l - m) / 2, y + (l - m) / 2, m, m);
        if (g[i] === '1') {
          ctx.strokeStyle = N; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(x + 18, y + 22); ctx.lineTo(x + l * .5, y + l * .46); ctx.lineTo(x + l * .4, y + l - 18); ctx.moveTo(x + l * .5, y + l * .46); ctx.lineTo(x + l - 18, y + l * .6); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    },
    quadro(q, antes, p, controle) {
      canto.textContent = `${q.p.length} de pé`;
      for (const [id, x, y] of sumidos(q, antes)) {
        som.cai();
        estourar(...ponto(x, y), { n: 16 });
        subir('caiu!', ...ponto(x, y), id === estado.eu ? '#ff4b3e' : '#fff', 32);
        if (id === estado.eu) { vibrar(250); controle.raio.disabled = true; }
      }
    },
  };
});

/* ---------- Pinta tudo ---------- */
export const pinta = (tudo) => quadrada(tudo, 'Pinta o chão todo!', 'Pinta por cima dos outros', ({ estado, jogo, quadros, ponto, canto }) => {
  const { lado } = jogo;
  const l = T / lado;
  const cor = (id) => TINTAS[jogo.todos.indexOf(id) % TINTAS.length];
  const minha = String(jogo.todos.indexOf(estado.eu));
  const parte = h('span', { class: 'fita-time', style: { background: cor(estado.eu), color: N } }, '0%');
  canto.append(parte);
  return {
    chao(ctx) {
      ctx.fillStyle = '#e9e4f7';
      ctx.fillRect(0, 0, T, T);
      const g = quadros.ultimo?.g ?? '';
      for (let i = 0; i < g.length; i++) {
        if (g[i] === '.') continue;
        ctx.fillStyle = TINTAS[g[i] % TINTAS.length];
        ctx.fillRect((i % lado) * l, Math.floor(i / lado) * l, l + 1, l + 1);
      }
      ctx.fillStyle = 'rgb(26 20 70 / .06)';
      for (let i = 0; i < g.length; i++) if ((i + Math.floor(i / lado)) % 2) ctx.fillRect((i % lado) * l, Math.floor(i / lado) * l, l, l);
      parede(ctx);
      const r = quadros.ultimo?.r;
      if (!r) return;
      ctx.save();
      ctx.translate(r[0], r[1]);
      ctx.rotate(-.5);
      ctx.lineWidth = 8; ctx.strokeStyle = N;
      ctx.fillStyle = '#d9873a'; ctx.fillRect(-7, 10, 14, 54); ctx.strokeRect(-7, 10, 14, 54);
      ctx.fillStyle = '#ff4b3e'; ctx.fillRect(-42, -30, 84, 40); ctx.strokeRect(-42, -30, 84, 40);
      ctx.restore();
    },
    antes(ctx, [id, x, y, , , grosso], agora) {
      ctx.fillStyle = cor(id);
      ctx.beginPath(); ctx.arc(x, y, grosso ? 118 + Math.sin(agora / 70) * 8 : R + 11, 0, 7); ctx.fill();
      anel(ctx, x, y, grosso ? 118 + Math.sin(agora / 70) * 8 : R + 11, N, 4);
    },
    quadro(q, antes) {
      parte.textContent = `${Math.round(([...q.g].filter((c) => c === minha).length / q.g.length) * 100)}%`;
      const eu = q.p.find((o) => o[0] === estado.eu);
      const v = antes?.p.find((o) => o[0] === estado.eu);
      if (eu?.[5] && !v?.[5]) { som.premio(1); vibrar(40); subir('Rolo!', ...ponto(eu[1], eu[2] - 90), '#ff4b3e', 34); }
    },
  };
});

/* ---------- Batatinha frita 1, 2, 3 ---------- */
const [PL, PA] = [1000, 1320];
const LARGADA = 1230;
const CHEGADA = 330;
export function batatinha(tudo) {
  const { estado } = tudo;
  if (estado.jogo.fase === 'mostra') return [`batatinha-${estado.jogo.numero}-m`, () => resultado(estado)];
  return telaArena(tudo, 'Solta quando ela olhar!', ({ jogo, quadros, inicio, dica, mandar }) => {
    const faixa = PL / jogo.todos.length;
    const r = Math.min(58, faixa / 2 - 5);
    const altura = (y) => LARGADA - (y / 1000) * (LARGADA - CHEGADA);
    const x = (id) => (jogo.todos.indexOf(id) + .5) * faixa;
    let virada = 0; // 0 de costas, 1 te olhando
    let susto = 0;
    const p = palco({
      l: PL, a: PA, classe: 'terreiro',
      desenhar(ctx, dt, agora) {
        const luz = quadros.ultimo?.l ?? 0;
        virada += ((luz === 0 ? 0 : luz === 1 ? .45 : 1) - virada) * Math.min(1, dt * 14);
        ctx.fillStyle = ['#2bb765', '#f0b429', '#d9293f'][luz];
        ctx.fillRect(0, 0, PL, PA);
        for (let i = 0; i < jogo.todos.length; i += 2) { ctx.fillStyle = 'rgb(255 255 255 / .1)'; ctx.fillRect(i * faixa, CHEGADA - 40, faixa, PA); }
        for (let i = 0; i < 25; i++) for (const k of [0, 1]) { ctx.fillStyle = (i + k) % 2 ? N : '#fff'; ctx.fillRect(i * 40, CHEGADA - 62 + k * 22, 40, 22); }
        // A tampona de costas e, quando vira, com dois olhões.
        const [cx, cy, cr] = [PL / 2, 138, 118];
        sombra(ctx, cx, cy, cr);
        ctx.fillStyle = virada > .5 ? '#ff9ccb' : '#b76a94';
        ctx.beginPath();
        for (let i = 0; i <= 168; i++) { const a = (i / 168) * Math.PI * 2; const d = cr + 7 * Math.cos(a * 21); ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
        ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 8; ctx.stroke();
        if (virada > .2) {
          const k = Math.min(1, virada);
          for (const s of [-1, 1]) {
            ctx.fillStyle = '#fff'; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.ellipse(cx + s * 44, cy - 6, 32 * k, 36, 0, 0, 7); ctx.fill(); ctx.stroke();
            ctx.fillStyle = luz === 2 ? '#d9293f' : N; ctx.beginPath(); ctx.arc(cx + s * 44 + Math.sin(agora / 260) * 13 * k, cy + 6, 13 * k, 0, 7); ctx.fill();
            ctx.beginPath(); ctx.moveTo(cx + s * 82, cy - 62); ctx.lineTo(cx + s * 16, cy - 40); ctx.lineWidth = 12; ctx.stroke();
          }
          ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(cx, cy + 78, 26, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgb(26 20 70 / .4)'; ctx.lineWidth = 9;
          ctx.beginPath(); ctx.arc(cx, cy, 74, 0, 7); ctx.stroke();
        }
        const pos = quadros.em(agora, (q) => q.p.map((c) => [c[0], 0, altura(c[2]), ...c.slice(3)]));
        for (const [id, , y, tonto, corre, lugar] of pos.values()) {
          const pulo = corre ? Math.abs(Math.sin(agora / 75)) * 16 : 0;
          if (id === estado.eu) { ctx.fillStyle = 'rgb(255 255 255 / .28)'; ctx.fillRect(x(id) - faixa / 2, CHEGADA - 18, faixa, PA); }
          sombra(ctx, x(id), y, r);
          porRosto(ctx, quem(estado, id), x(id), y - pulo, r, tonto ? Math.sin(agora / 60) * .5 : corre ? Math.sin(agora / 75) * .14 : 0);
          if (tonto) texto(ctx, 'viu!', x(id), y - r - 18, 34, '#ffd02e');
          if (lugar) texto(ctx, `${lugar}º`, x(id), y - r - 14, 46, '#ffd02e');
          else if (id === estado.eu && !tonto) { ctx.fillStyle = '#ffd02e'; ctx.strokeStyle = N; ctx.lineWidth = 5; const s = y - r - 24 - pulo; ctx.beginPath(); ctx.moveTo(x(id) - 15, s - 16); ctx.lineTo(x(id) + 15, s - 16); ctx.lineTo(x(id), s + 6); ctx.closePath(); ctx.stroke(); ctx.fill(); }
        }
        if (susto > 0) { susto -= dt; ctx.fillStyle = `rgb(255 255 255 / ${Math.max(0, susto)})`; ctx.fillRect(0, 0, PL, PA); }
        inicio.desenhar(ctx, agora, PL / 2, 800, dica);
      },
    });
    const luzes = h('span', { class: 'fogo' }, 'De costas');
    const botao = h('div', { class: 'segura' }, 'Segura pra correr');
    const el = h('div', { class: 'tela inteira' }, h('div', { class: 'placarzinho' }, h('span', {}, 'Olhou, congela'), luzes), p.el, botao);
    let correndo = false;
    const correr = (vai) => {
      if (vai === correndo) return;
      correndo = vai;
      botao.classList.toggle('ativo', vai);
      mandar(0, vai ? -1 : 0, false);
    };
    const pisar = (e) => { e.preventDefault(); correr(true); };
    const soltar = () => correr(false);
    const tecla = (e) => { if (e.key !== ' ' && e.key !== 'ArrowUp') return; e.preventDefault(); if (!e.repeat) correr(e.type === 'keydown'); };
    el.addEventListener('pointerdown', pisar);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const nome of ['pointerup', 'pointercancel']) document.addEventListener(nome, soltar);
    window.addEventListener('blur', soltar);
    for (const nome of ['keydown', 'keyup']) document.addEventListener(nome, tecla);
    return {
      el,
      quadro(q, antes) {
        if (antes?.l !== q.l) {
          luzes.textContent = ['Corre!', 'Vai virar...', 'Congela!'][q.l];
          if (q.l === 1) { som.conta(); vibrar(25); } else if (q.l === 2) { som.pancada(.6); vibrar(90); } else if (antes) som.pop();
        }
        for (const c of q.p) {
          const v = antes?.p.find((o) => o[0] === c[0]);
          if (c[3] && !v?.[3]) {
            const eu = c[0] === estado.eu;
            if (eu) { som.errado(); vibrar([120, 60, 200]); susto = .7; tremer(p.el, 14); } else som.cai();
            estourar(...naTela(p.tela, x(c[0]), altura(c[2]), PL, PA), { n: 10 });
          }
          if (c[5] && !v?.[5]) { som.certo(); estourar(...naTela(p.tela, x(c[0]), altura(1000), PL, PA), { n: 26, tipo: 'papel' }); }
        }
      },
      sair() {
        p.sair();
        for (const nome of ['pointerup', 'pointercancel']) document.removeEventListener(nome, soltar);
        window.removeEventListener('blur', soltar);
        for (const nome of ['keydown', 'keyup']) document.removeEventListener(nome, tecla);
      },
    };
  });
}
