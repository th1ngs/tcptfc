import { acaso, bater, corpo, DT, giro, linhaDoQuadro, mover } from './fisica.js';
import { arena, porOrdem } from './motor.js';
import { embaralha, randomInt, sorteia } from './util.js';

// Arenas quadradas de 1000 por 1000, com parede em volta.
const LADO = 1000;
const MEIO = LADO / 2;
const R = 50;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const preso = (v) => Math.max(R, Math.min(LADO - R, v));

const emRoda = (ids, raio = 340) => new Map(ids.map((id, i) => {
  const a = (i / ids.length) * giro - Math.PI / 2;
  return [id, corpo(id, MEIO + Math.cos(a) * raio, MEIO + Math.sin(a) * raio, R)];
}));
function cercar(c) {
  if (c.x !== preso(c.x)) { c.x = preso(c.x); c.vx *= -.6; }
  if (c.y !== preso(c.y)) { c.y = preso(c.y); c.vy *= -.6; }
}
// Bate todo mundo com todo mundo. `encostou` recebe cada dupla que tá colada.
function trombar(lista, mola, encostou) {
  let forca = 0;
  lista.forEach((a, i) => lista.slice(i + 1).forEach((b) => {
    const perto = dist(a, b) < a.r + b.r + 8;
    forca = Math.max(forca, bater(a, b, mola));
    if (perto) encostou?.(a, b);
  }));
  return forca;
}
const rumo = (c, alvo, forca = .85) => { const a = Math.atan2(alvo.y - c.y, alvo.x - c.x); return { x: Math.cos(a) * forca, y: Math.sin(a) * forca }; };
const maisPerto = (c, lista) => lista.reduce((m, o) => (!m || dist(c, o) < dist(c, m) ? o : m), null);
// Foge de alguém sem se enfiar no canto.
function fugir(c, de) {
  const longe = { x: c.x * 2 - de.x, y: c.y * 2 - de.y };
  const meio = Math.max(Math.abs(c.x - MEIO), Math.abs(c.y - MEIO)) / MEIO;
  const k = Math.max(0, meio - .5) * 1.7;
  return rumo(c, { x: longe.x + (MEIO - longe.x) * k, y: longe.y + (MEIO - longe.y) * k });
}
const segundos = (t) => (t * DT).toFixed(1).replace('.', ',');

