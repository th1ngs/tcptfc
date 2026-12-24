// Ícone de cada jogo: 64 por 64, traço grosso, na mesma mão dos personagens.
const N = '#1a1446';
const A = '#ffd02e'; const V = '#ff4b3e'; const G = '#22c065'; const R = '#ff9ccb'; const B = '#4f7bff'; const C = '#7fe3ea'; const O = '#ff8a1f'; const W = '#fff'; const P = '#8a4fff';
const p = (d, f = 'none', w = 3) => `<path d="${d}" fill="${f}" stroke="${N}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const c = (x, y, r, f, w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${N}" stroke-width="${w}"/>`;
const q = (x, y, l, a, f, r = 4, w = 3) => `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="${r}" fill="${f}" stroke="${N}" stroke-width="${w}"/>`;
const t = (s, x, y, n, f = N) => `<text x="${x}" y="${y}" font-size="${n}" fill="${f}" text-anchor="middle" font-family="Bowlby, sans-serif">${s}</text>`;
const pt = (x, y, r = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${N}"/>`;
const cara = (x, y, r, f, boca = 1) => c(x, y, r, f) + pt(x - r * .35, y - r * .1, r * .14) + pt(x + r * .35, y - r * .1, r * .14) + p(`M${x - r * .4} ${y + r * .35 + (boca < 0 ? 4 : 0)}q${r * .4} ${r * .35 * boca} ${r * .8} 0`, 'none', 2.5);

const DESENHOS = {
  impostor: p('M12 30C12 10 52 10 52 30L56 50H8Z', N) + p('M14 32H50V40C50 50 36 50 32 42 28 50 14 50 14 40Z', V) + c(23, 39, 4, W, 2) + c(41, 39, 4, W, 2),
  blefe: cara(28, 34, 20, C) + p('M30 33 60 28 60 33 31 39Z', O),
  provavel: c(20, 22, 11, R) + c(44, 22, 11, C) + p('M32 60V40L28 37V32H38V60Z', A) + p('M8 58C8 44 26 42 30 48M56 58C56 44 42 42 38 46', 'none'),
  prefere: q(5, 14, 26, 36, V) + q(33, 14, 26, 36, B) + t('A', 18, 40, 20, W) + t('B', 46, 40, 20, W),
  sintonia: p('M6 48A26 26 0 0 1 58 48Z', W) + p('M32 48 20 25A26 26 0 0 1 38 23Z', G) + p('M32 48 44 26', 'none', 4) + c(32, 48, 5, V),
  mimica: c(32, 14, 9, A) + p('M32 23V42M32 28 14 18M32 28 52 34M32 42 20 58M32 42 46 56', 'none', 6),
  bomba: c(29, 38, 20, N) + p('M42 23 48 17C52 12 56 16 54 20', 'none', 4) + p('M56 8 58 14 63 15 58 19 59 24 54 21', A, 2) + p('M18 34Q20 27 27 26', 'none', 0) + `<path d="M17 36Q19 27 27 25" stroke="${W}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  rabisco: p('M8 50C18 36 20 58 30 46S44 48 50 42', 'none', 5) + p('M26 36 50 8 58 15 34 42 24 45Z', A) + p('M46 13 54 20', 'none') + p('M26 36 34 42 24 45Z', W),
  stop: p('M21 6H43L58 21V43L43 58H21L6 43V21Z', V) + t('STOP', 32, 38, 15, W),
  sumo: `<ellipse cx="32" cy="44" rx="28" ry="13" fill="${W}" stroke="${N}" stroke-width="3"/>` + cara(20, 32, 12, V) + cara(44, 32, 12, C) + p('M32 8V18M22 10 26 18M42 10 38 18', 'none'),
  futebol: q(8, 5, 48, 54, G) + p('M8 32H56M22 5V13H42V5M22 59V51H42V59', 'none', 2.5) + c(32, 32, 9, W) + p('M32 27 36.5 30.5 35 36H29L27.5 30.5Z', N, 1),
  minhoca: p('M8 52C8 36 24 38 24 50S42 58 42 42 26 28 34 16 54 14 54 22', 'none', 13) + `<path d="M8 52C8 36 24 38 24 50S42 58 42 42 26 28 34 16 54 14 54 22" fill="none" stroke="${G}" stroke-width="7" stroke-linecap="round"/>` + pt(52, 18, 2.4) + pt(57, 21, 2.4),
  voa: p('M48 4H60V24H48ZM48 44H60V62H48Z', G) + p('M10 28C-2 18-2 36 4 40L14 38Z', W) + cara(24, 34, 15, A),
  torre: q(12, 46, 40, 13, O, 2) + q(15, 33, 34, 13, A, 2) + q(20, 20, 29, 13, V, 2) + q(28, 6, 22, 11, C, 2),
  reflexo: c(32, 32, 26, G) + p('M36 10 20 36H31L27 55 45 28H34Z', A),
  guerra: q(6, 5, 52, 27, B) + q(6, 32, 52, 27, V) + p('M32 14V50M25 21 32 13 39 21M25 43 32 51 39 43', 'none', 4),
  toupeira: `<ellipse cx="32" cy="52" rx="26" ry="8" fill="${N}"/>` + p('M16 52V34C16 18 48 18 48 34V52Z', R) + pt(26, 36) + pt(38, 36) + p('M28 44H36') + `<g transform="rotate(24 44 14)">${q(30, 4, 27, 14, A)}${p('M56 11H63', 'none', 5)}</g>`,
  mosca: c(32, 36, 22, W) + c(32, 36, 13, V) + c(32, 36, 5, W, 2.5) + q(27, 4, 10, 8, A, 2) + p('M32 36 45 23', 'none', 4),
  cores: q(4, 16, 56, 32, W) + t('AZUL', 32, 39, 18, V),
  dado: `<g transform="rotate(-10 26 38)">${q(8, 20, 34, 34, W, 7)}${pt(17, 29, 3.5)}${pt(33, 29, 3.5)}${pt(25, 37, 3.5)}${pt(17, 45, 3.5)}${pt(33, 45, 3.5)}</g><g transform="rotate(14 48 18)">${q(37, 7, 21, 21, V, 5)}${pt(43, 13, 2.5)}${pt(52, 22, 2.5)}</g>`,
  campo: c(18, 20, 12, A) + c(46, 20, 12, A) + c(18, 47, 12, A) + c(46, 47, 12, N) + p('M53 38 58 32', 'none', 3) + p('M57 27 59 31 63 32 59 34', O, 1.5) + p('M12 20 17 25 25 15M12 47 17 52 25 42', 'none'),
  jokenpo: p('M18 58V40L8 24 14 20 24 32 20 6H27L32 30 40 8 47 11 40 34C50 34 50 44 44 48L40 58Z', R),
  batata: cara(30, 42, 18, C, -1) + c(30, 14, 11, N) + p('M38 6C42 0 48 2 47 7', 'none', 3) + p('M47 3 50 7 55 8 50 11 51 15 46 12', O, 1.5) + p('M4 40H9M3 48H9M55 40H60M55 48H61', 'none', 2.5),
  coroa: cara(32, 44, 17, R) + p('M14 28 11 6 23 15 32 3 41 15 53 6 50 28Z', A) + c(32, 20, 3, V, 2),
  chao: q(4, 4, 17, 17, C, 2) + q(24, 4, 17, 17, C, 2) + q(44, 4, 17, 17, O, 2) + q(4, 24, 17, 17, C, 2) + q(4, 44, 17, 17, O, 2) + q(24, 44, 17, 17, N, 2) + q(44, 24, 17, 17, N, 2) + q(47, 47, 12, 12, O, 2, 2) + cara(31, 31, 12, A, -1),
  pinta: p('M4 44C10 34 22 40 30 34S54 32 60 40V60H4Z', P) + q(16, 6, 40, 16, V) + p('M16 14H8V28H32V38', 'none', 4) + q(27, 36, 10, 20, O, 3),
  batatinha: c(32, 22, 19, R) + `<ellipse cx="24" cy="20" rx="6" ry="7" fill="${W}" stroke="${N}" stroke-width="2.5"/><ellipse cx="40" cy="20" rx="6" ry="7" fill="${W}" stroke="${N}" stroke-width="2.5"/>` + pt(24, 21, 2.8) + pt(40, 21, 2.8) + p('M15 9 27 13M49 9 37 13M27 33Q32 29 37 33', 'none', 3) + c(12, 53, 8, C) + c(32, 53, 8, A) + c(52, 53, 8, G),
  faroeste: `<ellipse cx="32" cy="26" rx="29" ry="8" fill="${O}" stroke="${N}" stroke-width="3"/>` + p('M17 25C17 4 26 3 32 9 38 3 47 4 47 25 38 29 26 29 17 25Z', O) + p('M17 21C26 25 38 25 47 21', 'none', 4) + cara(32, 45, 14, A) + p('M20 50 32 62 44 50Z', V, 2.5),
  racha: p('M24 14 18 4H46L40 14Z', G) + p('M24 14C2 30 4 60 32 60S62 30 40 14Z', G) + p('M22 15H42', 'none', 5) + t('$', 32, 48, 26, A),
  sozinho: q(6, 20, 15, 38, C) + q(24, 6, 16, 52, A) + q(43, 20, 15, 38, C) + t('6', 32, 38, 18) + pt(13.5, 38, 2.5) + pt(50.5, 38, 2.5),
  direto: p('M4 12 28 32 4 52Z', W) + p('M30 12 54 32 30 52Z', V) + p('M60 12V52', 'none', 6),
  traicao: cara(26, 34, 21, V) + p('M10 30H44L41 41C36 43 31 42 27 38 23 42 17 43 12 41Z', N) + c(19, 35, 2.8, W, 1) + c(35, 35, 2.8, W, 1) + p('M60 4 46 24 40 20 54 1Z', W) + p('M38 16 50 27M43 24 36 33', 'none', 4),
  campeonato: p('M18 8H46V24C46 40 18 40 18 24Z', A) + p('M18 12H8C8 26 14 28 20 28M46 12H56C56 26 50 28 44 28', 'none', 4) + p('M32 36V48', 'none', 6) + q(20, 48, 24, 9, A, 2),
  porrada: p('M32 2 38 18 54 8 46 24 62 32 46 40 54 56 38 46 32 62 26 46 10 56 18 40 2 32 18 24 10 8 26 18Z', V) + p('M24 24 40 40M40 24 24 40', 'none', 5),
  maratona: p('M4 42 10 22 22 18 30 30 56 36C62 40 60 50 58 52H4Z', G) + p('M4 52H60M24 26 30 22M30 31 36 27', 'none'),
  caixa: q(6, 26, 52, 32, O) + p('M6 26 14 10H50L58 26Z', A) + q(26, 20, 12, 16, W, 3) + p('M32 4V-1M18 5 15 1M46 5 49 1', 'none', 2.5),
  sorteio: p('M6 18H18L44 46H58M6 46H18L44 18H58M50 10 58 18 50 26M50 38 58 46 50 54', 'none', 5),
  monta: q(8, 8, 48, 48, W) + p('M16 22 21 27 29 17M36 22H48M16 42 21 47 29 37M36 42H48', 'none', 4),
};

export function icone(id, classe = '') {
  const caixa = document.createElement('span');
  caixa.className = `icone ${classe}`;
  caixa.setAttribute('aria-hidden', 'true');
  caixa.innerHTML = `<svg viewBox="0 -2 64 68">${DESENHOS[id] ?? c(32, 32, 24, A)}</svg>`;
  return caixa;
}
export const TEM_ICONE = Object.keys(DESENHOS);
