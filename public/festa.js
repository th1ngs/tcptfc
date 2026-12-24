import { desenhoDentes } from './dom.js';

// Partículas por cima de tudo. O canvas só trabalha enquanto tiver alguma coisa voando.
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const CONFETES = ['#ffd02e', '#ff4b3e', '#22c065', '#ff9ccb', '#8a4fff', '#7fe3ea', '#ffffff', '#ff8a1f'];
let tela;
let pincel;
let vivas = [];
let antes = 0;
let tampa;

function preparar() {
  if (tela) return;
  tela = document.createElement('canvas');
  tela.className = 'festa';
  tela.setAttribute('aria-hidden', 'true');
  document.body.append(tela);
  pincel = tela.getContext('2d');
  tampa = new Path2D(desenhoDentes);
}

function girar(agora) {
  const dt = Math.min(.04, (agora - antes) / 1000 || .016);
  antes = agora;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (tela.width !== Math.round(innerWidth * dpr) || tela.height !== Math.round(innerHeight * dpr)) {
    tela.width = Math.round(innerWidth * dpr);
    tela.height = Math.round(innerHeight * dpr);
  }
  pincel.setTransform(1, 0, 0, 1, 0, 0);
  pincel.clearRect(0, 0, tela.width, tela.height);
  vivas = vivas.filter((p) => (p.vida -= dt) > 0 && p.y < innerHeight + 60);
  for (const p of vivas) {
    p.vy += p.g * dt;
    p.vx *= 1 - p.ar * dt;
    p.vy *= 1 - p.ar * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.a += p.va * dt;
    pincel.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
    pincel.globalAlpha = Math.min(1, p.vida * 3);
    if (p.texto) {
      pincel.font = `400 ${p.r}px Bowlby, sans-serif`;
      pincel.textAlign = 'center';
      pincel.lineWidth = p.r / 5;
      pincel.lineJoin = 'round';
      pincel.strokeStyle = '#1a1446';
      pincel.strokeText(p.texto, 0, 0);
      pincel.fillStyle = p.cor;
      pincel.fillText(p.texto, 0, 0);
      continue;
    }
    pincel.rotate(p.a);
    // Achata pra parecer que tá girando no ar.
    pincel.scale(p.r / 50, (p.r / 50) * (p.tipo === 'faisca' ? 1 : Math.cos(p.a * 2.3)));
    pincel.fillStyle = p.cor;
    if (p.tipo === 'tampa') { pincel.translate(-50, -50); pincel.fill(tampa); } else if (p.tipo === 'faisca') { pincel.beginPath(); pincel.arc(0, 0, 50, 0, 7); pincel.fill(); } else pincel.fillRect(-50, -28, 100, 56);
  }
  pincel.globalAlpha = 1;
  if (vivas.length) requestAnimationFrame(girar);
  else pincel.clearRect(-9999, -9999, 1e5, 1e5);
}
function soltar(novas) {
  if (calmo.matches) return;
  preparar();
  const parado = !vivas.length;
  vivas.push(...novas.slice(0, 260 - vivas.length));
  if (parado) { antes = performance.now(); requestAnimationFrame(girar); }
}
// O confete do pódio não pode tapar o jogo que começou.
export const varrer = () => vivas.forEach((p) => { p.vida = Math.min(p.vida, .2); });
const acaso = (de, ate) => de + Math.random() * (ate - de);
const cor = (cores = CONFETES) => cores[Math.floor(Math.random() * cores.length)];

// Chuva de confete e tampinha, pro fim da partida.
export const chover = (n = 90) => soltar(Array.from({ length: n }, () => ({
  tipo: Math.random() < .3 ? 'tampa' : 'papel', cor: cor(), r: acaso(6, 13), x: acaso(0, innerWidth), y: acaso(-innerHeight * .8, -20),
  vx: acaso(-40, 40), vy: acaso(60, 200), g: 190, ar: .5, a: acaso(0, 6), va: acaso(-5, 5), vida: acaso(3, 5),
})));

export function estourar(x, y, { n = 14, cores, forca = 260, tipo = 'faisca', r = 6 } = {}) {
  soltar(Array.from({ length: n }, () => {
    const a = acaso(0, Math.PI * 2);
    const v = acaso(.3, 1) * forca;
    return { tipo, cor: cor(cores), r: acaso(.5, 1.2) * r, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - forca * .3, g: 500, ar: 1.5, a: 0, va: acaso(-9, 9), vida: acaso(.4, .9) };
  }));
}
export const subir = (texto, x, y, corTexto = '#ffd02e', r = 26) => soltar([{ texto, cor: corTexto, r, x, y, vx: 0, vy: -120, g: 40, ar: 1, a: 0, va: 0, vida: .9 }]);

export function noMeio(el) {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

export function tremer(el, forca = 8) {
  if (calmo.matches) return;
  el.animate(Array.from({ length: 7 }, (_, i) => ({ transform: `translate(${acaso(-forca, forca) * (1 - i / 6)}px, ${acaso(-forca, forca) * (1 - i / 6)}px)` })), { duration: 280 });
}
export const sacudir = (el) => { if (!calmo.matches) el.animate([0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300 }); };
export const pular = (el) => { if (!calmo.matches) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); };
