export const DT = .05;
const ATRITO = .92;
const EMPURRAO = 620; // velocidade que o dash soma
const RECARGA = 36; // tiques entre um dash e outro
export const giro = Math.PI * 2;
export const acaso = (de, ate) => de + Math.random() * (ate - de);

// Tampinhas que deslizam e se batem.
export function mover(c, entrada, tique, forca) {
  c.vx += (entrada?.x ?? 0) * forca * DT;
  c.vy += (entrada?.y ?? 0) * forca * DT;
  if (entrada?.dash) {
    entrada.dash = false;
    const d = Math.hypot(entrada.x, entrada.y);
    if (tique >= c.pode && d > .2) {
      c.vx += (entrada.x / d) * EMPURRAO;
      c.vy += (entrada.y / d) * EMPURRAO;
      c.pode = tique + RECARGA;
      c.dash = tique;
    }
  }
  c.x += c.vx * DT;
  c.y += c.vy * DT;
  c.vx *= c.atrito ?? ATRITO;
  c.vy *= c.atrito ?? ATRITO;
}

// Devolve a força da pancada, pra tela tremer e fazer barulho na medida.
export function bater(a, b, mola) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || .01;
  const entra = a.r + b.r - d;
  if (entra <= 0) return 0;
  const nx = dx / d;
  const ny = dy / d;
  const soma = a.m + b.m;
  a.x -= nx * entra * (b.m / soma);
  a.y -= ny * entra * (b.m / soma);
  b.x += nx * entra * (a.m / soma);
  b.y += ny * entra * (a.m / soma);
  const vel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (vel <= 0) return 0;
  const j = ((1 + mola) * vel) / soma;
  a.vx -= j * b.m * nx;
  a.vy -= j * b.m * ny;
  b.vx += j * a.m * nx;
  b.vy += j * a.m * ny;
  return vel;
}

export const corpo = (id, x, y, r = 46, m = 1) => ({ id, x, y, r, m, vx: 0, vy: 0, pode: 0, dash: -99 });
export const linhaDoQuadro = (c, tique, ...mais) => [c.id, Math.round(c.x), Math.round(c.y), Math.max(0, c.pode - tique), c.dash === tique ? 1 : 0, ...mais];
