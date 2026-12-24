// Todos os sons são feitos na hora pelo navegador: nenhum arquivo pra baixar.
let audio = null;
let saida = null;
let mudo = false;
try { mudo = localStorage.getItem('tcptf-mudo') === '1'; } catch { /* aba anônima */ }

// O celular só libera som depois do primeiro toque.
export function acordarSom() {
  if (!audio) {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    audio = new Audio();
    saida = audio.createDynamicsCompressor();
    saida.connect(audio.destination);
  }
  if (audio.state === 'suspended') audio.resume();
}
export const semSom = () => mudo;
export function trocarSom() {
  mudo = !mudo;
  try { localStorage.setItem('tcptf-mudo', mudo ? '1' : '0'); } catch { /* aba anônima */ }
  if (!mudo) som.certo();
}

function nota(de, dur, { onda = 'triangle', vol = .16, ate = de, em = 0 } = {}) {
  if (mudo || !audio || audio.state !== 'running') return;
  const t = audio.currentTime + em;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = onda;
  o.frequency.setValueAtTime(de, t);
  if (ate !== de) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + .008);
  g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(saida);
  o.start(t);
  o.stop(t + dur + .02);
}
let chiado = null;
function ruido(dur, { vol = .2, corte = 900, ate = corte, em = 0 } = {}) {
  if (mudo || !audio || audio.state !== 'running') return;
  if (!chiado) {
    chiado = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const d = chiado.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = audio.currentTime + em;
  const s = audio.createBufferSource();
  const f = audio.createBiquadFilter();
  const g = audio.createGain();
  s.buffer = chiado;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(corte, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, ate), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(f).connect(g).connect(saida);
  s.start(t);
  s.stop(t + dur);
}
const melodia = (notas, passo, dur, extra) => notas.forEach((n, i) => n && nota(n, dur, { em: i * passo, ...extra }));

export const som = {
  toque: () => nota(420, .06, { vol: .07, ate: 300 }),
  pop: () => nota(300, .09, { vol: .13, ate: 760 }),
  tapa: () => { ruido(.09, { vol: .3, corte: 2400, ate: 300 }); nota(190, .1, { vol: .2, ate: 70 }); },
  certo: () => melodia([660, 990], .07, .14),
  errado: () => nota(190, .24, { onda: 'square', vol: .07, ate: 95 }),
  conta: () => nota(440, .12, { vol: .18 }),
  vai: () => { nota(880, .32, { vol: .2 }); nota(1320, .3, { vol: .09 }); },
  tique: () => nota(1100, .035, { onda: 'square', vol: .04 }),
  boom: () => { ruido(.6, { vol: .55, corte: 1600, ate: 60 }); nota(120, .5, { vol: .3, ate: 32 }); },
  pancada: (f = .5) => { ruido(.07, { vol: .12 + f * .2, corte: 1800, ate: 300 }); nota(240 - f * 90, .11, { vol: .08 + f * .14, ate: 80 }); },
  dash: () => ruido(.18, { vol: .14, corte: 500, ate: 3200 }),
  cai: () => nota(520, .5, { vol: .15, ate: 70 }),
  gol: () => { melodia([523, 659, 784, 1047], .08, .3, { vol: .18 }); ruido(.9, { vol: .12, corte: 1400, ate: 700 }); },
  vitoria: () => melodia([523, 523, 523, 698, 0, 659, 698, 880], .11, .28, { vol: .18 }),
  fim: () => melodia([392, 440, 523], .1, .22, { vol: .13 }),
  moeda: () => melodia([988, 1319], .06, .2, { onda: 'square', vol: .05 }),
  roleta: () => nota(760, .03, { onda: 'square', vol: .06, ate: 500 }),
  premio: (nivel) => {
    const escala = [523, 659, 784, 988, 1175, 1319, 1568];
    melodia(escala.slice(0, 2 + nivel), .09, .4, { vol: .17 });
    if (nivel >= 3) melodia(escala.slice(0, 2 + nivel).map((n) => n * 1.5), .09, .5, { vol: .07, em: .04 });
  },
  tampa: (i, dur = .28) => nota([262, 330, 392, 523][i], dur, { vol: .24 }),
  dados: () => { for (let i = 0; i < 5; i++) ruido(.04, { vol: .2, corte: 3000, ate: 900, em: i * .06 + Math.random() * .03 }); },
};