export const batata = arena({
  id: 'batata', nome: 'Batata quente', tipo: 'arena', min: 2, total: 2, limite: 70_000, relogio: false,
  resumo: 'Tá contigo! Encosta em alguém e corre.',
  como: 'Tá com a bomba? Encosta em alguém. Não tá? Foge.',
  regras: 'Alguém começa com a bomba na cabeça e corre mais que os outros. Encostou em alguém, passou. Quando estoura, quem tiver com ela tá fora. O último de pé ganha.',
  titulo: ['escapou da bomba', 'escaparam da bomba'],
  mundo(ctx) {
    const ids = embaralha(ctx.ids());
    const vivos = emRoda(ids);
    const caiu = {};
    const com = new Set();
    let pavio = 0;
    let estoura = 0;
    let proxima = 1;
    let leva = 0;
    let pancada = 0;
    let tique = 0;

    const acender = (t) => {
      leva++;
      embaralha([...vivos.keys()]).slice(0, Math.max(1, Math.floor(vivos.size / 3))).forEach((id) => com.add(id));
      pavio = Math.round(acaso(105, 160) - Math.min(35, leva * 7));
      estoura = t + pavio;
    };
    const passar = (a, b) => {
      if (com.has(a.id) === com.has(b.id)) return;
      const [de, para] = com.has(a.id) ? [a, b] : [b, a];
      if (tique < (de.trava ?? 0)) return;
      com.delete(de.id);
      com.add(para.id);
      // Quem recebeu fica tonto um instante, senão devolve na mesma hora.
      para.trava = tique + 9;
    };
    const doBot = (c) => {
      const outros = [...vivos.values()].filter((o) => o !== c);
      if (com.has(c.id)) {
        const alvo = maisPerto(c, outros.filter((o) => !com.has(o.id)));
        return alvo ? { ...rumo(c, alvo), dash: dist(c, alvo) < 260 && Math.random() < .06 } : null;
      }
      const perigo = maisPerto(c, outros.filter((o) => com.has(o.id)));
      if (!perigo || dist(c, perigo) > 420) return rumo(c, { x: MEIO + Math.sin(tique / 30 + c.pode) * 200, y: MEIO + Math.cos(tique / 25) * 200 }, .3);
      return { ...fugir(c, perigo), dash: dist(c, perigo) < 170 && Math.random() < .05 };
    };

    return {
      publico: { todos: ids },
      passo(entradas, t) {
        tique = t;
        if (!com.size && t >= proxima) acender(t);
        for (const c of vivos.values()) {
          const entrada = ctx.bot(c.id) ? doBot(c) : entradas[c.id];
          mover(c, entrada, t, t < (c.trava ?? 0) ? 250 : com.has(c.id) ? 1_180 : 1_000);
          cercar(c);
        }
        pancada = Math.max(pancada, trombar([...vivos.values()], .7, passar));
        if (com.size && t >= estoura) {
          for (const id of com) { vivos.delete(id); caiu[id] = t; }
          com.clear();
          proxima = t + 24;
        }
      },
      quadro() {
        const q = { p: [...vivos.values()].map((c) => linhaDoQuadro(c, tique, com.has(c.id) ? 1 : 0)), f: com.size ? Math.round(((estoura - tique) / pavio) * 100) : 0, b: Math.round(pancada) };
        pancada = 0;
        return q;
      },
      acabou: () => vivos.size <= 1,
      pontuar() {
        const durou = Object.fromEntries(ids.filter((id) => vivos.has(id) || caiu[id]).map((id) => [id, vivos.has(id) ? 1e6 : caiu[id]]));
        return { ganhos: porOrdem(durou), linhas: Object.fromEntries(Object.entries(durou).map(([id, t]) => [id, t === 1e6 ? 'ficou inteiro' : `estourou aos ${Math.round(t * DT)} s`])) };
      },
      tirar(id) { vivos.delete(id); com.delete(id); delete caiu[id]; },
    };
  },
});

const REINADO = 25 / DT;
export const coroa = arena({
  id: 'coroa', nome: 'Rouba a coroa', tipo: 'arena', min: 2, total: 2, limite: REINADO * DT * 1_000,
  resumo: 'Pega a coroa e foge de todo mundo.',
  como: 'Encosta em quem tá com a coroa pra roubar.',
  regras: 'Tem uma coroa só. Encosta nela pra pegar e foge, porque quem encostar em ti rouba. São 25 segundos, e ganha quem ficar mais tempo com ela.',
  titulo: ['é quem manda aqui', 'são quem manda aqui'],
  mundo(ctx) {
    const ids = embaralha(ctx.ids());
    const gente = emRoda(ids, 380);
    const segurou = Object.fromEntries(ids.map((id) => [id, 0]));
    const solta = { x: MEIO, y: MEIO };
    let dono = null;
    let trava = 0;
    let pancada = 0;
    let tique = 0;

    const pegar = (id) => { dono = id; trava = tique + 13; };
    const roubar = (a, b) => {
      if (tique < trava) return;
      if (a.id === dono) pegar(b.id);
      else if (b.id === dono) pegar(a.id);
    };
    const doBot = (c) => {
      if (c.id === dono) {
        const caca = maisPerto(c, [...gente.values()].filter((o) => o !== c));
        return caca ? { ...fugir(c, caca), dash: dist(c, caca) < 180 && Math.random() < .05 } : null;
      }
      const alvo = gente.get(dono) ?? solta;
      return { ...rumo(c, alvo, .8), dash: dist(c, alvo) < 260 && Math.random() < .035 };
    };

    return {
      publico: { todos: ids },
      passo(entradas, t) {
        tique = t;
        for (const c of gente.values()) {
          mover(c, ctx.bot(c.id) ? doBot(c) : entradas[c.id], t, c.id === dono ? 930 : 1_040);
          cercar(c);
          if (!dono && dist(c, solta) < R + 40) pegar(c.id);
        }
        pancada = Math.max(pancada, trombar([...gente.values()], .9, roubar));
        if (dono) segurou[dono]++;
      },
      quadro() {
        const q = { p: [...gente.values()].map((c) => linhaDoQuadro(c, tique, segurou[c.id])), d: dono, c: dono ? null : [Math.round(solta.x), Math.round(solta.y)], b: Math.round(pancada) };
        pancada = 0;
        return q;
      },
      acabou: () => tique >= REINADO || gente.size <= 1,
      pontuar: () => ({
        ganhos: porOrdem(segurou),
        linhas: Object.fromEntries(Object.entries(segurou).map(([id, t]) => [id, t ? `segurou por ${segundos(t)} s` : 'nem encostou nela'])),
      }),
      tirar(id) {
        if (id === dono) { Object.assign(solta, { x: gente.get(id).x, y: gente.get(id).y }); dono = null; }
        gente.delete(id);
        delete segurou[id];
      },
    };
  },
});

