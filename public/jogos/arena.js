import { h, porRosto, quem, vibrar } from '../dom.js';
import { estourar, subir, tremer } from '../festa.js';
import { icone } from '../icones.js';
import { palco, resultado } from '../motor.js';
import { som } from '../som.js';

const ATRASO = 90; // desenha um tiquinho no passado, pra sempre ter dois quadros entre os quais deslizar
export const N = '#1a1446';

// Guarda os quadros do servidor e devolve a posição de cada um no meio do caminho entre dois.
function fita() {
  let lista = [];
  return {
    por(q) { lista.push({ q, t: performance.now() }); if (lista.length > 12) lista.shift(); },
    get ultimo() { return lista.at(-1)?.q; },
    em(agora, pegar) {
      const t = agora - ATRASO;
      let i = lista.length - 1;
      while (i > 0 && lista[i].t > t) i--;
      const [a, b] = [lista[i], lista[i + 1]];
      if (!a) return new Map();
      const k = b ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1))) : 0;
      const de = pegar(a.q);
      const para = new Map(b ? pegar(b.q).map((x) => [x[0], x]) : []);
      return new Map(de.map((x) => {
        const y = para.get(x[0]);
        // Pulo grande é reposição de bola ou de jogador: não desliza.
        const pulo = y && Math.hypot(y[1] - x[1], y[2] - x[2]) > 160;
        return [x[0], y && !pulo ? [x[0], x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k, ...x.slice(3)] : x];
      }));
    },
  };
}

const TECLAS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };

// Alavanca que nasce onde o dedo encosta, em qualquer lugar da tela, mais o botão do raio.
export function alavanca(mandar) {
  const base = h('div', { class: 'alavanca' }, h('i'));
  const raio = h('button', { class: 'botao-raio', type: 'button', 'aria-label': 'Investida' }, icone('reflexo'));
  let dedo = null;
  let centro = null;
  let agora = [0, 0];
  let enviado = [0, 0];
  let relogio = null;
  const apertadas = new Set();
  const enviar = (dash = false) => {
    if (dash) { clearTimeout(relogio); relogio = null; enviado = agora; return mandar(...agora, true); }
    relogio ??= setTimeout(() => {
      relogio = null;
      if (enviado[0] === agora[0] && enviado[1] === agora[1]) return;
      enviado = agora;
      mandar(...agora, false);
    }, 45);
  };
  const ALCANCE = 46;
  const mexer = (e) => {
    let [x, y] = [e.clientX - centro[0], e.clientY - centro[1]];
    const d = Math.hypot(x, y);
    if (d > ALCANCE) {
      // Passou do limite: a base vem atrás do dedo.
      centro = [centro[0] + (x / d) * (d - ALCANCE), centro[1] + (y / d) * (d - ALCANCE)];
      [x, y] = [(x / d) * ALCANCE, (y / d) * ALCANCE];
    }
    base.style.left = `${centro[0]}px`;
    base.style.top = `${centro[1]}px`;
    base.firstChild.style.transform = `translate(${x}px, ${y}px)`;
    agora = d < 7 ? [0, 0] : [Math.round((x / ALCANCE) * 100) / 100, Math.round((y / ALCANCE) * 100) / 100];
    enviar();
  };
  const soltar = (e) => {
    if (e.pointerId !== dedo) return;
    dedo = null;
    base.classList.remove('viva');
    agora = [0, 0];
    enviar();
  };
  const investir = () => { som.dash(); vibrar(15); enviar(true); };
  raio.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); investir(); });
  const teclado = (e) => {
    if (e.key === ' ' && e.type === 'keydown' && !e.repeat) { e.preventDefault(); return investir(); }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!TECLAS[k]) return;
    e.preventDefault();
    if (e.type === 'keydown') apertadas.add(k); else apertadas.delete(k);
    const soma = [...apertadas].reduce((s, t) => [s[0] + TECLAS[t][0], s[1] + TECLAS[t][1]], [0, 0]);
    const d = Math.hypot(...soma) || 1;
    agora = [soma[0] / d, soma[1] / d];
    enviar();
  };
  document.addEventListener('keydown', teclado);
  document.addEventListener('keyup', teclado);
  return {
    base, raio,
    ligar(el) {
      el.addEventListener('pointerdown', (e) => {
        if (dedo != null) return;
        e.preventDefault();
        dedo = e.pointerId;
        el.setPointerCapture(dedo);
        centro = [e.clientX, e.clientY];
        base.classList.add('viva');
        mexer(e);
      });
      el.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) mexer(e); });
      el.addEventListener('pointerup', soltar);
      el.addEventListener('pointercancel', soltar);
    },
    sair() { clearTimeout(relogio); document.removeEventListener('keydown', teclado); document.removeEventListener('keyup', teclado); },
  };
}

