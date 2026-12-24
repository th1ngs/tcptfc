import { h, porRosto, quem, vibrar } from '../dom.js';
import { estourar, subir, tremer } from '../festa.js';
import { palco, plural, rodadas, semente } from '../motor.js';
import { som } from '../som.js';

const tocavel = (el, fazer) => {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); fazer(); });
  const tecla = (e) => { if ((e.key === ' ' || e.key === 'ArrowUp') && !e.repeat) { e.preventDefault(); fazer(); } };
  document.addEventListener('keydown', tecla);
  return () => document.removeEventListener('keydown', tecla);
};
const naTela = (tela, x, y, l, a) => { const r = tela.getBoundingClientRect(); return [r.left + (x / l) * r.width, r.top + (y / a) * r.height]; };

/* ---------- Voa, tampinha ---------- */
const [VL, VA] = [420, 640];
export const voa = rodadas({
  dica: () => 'Toca pra bater asa',
  montar({ estado, jogo, joga, eco }) {
    const rng = semente(jogo.semente);
    const eu = quem(estado, estado.eu);
    const vao = 205 - jogo.nivel * 14;
    const velocidade = 165 + jogo.nivel * 22;
    const canos = Array.from({ length: 90 }, (_, i) => ({ x: 480 + i * 215, y: 130 + rng() * (VA - 300), mexe: jogo.nivel === 3 && i > 4 ? 34 : 0 }));
    const nuvens = Array.from({ length: 7 }, () => ({ x: rng() * VL, y: 40 + rng() * 330, r: 20 + rng() * 26, v: .2 + rng() * .3 }));
    const fantasmas = new Map();
    let [y, vy, dist, passou] = [VA / 2, -140, 0, 0];
    let morto = Boolean(jogo.meu?.fim);
    let queda = 0;
    let asa = 0;
    let ultimoEco = 0;
    const X = 110;
    const R = 21;
    const bater = () => { if (morto) return; vy = -365; asa = 1; som.dash(); vibrar(6); };
    const morrer = () => {
      morto = true;
      som.boom();
      vibrar(180);
      const [px, py] = naTela(p.tela, X, y, VL, VA);
      estourar(px, py, { n: 26, forca: 380 });
      tremer(p.el, 12);
      joga({ valor: passou, fim: true });
    };
    const garrafa = (ctx, x, y0, altura, deCima) => {
      ctx.save();
      ctx.translate(x, y0);
      if (deCima) ctx.scale(1, -1);
      // Gargalo virado pro vão, corpo indo até a beirada.
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(14, 34);
      ctx.quadraticCurveTo(30, 48, 30, 76); ctx.lineTo(30, altura + 30); ctx.lineTo(-30, altura + 30); ctx.lineTo(-30, 76);
      ctx.quadraticCurveTo(-30, 48, -14, 34); ctx.closePath();
      ctx.fillStyle = '#1f8a4c';
      ctx.strokeStyle = '#1a1446';
      ctx.lineWidth = 5;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgb(255 255 255 / .3)';
      ctx.fillRect(-22, 78, 7, altura);
      ctx.fillStyle = '#ffd02e';
      ctx.fillRect(-17, -6, 34, 12);
      ctx.strokeRect(-17, -6, 34, 12);
      if (altura > 120) { ctx.fillStyle = '#fff4d6'; ctx.fillRect(-28, 96, 56, 40); ctx.fillStyle = '#e0142f'; ctx.fillRect(-28, 110, 56, 12); }
      ctx.restore();
    };
    const p = palco({
      l: VL, a: VA, classe: 'ceu',
      desenhar(ctx, dt, agora) {
        if (!morto) {
          dist += velocidade * dt;
          vy += 1_050 * dt;
          y += vy * dt;
          if (y > VA - 50 - R || y < -60) morrer();
        } else if (queda < 1) { queda += dt; vy += 1_300 * dt; y = Math.min(VA - 50 - R, y + vy * dt); }
        const fundo = ctx.createLinearGradient(0, 0, 0, VA);
        fundo.addColorStop(0, '#4f9bff');
        fundo.addColorStop(1, '#c4ecff');
        ctx.fillStyle = fundo;
        ctx.fillRect(0, 0, VL, VA);
        ctx.fillStyle = 'rgb(255 255 255 / .75)';
        for (const n of nuvens) {
          const x = ((n.x - dist * n.v) % (VL + 160) + VL + 160) % (VL + 160) - 80;
          ctx.beginPath(); ctx.arc(x, n.y, n.r, 0, 7); ctx.arc(x + n.r, n.y + 6, n.r * .8, 0, 7); ctx.arc(x - n.r, n.y + 8, n.r * .7, 0, 7); ctx.fill();
        }
        canos.forEach((c, i) => {
          const x = c.x - dist;
          if (x < -60 || x > VL + 60) return;
          const meio = c.y + Math.sin(agora / 600 + i) * c.mexe;
          garrafa(ctx, x, meio, meio, true);
          garrafa(ctx, x, meio + vao, VA - meio - vao, false);
          if (morto) return;
          if (Math.abs(x - X) < 28 + R * .7 && (y - R * .8 < meio || y + R * .8 > meio + vao)) morrer();
          else if (!c.foi && x < X - 30) {
            c.foi = true;
            passou++;
            som.moeda();
            joga({ valor: passou });
            subir('+1', ...naTela(p.tela, X, y - 40, VL, VA));
          }
        });
        ctx.fillStyle = '#c9782f';
        ctx.fillRect(0, VA - 50, VL, 50);
        ctx.fillStyle = '#22c065';
        ctx.fillRect(0, VA - 50, VL, 12);
        ctx.fillStyle = '#1a1446';
        ctx.fillRect(0, VA - 53, VL, 4);
        // Os outros, meio transparentes, onde estavam no último recado.
        ctx.globalAlpha = .4;
        for (const [id, f] of fantasmas) {
          f.y += (f.alvo - f.y) * Math.min(1, dt * 10);
          f.x += (f.d - dist - f.x) * Math.min(1, dt * 6);
          if (Math.abs(f.x) < 330 && agora - f.visto < 1500) porRosto(ctx, quem(estado, id), X + f.x, f.y, 17);
        }
        ctx.globalAlpha = 1;
        asa = Math.max(0, asa - dt * 5);
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#1a1446';
        ctx.lineWidth = 4;
        for (const l of [-1, 1]) {
          ctx.save(); ctx.translate(X + l * 17, y + 3); ctx.rotate(l * (.5 - asa * 1.3));
          ctx.beginPath(); ctx.ellipse(l * 13, 0, 16, 8, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        porRosto(ctx, eu, X, y, R + 3, morto ? queda * 5 : Math.max(-.4, Math.min(.9, vy / 700)));
        ctx.font = '400 58px Bowlby, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 10;
        ctx.lineJoin = 'round';
        ctx.strokeText(String(passou), VL / 2, 86);
        ctx.fillText(String(passou), VL / 2, 86);
        if (morto && queda >= 1) {
          ctx.font = '700 25px Rubik, sans-serif';
          ctx.strokeText('Olha a galera voando', VL / 2, 126);
          ctx.fillText('Olha a galera voando', VL / 2, 126);
          // Sem ninguém pra seguir, a câmera acompanha quem tá mais longe.
          const lider = Math.max(0, ...[...fantasmas.values()].filter((f) => agora - f.visto < 1500).map((f) => f.d));
          if (lider > dist) dist += Math.min((lider - dist) * dt * 2, 900 * dt);
        }
        if (!morto && agora - ultimoEco > 140) { ultimoEco = agora; eco(Math.round(dist), Math.round(y)); }
      },
    });
    const soltar = tocavel(p.el, bater);
    return {
      el: h('div', { class: 'tela inteira' }, p.el),
      evento({ t, de, d }) {
        if (t !== 'eco') return;
        const f = fantasmas.get(de) ?? { y: d[1], x: 0 };
        fantasmas.set(de, Object.assign(f, { d: d[0], alvo: d[1], visto: performance.now() }));
      },
      sair() { soltar(); p.sair(); },
    };
  },
});

/* ---------- Torre de engradado ---------- */
const [TL, TA] = [420, 640];
const ALTO = 38;
const PALETA = ['#ff8a1f', '#ffd02e', '#ff4b3e', '#7fe3ea', '#ff9ccb', '#22c065', '#8a4fff'];
export const torre = rodadas({
  dica: () => 'Toca pra soltar',
  montar({ estado, jogo, joga, eco }) {
    const rng = semente(jogo.semente);
    const pilha = [{ x: TL / 2 - 90, l: 180, cor: PALETA[0] }];
    const caindo = [];
    const outros = new Map();
    let camera = 0;
    let acabou = Boolean(jogo.meu?.fim);
    let seguidas = 0;
    let fase = 0;
    let lado = 1;
    let brilho = 0;
    let balanco = 0;
    const novo = () => { const topo = pilha.at(-1); lado = rng() < .5 ? -1 : 1; fase = 0; return { l: topo.l, cor: PALETA[pilha.length % PALETA.length], x: 0 }; };
    let atual = novo();
    const andares = () => pilha.length - 1;
    const alturaDe = (i) => TA - 90 - (i + 1) * ALTO + camera;

    const soltar = () => {
      if (acabou) return;
      const topo = pilha.at(-1);
      const erro = atual.x - topo.x;
      const y = alturaDe(pilha.length);
      if (Math.abs(erro) < 6) {
        // Encaixe perfeito, e três seguidos devolvem um pouco de base.
        seguidas++;
        atual.x = topo.x;
        if (seguidas >= 3) { const mais = Math.min(14, 180 - atual.l); atual.l += mais; atual.x -= mais / 2; }
        brilho = 1;
        som.tampa(Math.min(3, seguidas), .3);
        subir(seguidas > 1 ? `perfeito x${seguidas}` : 'perfeito', ...naTela(p.tela, atual.x + atual.l / 2, y - 12, TL, TA), '#ffd02e', 22);
        vibrar(25);
      } else {
        seguidas = 0;
        const sobra = Math.min(Math.abs(erro), atual.l);
        caindo.push({ x: erro > 0 ? atual.x + atual.l - sobra : atual.x, y, l: sobra, cor: atual.cor, vy: 0, vx: Math.sign(erro) * 60, a: 0 });
        atual.l -= sobra;
        if (erro < 0) atual.x = topo.x;
        som.pancada(.5);
        vibrar(12);
        balanco = Math.sign(erro) * .012;
        if (atual.l < 7) {
          acabou = true;
          som.cai();
          vibrar(200);
          joga({ valor: andares(), fim: true });
          return;
        }
      }
      pilha.push(atual);
      joga({ valor: andares() });
      eco(andares());
      atual = novo();
    };
    const engradado = (ctx, x, y, l, cor) => {
      ctx.fillStyle = cor;
      ctx.strokeStyle = '#1a1446';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x, y, l, ALTO, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgb(255 255 255 / .35)';
      ctx.fillRect(x + 4, y + 4, Math.max(0, l - 8), 5);
      ctx.fillStyle = 'rgb(26 20 70 / .28)';
      const vaos = Math.max(1, Math.round(l / 34));
      const larg = l / vaos;
      if (l > 14) for (let i = 0; i < vaos; i++) { ctx.beginPath(); ctx.roundRect(x + i * larg + larg * .2, y + 14, larg * .6, 13, 4); ctx.fill(); }
    };
    const p = palco({
      l: TL, a: TA, classe: 'ceu',
      desenhar(ctx, dt, agora) {
        const alvo = Math.max(0, (pilha.length - 6) * ALTO);
        camera += (alvo - camera) * Math.min(1, dt * 6);
        const alto = Math.min(1, camera / 1100);
        const fundo = ctx.createLinearGradient(0, 0, 0, TA);
        fundo.addColorStop(0, `hsl(${225 + alto * 25} ${75 - alto * 20}% ${58 - alto * 42}%)`);
        fundo.addColorStop(1, `hsl(${28 + alto * 210} 90% ${76 - alto * 46}%)`);
        ctx.fillStyle = fundo;
        ctx.fillRect(0, 0, TL, TA);
        if (alto > .3) { ctx.fillStyle = `rgb(255 255 255 / ${alto - .3})`; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % TL, ((i * 151) + camera * .2) % TA, 2.5, 2.5); }
        ctx.fillStyle = '#c9782f';
        ctx.fillRect(0, TA - 90 + camera, TL, 200);
        ctx.fillStyle = '#1a1446';
        ctx.fillRect(0, TA - 90 + camera, TL, 4);
        // Até onde os outros já chegaram.
        ctx.font = '700 17px Rubik, sans-serif';
        for (const [id, n] of outros) {
          const y = alturaDe(n) + ALTO / 2;
          if (y < -20 || y > TA) continue;
          ctx.strokeStyle = 'rgb(255 255 255 / .6)';
          ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(TL, y); ctx.stroke(); ctx.setLineDash([]);
          porRosto(ctx, quem(estado, id), 24, y, 15);
        }
        balanco *= 1 - dt * 3;
        ctx.save();
        ctx.translate(TL / 2, TA); ctx.rotate(Math.sin(agora / 90) * balanco); ctx.translate(-TL / 2, -TA);
        pilha.forEach((b, i) => { const y = alturaDe(i); if (y < TA + 40 && y > -60) engradado(ctx, b.x, y, b.l, b.cor); });
        if (brilho > 0) { const b = pilha.at(-1); ctx.strokeStyle = `rgb(255 255 255 / ${brilho})`; ctx.lineWidth = 6 + (1 - brilho) * 18; ctx.strokeRect(b.x, alturaDe(pilha.length - 1), b.l, ALTO); brilho -= dt * 2.4; }
        ctx.restore();
        if (!acabou) {
          fase += dt * (1.45 + Math.min(1.7, andares() * .06) + jogo.nivel * .12);
          atual.x = TL / 2 - atual.l / 2 - lado * Math.cos(fase) * (TL / 2 - atual.l / 2 + 55);
          engradado(ctx, atual.x, alturaDe(pilha.length) - 7, atual.l, atual.cor);
        }
        for (const c of caindo) { c.vy += 1_300 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.a += dt * 3; ctx.save(); ctx.translate(c.x + c.l / 2, c.y + ALTO / 2); ctx.rotate(c.a * Math.sign(c.vx)); engradado(ctx, -c.l / 2, -ALTO / 2, c.l, c.cor); ctx.restore(); }
        while (caindo[0]?.y > TA + 100) caindo.shift();
        ctx.font = '400 54px Bowlby, sans-serif';
        ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = '#1a1446'; ctx.fillStyle = '#fff';
        ctx.strokeText(String(andares()), TL / 2, 80); ctx.fillText(String(andares()), TL / 2, 80);
        if (acabou) { const txt = `Caiu com ${plural(andares(), 'andar', 'andares')}`; ctx.font = '700 25px Rubik, sans-serif'; ctx.strokeText(txt, TL / 2, 120); ctx.fillText(txt, TL / 2, 120); }
      },
    });
    const largar = tocavel(p.el, soltar);
    return {
      el: h('div', { class: 'tela inteira' }, p.el),
      evento({ t, de, d }) { if (t === 'eco') outros.set(de, d[0]); },
      sair() { largar(); p.sair(); },
    };
  },
});