const PISOS = 9;
const PISO = LADO / PISOS;
const VOO = 7; // tiques no ar depois da investida
export const chao = arena({
  id: 'chao', nome: 'Chão sumindo', tipo: 'arena', min: 2, total: 2, relogio: false,
  resumo: 'Onde tu pisa, cai. Não para de correr.',
  como: 'Não para! O raio pula por cima do buraco.',
  regras: 'Cada azulejo que alguém pisa racha e cai logo depois. Fica correndo, e usa o raio pra pular por cima dos buracos. O último de pé ganha.',
  titulo: ['não pisa em falso', 'não pisam em falso'],
  mundo(ctx) {
    const ids = embaralha(ctx.ids());
    const vivos = emRoda(ids, 360);
    const caiu = {};
    const cai = Array(PISOS * PISOS).fill(0); // 0 inteiro, n cai no tique n, -1 já foi
    let pancada = 0;
    let tique = 0;
    const casa = (x, y) => (x < 0 || y < 0 || x >= LADO || y >= LADO ? null : Math.floor(y / PISO) * PISOS + Math.floor(x / PISO));
    const nota = (x, y) => { const n = casa(x, y); return n == null || cai[n] < 0 ? 0 : cai[n] ? 1 : 3; };

    const doBot = (c) => {
      if (c.rumo == null || Math.random() < .3) {
        const jeito = (a, d) => nota(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d);
        const opcoes = Array.from({ length: 12 }, (_, i) => (i / 12) * giro).map((a) => ({ a, n: jeito(a, PISO) * 3 + jeito(a, PISO * 2) + (jeito(a, PISO) ? jeito(a, PISO * 3) : 0) - Math.abs(Math.sin((a - (c.rumo ?? a)) / 2)) * 1.5 + Math.random() }));
        const melhor = opcoes.reduce((m, o) => (o.n > m.n ? o : m));
        c.rumo = melhor.a;
        c.pula = !jeito(melhor.a, PISO) && jeito(melhor.a, PISO * 2) > 0;
      }
      return { x: Math.cos(c.rumo) * .75, y: Math.sin(c.rumo) * .75, dash: c.pula };
    };

    return {
      publico: { todos: ids, pisos: PISOS },
      passo(entradas, t) {
        tique = t;
        for (const c of vivos.values()) { mover(c, ctx.bot(c.id) ? doBot(c) : entradas[c.id], t, 950); cercar(c); }
        pancada = Math.max(pancada, trombar([...vivos.values()], .8));
        cai.forEach((quando, n) => { if (quando > 0 && t >= quando) cai[n] = -1; });
        // Depois de um tempo o chão começa a cair sozinho, pra ninguém ficar enrolando.
        if (t > 160 && t % 5 === 0) { const n = randomInt(cai.length); if (!cai[n]) cai[n] = t + 16; }
        for (const c of [...vivos.values()]) {
          if (t < 14 || t < c.dash + VOO) continue;
          const n = casa(preso(c.x), preso(c.y));
          if (cai[n] < 0) { vivos.delete(c.id); caiu[c.id] = t; } else if (!cai[n]) cai[n] = t + 13;
        }
      },
      quadro() {
        const q = { p: [...vivos.values()].map((c) => linhaDoQuadro(c, tique)), g: cai.map((n) => (n < 0 ? 2 : n ? 1 : 0)).join(''), b: Math.round(pancada) };
        pancada = 0;
        return q;
      },
      acabou: () => vivos.size <= 1,
      pontuar() {
        const durou = Object.fromEntries(ids.filter((id) => vivos.has(id) || caiu[id]).map((id) => [id, vivos.has(id) ? 1e6 : caiu[id]]));
        return { ganhos: porOrdem(durou), linhas: Object.fromEntries(Object.entries(durou).map(([id, t]) => [id, t === 1e6 ? 'ficou de pé' : `caiu aos ${Math.round(t * DT)} s`])) };
      },
      tirar(id) { vivos.delete(id); delete caiu[id]; },
    };
  },
});