// 3, 2, 1 por cima do campo já desenhado.
function largada(estado) {
  let ate = estado.jogo.fase === 'prepara' ? performance.now() + (estado.jogo.resta ?? 0) : 0;
  let ultimo = 0;
  return {
    soltar() { if (ate) { ate = 0; som.vai(); vibrar(40); } },
    desenhar(ctx, agora, x, y, dica) {
      if (!ate) return;
      const n = Math.ceil((ate - agora) / 1000);
      if (n !== ultimo && n > 0 && n < 4) { ultimo = n; som.conta(); }
      texto(ctx, dica, x, y - 130, 44, '#fff');
      if (n > 0 && n < 4) texto(ctx, String(n), x, y + 60, 190 + 60 * ((ate - agora) / 1000 - n + 1), '#ffd02e');
    },
  };
}
export function texto(ctx, t, x, y, tam, cor) {
  ctx.font = `400 ${tam}px Bowlby, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = tam / 5;
  ctx.strokeStyle = N;
  ctx.strokeText(t, x, y);
  ctx.fillStyle = cor;
  ctx.fillText(t, x, y);
}
export const anel = (ctx, x, y, r, cor, l = 6) => { ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); };
export const sombra = (ctx, x, y, r) => { ctx.fillStyle = 'rgb(26 20 70 / .28)'; ctx.beginPath(); ctx.ellipse(x + r * .1, y + r * .28, r * 1.02, r * .95, 0, 0, 7); ctx.fill(); };
export const naTela = (tela, x, y, l, a) => { const r = tela.getBoundingClientRect(); return [r.left + (x / l) * r.width, r.top + (y / a) * r.height]; };

export function barulho(p, forca) {
  if (forca < 130) return;
  const f = Math.min(1, forca / 1_000);
  som.pancada(f);
  if (f > .55) tremer(p.el, f * 9);
}
// Setinha em cima de mim, e um arco mostrando a carga do raio.
export function marcaEu(ctx, x, y, r, recarga, agora) {
  const s = y - r - 26 + Math.sin(agora / 180) * 5;
  ctx.fillStyle = '#ffd02e';
  ctx.strokeStyle = N;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 15, s - 16); ctx.lineTo(x + 15, s - 16); ctx.lineTo(x, s + 6); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.strokeStyle = recarga ? 'rgb(255 255 255 / .55)' : '#ffd02e';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(x, y, r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - recarga / 36)); ctx.stroke();
}

export function telaArena({ estado, agir }, dica, montar) {
  const { jogo } = estado;
  const { numero } = jogo;
  return [`${jogo.id}-${numero}`, () => {
    const quadros = fita();
    const inicio = largada(estado);
    let comecou = jogo.fase === 'joga';
    const pedir = () => agir('desenho');
    const partes = montar({ estado, jogo, quadros, inicio, dica, mandar: (x, y, dash) => agir('mexe', { numero, x, y, dash }) });
    pedir();
    return {
      el: partes.el,
      pronta: partes.pronta,
      atualizar(novo) {
        if (!comecou && novo.jogo.fase === 'joga') { comecou = true; inicio.soltar(); }
        partes.atualizar?.(novo);
      },
      evento(msg) {
        if (msg.t !== 'quadro' || msg.numero !== numero) return;
        const antes = quadros.ultimo;
        quadros.por(msg);
        partes.quadro?.(msg, antes);
      },
      sair() { partes.sair(); },
    };
  }];
}

/* ---------- Sumô ---------- */
export function sumo(tudo) {
  const { estado } = tudo;
  if (estado.jogo.fase === 'mostra') return [`sumo-${estado.jogo.numero}-m`, () => resultado(estado)];
  return telaArena(tudo, 'Não cai!', ({ quadros, inicio, dica, mandar, jogo }) => {
    const T = 1080;
    const M = T / 2;
    const controle = alavanca(mandar);
    const riscos = [];
    const caindo = [];
    const R = 58;
    let raio = 460;
    let zoom = 1;
    const ponto = (x, y) => naTela(p.tela, M + x * zoom, M + y * zoom, T, T);
    const vivos = h('span', { class: 'fogo' }, `${jogo.todos.length} na mesa`);
    const p = palco({
      l: T, a: T,
      desenhar(ctx, dt, agora) {
        ctx.clearRect(0, 0, T, T);
        raio += ((quadros.ultimo?.r ?? 460) - raio) * Math.min(1, dt * 8);
        // A câmera chega mais perto conforme a mesa encolhe.
        zoom = Math.max(1, Math.min(1.9, 500 / (raio + 50)));
        ctx.save();
        ctx.translate(M, M); ctx.scale(zoom, zoom); ctx.translate(-M, -M);
        // Mesa de bar vista de cima: sombra, borda e tábuas.
        ctx.fillStyle = 'rgb(26 20 70 / .35)';
        ctx.beginPath(); ctx.arc(M + 10, M + 26, raio + 22, 0, 7); ctx.fill();
        ctx.fillStyle = '#7a3d12';
        ctx.beginPath(); ctx.arc(M, M, raio + 20, 0, 7); ctx.fill();
        ctx.save();
        ctx.beginPath(); ctx.arc(M, M, raio, 0, 7); ctx.clip();
        for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#d9873a' : '#cd7a2e'; ctx.fillRect(0, i * 120, T, 120); ctx.fillStyle = 'rgb(26 20 70 / .16)'; ctx.fillRect(0, i * 120, T, 4); }
        for (const r of riscos) { r.vida -= dt * 2; ctx.strokeStyle = `rgb(255 255 255 / ${Math.max(0, r.vida * .5)})`; ctx.lineWidth = 34 * r.vida; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.dx, r.y - r.dy); ctx.stroke(); }
        while (riscos[0]?.vida <= .05) riscos.shift();
        ctx.restore();
        anel(ctx, M, M, raio - 8, `rgb(224 20 47 / ${.55 + Math.sin(agora / 200) * .25})`, 9);
        for (const c of caindo) {
          c.t += dt * 1.6;
          c.x += c.vx * dt; c.y += c.vy * dt;
          ctx.globalAlpha = Math.max(0, 1 - c.t);
          porRosto(ctx, quem(estado, c.id), c.x, c.y, R * (1 - c.t * .8), c.t * 6);
          ctx.globalAlpha = 1;
        }
        while (caindo[0]?.t >= 1) caindo.shift();
        const pos = quadros.em(agora, (q) => q.p);
        for (const [, x, y] of pos.values()) sombra(ctx, M + x, M + y, R);
        for (const [id, x, y, recarga] of pos.values()) {
          porRosto(ctx, quem(estado, id), M + x, M + y, R + 2);
          if (id === estado.eu) marcaEu(ctx, M + x, M + y, R, recarga, agora);
        }
        ctx.restore();
        inicio.desenhar(ctx, agora, M, M, dica);
      },
    });
    const el = h('div', { class: 'tela arena' }, h('div', { class: 'placarzinho' }, h('span', {}, 'Arrasta pra mover'), vivos), p.el, controle.base, controle.raio);
    controle.ligar(el);
    return {
      el,
      quadro(q, antes) {
        vivos.textContent = `${q.p.length} na mesa`;
        barulho(p, q.b);
        for (const [id, x, y, , dash] of q.p) {
          const v = antes?.p.find((o) => o[0] === id);
          if (dash && v) riscos.push({ x: M + x, y: M + y, dx: (x - v[1]) * 3, dy: (y - v[2]) * 3, vida: 1 });
        }
        for (const v of antes?.p ?? []) {
          if (q.p.some((o) => o[0] === v[0])) continue;
          const d = Math.hypot(v[1], v[2]) || 1;
          caindo.push({ id: v[0], x: M + v[1], y: M + v[2], vx: (v[1] / d) * 260, vy: (v[2] / d) * 260, t: 0 });
          som.cai();
          estourar(...ponto(v[1], v[2]), { n: 16 });
          if (v[0] === estado.eu) { vibrar(250); controle.raio.disabled = true; subir('caiu!', ...ponto(0, 0), '#ff4b3e', 40); }
        }
      },
      sair() { p.sair(); controle.sair(); },
    };
  });
}

/* ---------- Futebol ---------- */
const TIME = ['#ff4b3e', '#4f7bff'];
export function futebol(tudo) {
  const { estado } = tudo;
  const { jogo } = estado;
  if (jogo.fase === 'mostra') {
    const [v, a] = jogo.revela.gols ?? [0, 0];
    return ['futebol-m', () => resultado(estado, { titulo: `Vermelho ${v} x ${a} azul` })];
  }
  return telaArena(tudo, 'Ataca pra cima!', ({ quadros, inicio, dica, mandar }) => {
    const { l: L, a: A, gol: G } = jogo.campo;
    const B = 46; // sobra de cima e de baixo pro gol
    const eu = jogo.times[estado.eu] ?? 0;
    const vira = eu === 1;
    const vx = (x) => (vira ? L - x : x);
    const vy = (y) => (vira ? A - y : y) + B;
    const controle = alavanca((x, y, dash) => (vira ? mandar(-x, -y, dash) : mandar(x, y, dash)));
    const placar = h('strong', { class: 'placar-gols' });
    const contar = (g) => placar.replaceChildren(h('span', { class: 'time-0' }, String(g[0])), 'x', h('span', { class: 'time-1' }, String(g[1])));
    contar(jogo.gols);
    const rastro = [];
    let festa = 0;
    let quemFez = '';
    let giro = 0;
    const p = palco({
      l: L, a: A + B * 2,
      desenhar(ctx, dt, agora) {
        ctx.clearRect(0, 0, L, A + B * 2);
        // Redes
        for (const [y, t] of [[0, vira ? 1 : 0], [A + B, vira ? 0 : 1]]) {
          ctx.fillStyle = `${TIME[1 - t]}`;
          ctx.fillRect((L - G) / 2, y, G, B);
          ctx.strokeStyle = 'rgb(255 255 255 / .5)'; ctx.lineWidth = 2;
          for (let x = (L - G) / 2; x <= (L + G) / 2; x += 18) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + B); ctx.stroke(); }
          ctx.strokeStyle = N; ctx.lineWidth = 6; ctx.strokeRect((L - G) / 2, y + 3, G, B - 3);
        }
        for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#25b45f' : '#1fa35b'; ctx.fillRect(0, B + (A / 8) * i, L, A / 8 + 1); }
        ctx.strokeStyle = 'rgb(255 255 255 / .8)'; ctx.lineWidth = 6;
        ctx.strokeRect(10, B + 10, L - 20, A - 20);
        ctx.beginPath(); ctx.moveTo(10, B + A / 2); ctx.lineTo(L - 10, B + A / 2); ctx.stroke();
        anel(ctx, L / 2, B + A / 2, 86, 'rgb(255 255 255 / .8)');
        ctx.strokeRect((L - G - 110) / 2, B + 10, G + 110, 130);
        ctx.strokeRect((L - G - 110) / 2, B + A - 140, G + 110, 130);
        const pos = quadros.em(agora, (q) => [...q.p, ['bola', ...q.o]]);
        for (const [id, x, y] of pos.values()) sombra(ctx, vx(x), vy(y), id === 'bola' ? 26 : 40);
        for (const [id, x, y, recarga] of pos.values()) {
          if (id === 'bola') continue;
          ctx.fillStyle = TIME[jogo.times[id]];
          ctx.beginPath(); ctx.arc(vx(x), vy(y), 46, 0, 7); ctx.fill();
          anel(ctx, vx(x), vy(y), 46, N, 4);
          porRosto(ctx, quem(estado, id), vx(x), vy(y), 39);
          if (id === estado.eu) marcaEu(ctx, vx(x), vy(y), 46, recarga, agora);
        }
        const bola = pos.get('bola');
        if (bola) {
          const [bx, by] = [vx(bola[1]), vy(bola[2])];
          const v = rastro.length ? Math.hypot(bx - rastro.at(-1)[0], by - rastro.at(-1)[1]) : 0;
          giro += v * .03;
          rastro.push([bx, by]);
          if (rastro.length > 9) rastro.shift();
          if (v > 3 && v < 90) rastro.forEach(([x, y], i) => { ctx.fillStyle = `rgb(255 255 255 / ${i * .035})`; ctx.beginPath(); ctx.arc(x, y, 9 + i * 1.6, 0, 7); ctx.fill(); });
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 26, 0, 7); ctx.fill(); anel(ctx, bx, by, 26, N, 5);
          ctx.fillStyle = N;
          for (let i = 0; i < 6; i++) { const a = giro + (i / 5) * Math.PI * 2; const r = i === 5 ? 0 : 17; ctx.beginPath(); ctx.arc(bx + Math.cos(a) * r, by + Math.sin(a) * r, i === 5 ? 8 : 5, 0, 7); ctx.fill(); }
        }
        if (festa > 0) { festa -= dt; texto(ctx, 'GOL!', L / 2, B + A / 2 - 20, 150 + Math.sin(agora / 70) * 12, '#ffd02e'); texto(ctx, quemFez, L / 2, B + A / 2 + 60, 44, '#fff'); }
        inicio.desenhar(ctx, agora, L / 2, B + A / 2, dica);
      },
    });
    const el = h('div', { class: 'tela arena' }, h('div', { class: 'placarzinho' }, h('span', { class: `fita-time time-${eu}` }, `Teu time: ${['vermelho', 'azul'][eu]}`), placar), p.el, controle.base, controle.raio);
    controle.ligar(el);
    return {
      el,
      quadro(q, antes) {
        barulho(p, q.b);
        if (!antes || antes.g[0] + antes.g[1] === q.g[0] + q.g[1]) return;
        contar(q.g);
        const time = q.g[0] > antes.g[0] ? 0 : 1;
        const contra = q.gol && jogo.times[q.gol] !== time;
        festa = 1.7;
        quemFez = q.gol ? `${quem(estado, q.gol).nome}${contra ? ', contra' : ''}` : '';
        som.gol();
        vibrar([100, 50, 200]);
        tremer(p.el, 14);
        estourar(...naTela(p.tela, L / 2, time === eu ? B : A + B, L, A + B * 2), { n: 60, forca: 620, tipo: 'papel', r: 9 });
      },
      sair() { p.sair(); controle.sair(); },
    };
  });
}

/* ---------- Minhoca ---------- */
export const TINTAS = ['#ffd02e', '#ff4b3e', '#22e07a', '#ff7fc0', '#a878ff', '#ff8a1f', '#6fe9f2', '#ffffff'];
export function minhoca(tudo) {
  const { estado } = tudo;
  if (estado.jogo.fase === 'mostra') return [`minhoca-${estado.jogo.numero}-m`, () => resultado(estado)];
  return telaArena(tudo, 'Desvia de tudo!', ({ quadros, inicio, dica, mandar, jogo }) => {
    const T = jogo.lado;
    const cor = (id) => TINTAS[jogo.todos.indexOf(id) % TINTAS.length];
    const chao = document.createElement('canvas');
    chao.width = chao.height = T;
    const tinta = chao.getContext('2d');
    tinta.lineCap = 'round';
    const pontas = new Map();
    const mortas = new Set();
    let espera = [];
    const riscar = (id, trinca) => {
      for (let i = 0; i < trinca.length; i += 3) {
        const [x, y, pinta] = [trinca[i], trinca[i + 1], trinca[i + 2]];
        const v = pontas.get(id);
        if (v && pinta && (v[0] !== x || v[1] !== y)) {
          for (const [l, c, de] of [[18, N, v], [12, cor(id), v[2] ?? v]]) { tinta.lineWidth = l; tinta.strokeStyle = c; tinta.beginPath(); tinta.moveTo(de[0], de[1]); tinta.lineTo(v[0], v[1]); tinta.lineTo(x, y); tinta.stroke(); }
        }
        // Guarda também o ponto de antes: a cor repassa a emenda, senão o contorno corta o rastro.
        pontas.set(id, [x, y, pinta && v ? [v[0], v[1]] : null]);
      }
    };
    const vivas = h('span', { class: 'fogo' }, `${jogo.todos.length} vivas`);
    const p = palco({
      l: T, a: T, classe: 'terreiro',
      desenhar(ctx, dt, agora) {
        // O rastro só aparece quando a cabeça desenhada chega nele.
        while (espera[0]?.t <= agora - ATRASO) for (const [id, , ...trinca] of espera.shift().q.c) riscar(id, trinca);
        ctx.fillStyle = '#241b5e';
        ctx.fillRect(0, 0, T, T);
        ctx.strokeStyle = 'rgb(255 255 255 / .06)'; ctx.lineWidth = 2;
        for (let i = 50; i < T; i += 50) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, T); ctx.moveTo(0, i); ctx.lineTo(T, i); ctx.stroke(); }
        ctx.drawImage(chao, 0, 0);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, T - 10, T - 10);
        const pos = quadros.em(agora, (q) => q.c.map(([id, viva, ...r]) => [id, r.at(-3), r.at(-2), viva]));
        for (const [id, x, y, viva] of pos.values()) {
          if (!viva) ctx.globalAlpha = .45;
          porRosto(ctx, quem(estado, id), x, y, id === estado.eu ? 27 : 23);
          ctx.globalAlpha = 1;
          if (id === estado.eu && viva) anel(ctx, x, y, 34 + Math.sin(agora / 150) * 3, 'rgb(255 255 255 / .8)', 4);
        }
        inicio.desenhar(ctx, agora, T / 2, T / 2, dica);
      },
    });
    // Cada metade da tela vira pra um lado. Com os dois dedos, vale o último.
    const dedos = new Map();
    let ultimo = 0;
    const virar = () => {
      const x = [...dedos.values()].at(-1) ?? 0;
      esq.classList.toggle('ativo', x < 0);
      dir.classList.toggle('ativo', x > 0);
      if (x !== ultimo) mandar(ultimo = x, 0, false);
    };
    const esq = h('div', { class: 'vira' }, h('span', {}, '↺'));
    const dir = h('div', { class: 'vira' }, h('span', {}, '↻'));
    const el = h('div', { class: 'tela arena' }, h('div', { class: 'placarzinho' }, h('span', {}, 'Segura um lado pra virar'), vivas), p.el, h('div', { class: 'viradas' }, esq, dir));
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = el.getBoundingClientRect(); dedos.set(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1); virar(); });
    const soltar = (e) => { dedos.delete(e.pointerId); virar(); };
    document.addEventListener('pointerup', soltar);
    document.addEventListener('pointercancel', soltar);
    const teclado = (e) => {
      const lado = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key];
      if (!lado) return;
      e.preventDefault();
      if (e.type === 'keydown') { if (!e.repeat) dedos.set(e.key, lado); } else dedos.delete(e.key);
      virar();
    };
    document.addEventListener('keydown', teclado);
    document.addEventListener('keyup', teclado);
    return {
      el,
      quadro(q) {
        if (q.tudo) {
          espera = [];
          pontas.clear();
          tinta.clearRect(0, 0, T, T);
          for (const [id, trinca] of q.tudo) riscar(id, trinca);
        } else espera.push({ q, t: performance.now() });
        vivas.textContent = `${q.c.filter((c) => c[1]).length} vivas`;
        for (const [id, viva, ...r] of q.c) {
          if (viva || mortas.has(id)) continue;
          mortas.add(id);
          som.boom();
          estourar(...naTela(p.tela, r.at(-3), r.at(-2), T, T), { n: 26, cores: [cor(id), '#fff'] });
          if (id === estado.eu) { vibrar(250); tremer(p.el, 12); }
        }
      },
      sair() {
        p.sair();
        document.removeEventListener('pointerup', soltar);
        document.removeEventListener('pointercancel', soltar);
        document.removeEventListener('keydown', teclado);
        document.removeEventListener('keyup', teclado);
      },
    };
  });
}