const QUADROS = 16;
const QUADRO = LADO / QUADROS;
const PINTURA = 25 / DT;
export const pinta = arena({
  id: 'pinta', nome: 'Pinta tudo', tipo: 'arena', min: 2, total: 2, limite: PINTURA * DT * 1_000,
  resumo: 'Suja o chão com a tua cor, até por cima dos outros.',
  como: 'Passa por cima de tudo. O rolo pinta mais grosso.',
  regras: 'Por onde tu passa, o chão fica da tua cor, mesmo que já fosse de outro. O rolo deixa teu rastro bem mais grosso por uns segundos. Em 25 segundos, ganha quem tiver mais chão.',
  titulo: ['pintou o sete', 'pintaram o sete'],
  mundo(ctx) {
    const ids = embaralha(ctx.ids());
    const gente = emRoda(ids, 380);
    const chaoDe = Array(QUADROS * QUADROS).fill(null);
    let rolo = null;
    let pancada = 0;
    let tique = 0;
    const centro = (n) => ({ x: (n % QUADROS + .5) * QUADRO, y: (Math.floor(n / QUADROS) + .5) * QUADRO });

    const doBot = (c) => {
      if (rolo && dist(c, rolo) < 350) return rumo(c, rolo);
      if (!c.alvo || dist(c, c.alvo) < 60 || Math.random() < .01) {
        const chutes = Array.from({ length: 10 }, () => randomInt(chaoDe.length)).filter((n) => chaoDe[n] !== c.id).map(centro);
        c.alvo = maisPerto(c, chutes.filter((p) => dist(c, p) > 90)) ?? centro(randomInt(chaoDe.length));
      }
      return { ...rumo(c, c.alvo, .8), dash: Math.random() < .015 };
    };

    return {
      publico: { todos: ids, lado: QUADROS },
      passo(entradas, t) {
        tique = t;
        if (!rolo && t % 90 === 40) rolo = { x: acaso(150, 850), y: acaso(150, 850) };
        for (const c of gente.values()) {
          mover(c, ctx.bot(c.id) ? doBot(c) : entradas[c.id], t, 1_050);
          cercar(c);
          if (rolo && dist(c, rolo) < R + 38) { rolo = null; c.grosso = t + 80; }
        }
        pancada = Math.max(pancada, trombar([...gente.values()], 1));
        for (const c of embaralha([...gente.values()])) {
          const alcance = t < (c.grosso ?? 0) ? 128 : 58;
          for (let n = 0; n < chaoDe.length; n++) if (dist(c, centro(n)) < alcance) chaoDe[n] = c.id;
        }
      },
      quadro() {
        const q = {
          p: [...gente.values()].map((c) => linhaDoQuadro(c, tique, tique < (c.grosso ?? 0) ? 1 : 0)),
          g: chaoDe.map((id) => (id == null ? '.' : ids.indexOf(id))).join(''), r: rolo && [Math.round(rolo.x), Math.round(rolo.y)], b: Math.round(pancada),
        };
        pancada = 0;
        return q;
      },
      acabou: () => tique >= PINTURA || gente.size <= 1,
      pontuar() {
        const tem = Object.fromEntries([...gente.keys()].map((id) => [id, chaoDe.filter((x) => x === id).length]));
        return { ganhos: porOrdem(tem), linhas: Object.fromEntries(Object.entries(tem).map(([id, n]) => [id, `pintou ${Math.round((n / chaoDe.length) * 100)}% do chão`])) };
      },
      tirar(id) { gente.delete(id); chaoDe.forEach((x, n) => { if (x === id) chaoDe[n] = null; }); },
    };
  },
});

const [VERDE, VIRANDO, VERMELHO] = [0, 1, 2];
export const batatinha = arena({
  id: 'batatinha', nome: 'Batatinha frita 1, 2, 3', tipo: 'arena', min: 2, total: 2, limite: 40_000,
  resumo: 'Corre enquanto ela não olha. Olhou, congela.',
  como: 'Segura pra correr. Solta antes de ela virar!',
  regras: 'Segura a tela pra correr até a linha. Quando a tampinha gigante for virar, solta na hora: se ela te pegar correndo, tu volta um pedaço e fica tonto. Os três primeiros a chegar encerram a corrida.',
  titulo: ['corre sem ser visto', 'correm sem ser vistos'],
  mundo(ctx) {
    const gente = new Map(embaralha(ctx.ids()).map((id) => [id, { id, y: 0, v: 0, tonto: 0, medo: acaso(.55, .95) }]));
    const ids = [...gente.keys()];
    const chegada = [];
    let luz = VERDE;
    let muda = 30 + randomInt(30);
    let virou = 0;
    let tique = 0;

    const trocar = (t) => {
      luz = (luz + 1) % 3;
      if (luz === VIRANDO) muda = t + 9;
      else if (luz === VERMELHO) { virou = t; muda = t + 18 + randomInt(22); for (const c of gente.values()) c.vacila = Math.random() > c.medo; } else muda = t + sorteia([14, 22, 32, 45, 60]);
    };
    const botCorre = (c) => luz === VERDE || (luz === VIRANDO && Math.random() > .25) || (luz === VERMELHO && c.vacila && tique < virou + 9);

    return {
      publico: { todos: ids },
      passo(entradas, t) {
        tique = t;
        if (t >= muda) trocar(t);
        for (const c of gente.values()) {
          if (chegada.includes(c.id)) continue;
          const corre = t >= c.tonto && (ctx.bot(c.id) ? botCorre(c) : (entradas[c.id]?.y ?? 0) < 0);
          // Um quarto de segundo de tolerância, pra internet lenta não entregar ninguém.
          if (luz === VERMELHO && corre && t > virou + 5) { c.y = Math.max(0, c.y - 200); c.v = 0; c.tonto = t + 24; continue; }
          c.v = Math.max(0, Math.min(6.4, c.v + (corre ? .9 : -2.2)));
          c.y += c.v;
          if (c.y >= LADO) { c.y = LADO; chegada.push(c.id); }
        }
      },
      quadro: () => ({ l: luz, p: ids.filter((id) => gente.has(id)).map((id) => { const c = gente.get(id); return [id, 0, Math.round(c.y), tique < c.tonto ? 1 : 0, c.v > 0 ? 1 : 0, chegada.indexOf(id) + 1]; }) }),
      acabou: () => chegada.length >= Math.min(3, gente.size),
      pontuar() {
        const foi = Object.fromEntries([...gente.values()].map((c) => [c.id, chegada.includes(c.id) ? 1e6 - chegada.indexOf(c.id) : Math.round(c.y)]));
        return { ganhos: porOrdem(foi), linhas: Object.fromEntries(Object.keys(foi).map((id) => [id, chegada.includes(id) ? `chegou em ${chegada.indexOf(id) + 1}º` : `andou ${Math.round(foi[id] / 10)}% do caminho`])) };
      },
      tirar(id) { gente.delete(id); if (chegada.includes(id)) chegada.splice(chegada.indexOf(id), 1); },
    };
  },
});
