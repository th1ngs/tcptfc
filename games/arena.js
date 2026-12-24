import { acaso, bater, corpo, DT, giro, linhaDoQuadro, mover } from './fisica.js';
import { arena, porOrdem } from './motor.js';
import { embaralha } from './util.js';

export const sumo = arena({
  id: 'sumo', nome: 'Sumô de tampinha', tipo: 'arena', min: 2,
  resumo: 'Empurra todo mundo pra fora da mesa.', como: 'Arrasta pra mover. O raio dá a pancada.',
  regras: 'Arrasta o dedo pra mover tua tampinha e aperta o raio pra dar uma investida. Quem cair da mesa tá fora, e a mesa vai encolhendo. São 3 rodadas.',
  titulo: ['não cai da mesa nem a pau', 'não caem da mesa nem a pau'],
  limite: 32_000,
  mundo(ctx) {
    const ids = embaralha(ctx.ids());
    const vivos = new Map(ids.map((id, i) => {
      const a = (i / ids.length) * giro;
      return [id, corpo(id, Math.cos(a) * 290, Math.sin(a) * 290, 58)];
    }));
    const caiu = {};
    let raio = 460;
    let pancada = 0;
    let tique = 0;

    const doBot = (c, t) => {
      // Vai em quem tiver perto, mas volta pro meio quando a beirada aperta.
      const beira = Math.hypot(c.x, c.y) / raio;
      let alvo = { x: 0, y: 0 };
      if (beira < .66) alvo = [...vivos.values()].filter((o) => o !== c).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0] ?? alvo;
      const a = Math.atan2(alvo.y - c.y, alvo.x - c.x) + Math.sin(t / 9 + c.r + c.x / 90) * .5;
      return { x: Math.cos(a) * .8, y: Math.sin(a) * .8, dash: beira < .6 && Math.random() < .03 };
    };

    return {
      publico: { todos: ids },
      passo(entradas, t) {
        tique = t;
        raio = Math.max(105, 460 - Math.max(0, t - 40) * .85);
        for (const c of vivos.values()) mover(c, ctx.bot(c.id) ? doBot(c, t) : entradas[c.id], t, 1_050);
        const lista = [...vivos.values()];
        lista.forEach((a, i) => lista.slice(i + 1).forEach((b) => { pancada = Math.max(pancada, bater(a, b, 1.15)); }));
        for (const c of lista) if (Math.hypot(c.x, c.y) > raio + 12) { vivos.delete(c.id); caiu[c.id] = t; }
      },
      quadro() {
        const q = { r: Math.round(raio), p: [...vivos.values()].map((c) => linhaDoQuadro(c, tique)), b: Math.round(pancada) };
        pancada = 0;
        return q;
      },
      acabou: () => vivos.size <= 1,
      pontuar() {
        const durou = Object.fromEntries(ctx.ids().filter((id) => vivos.has(id) || caiu[id]).map((id) => [id, vivos.has(id) ? 1e6 : caiu[id]]));
        return {
          ganhos: porOrdem(durou),
          linhas: Object.fromEntries(Object.entries(durou).map(([id, t]) => [id, t === 1e6 ? 'ficou na mesa' : `caiu aos ${Math.round(t * DT)} s`])),
        };
      },
      tirar(id) { vivos.delete(id); delete caiu[id]; },
    };
  },
});

const CAMPO = { l: 640, a: 960, gol: 250 };
export const futebol = arena({
  id: 'futebol', nome: 'Futebol de tampinha', tipo: 'arena', min: 2,
  resumo: 'Dois times, uma bolinha e muito esbarrão.', como: 'Tu ataca pra cima. O raio chuta forte.',
  regras: 'Tu sempre ataca pra cima. Arrasta pra mover, encosta na bola pra empurrar e aperta o raio pra chutar forte. Ganha quem fizer 3 gols, ou quem tiver mais em 1 minuto.',
  titulo: ['é craque de tampinha', 'são craques de tampinha'],
  total: 1, limite: (ctx) => (ctx.curto ? 40_000 : 60_000),
  mundo(ctx) {
    const times = {};
    embaralha(ctx.ids()).forEach((id, i) => { times[id] = i % 2; });
    const jogadores = new Map(Object.keys(times).map((id) => [id, corpo(id, 0, 0, 40)]));
    const bola = { ...corpo('bola', 0, 0, 26, .3), atrito: .975 };
    const gols = [0, 0];
    const marcou = {};
    let pancada = 0;
    let tique = 0;
    let volta = 0; // até quando fica parado depois do gol
    let ultimo = null;
    let autor = null;

    const arrumar = () => {
      Object.assign(bola, { x: CAMPO.l / 2, y: CAMPO.a / 2, vx: 0, vy: 0 });
      for (const t of [0, 1]) {
        const time = [...jogadores.values()].filter((c) => times[c.id] === t);
        time.forEach((c, i) => Object.assign(c, {
          x: (CAMPO.l * (i + 1)) / (time.length + 1), y: t ? 210 + (i % 2) * 90 : CAMPO.a - 210 - (i % 2) * 90, vx: 0, vy: 0,
        }));
      }
    };
    arrumar();

    // O time 0 ataca pra cima (y menor); o 1, pra baixo.
    const doBot = (c) => {
      const t = times[c.id];
      const golDeles = { x: CAMPO.l / 2, y: t ? CAMPO.a : 0 };
      const perto = [...jogadores.values()].filter((o) => times[o.id] === t).sort((a, b) => Math.hypot(a.x - bola.x, a.y - bola.y) - Math.hypot(b.x - bola.x, b.y - bola.y))[0];
      const mira = Math.atan2(golDeles.y - bola.y, golDeles.x - bola.x);
      // Um vai na bola por trás, os outros guardam posição entre ela e o próprio gol.
      const alvo = perto === c
        ? { x: bola.x - Math.cos(mira) * 60, y: bola.y - Math.sin(mira) * 60 }
        : { x: (bola.x + CAMPO.l / 2) / 2, y: (bola.y + (t ? 60 : CAMPO.a - 60)) / 2 };
      const d = Math.hypot(alvo.x - c.x, alvo.y - c.y);
      const pronto = perto === c && d < 34;
      const destino = pronto ? bola : alvo;
      const a = Math.atan2(destino.y - c.y, destino.x - c.x);
      return { x: Math.cos(a) * .75, y: Math.sin(a) * .75, dash: pronto && Math.random() < .12 };
    };
    const parede = (c) => {
      const noGol = c === bola && Math.abs(c.x - CAMPO.l / 2) < CAMPO.gol / 2 - 10;
      if (c.x < c.r) { c.x = c.r; c.vx = Math.abs(c.vx) * .8; }
      if (c.x > CAMPO.l - c.r) { c.x = CAMPO.l - c.r; c.vx = -Math.abs(c.vx) * .8; }
      if (noGol) return;
      if (c.y < c.r) { c.y = c.r; c.vy = Math.abs(c.vy) * .8; }
      if (c.y > CAMPO.a - c.r) { c.y = CAMPO.a - c.r; c.vy = -Math.abs(c.vy) * .8; }
    };

    return {
      publico: { times, gols, campo: CAMPO },
      passo(entradas, t) {
        tique = t;
        if (t < volta) return;
        if (t === volta) arrumar();
        for (const c of jogadores.values()) mover(c, ctx.bot(c.id) ? doBot(c) : entradas[c.id], t, 1_150);
        mover(bola, null, t, 0);
        const lista = [...jogadores.values()];
        lista.forEach((a, i) => lista.slice(i + 1).forEach((b) => { pancada = Math.max(pancada, bater(a, b, .5) * .6); }));
        for (const c of lista) {
          const forca = bater(c, bola, .9);
          if (forca) { ultimo = c.id; pancada = Math.max(pancada, forca); }
        }
        const v = Math.hypot(bola.vx, bola.vy);
        if (v > 1_300) { bola.vx *= 1_300 / v; bola.vy *= 1_300 / v; }
        for (const c of [...lista, bola]) parede(c);
        if (bola.y < -bola.r || bola.y > CAMPO.a + bola.r) {
          const time = bola.y < 0 ? 0 : 1;
          gols[time]++;
          autor = ultimo;
          if (times[ultimo] === time) marcou[ultimo] = (marcou[ultimo] ?? 0) + 1;
          volta = t + 34;
        }
      },
      quadro() {
        const q = { p: [...jogadores.values()].map((c) => linhaDoQuadro(c, tique)), o: [Math.round(bola.x), Math.round(bola.y)], b: Math.round(pancada), g: [...gols], gol: tique < volta ? autor : null };
        pancada = 0;
        return q;
      },
      acabou: () => Math.max(...gols) >= (ctx.curto ? 2 : 3) || !Object.values(times).includes(0) || !Object.values(times).includes(1),
      pontuar() {
        const venceu = gols[0] === gols[1] ? null : Number(gols[1] > gols[0]);
        return {
          ganhos: Object.fromEntries(Object.keys(times).map((id) => [id, (venceu == null ? 1 : times[id] === venceu ? 3 : 0) * 10 + (marcou[id] ?? 0)])),
          linhas: Object.fromEntries(Object.keys(times).map((id) => [id, `time ${['vermelho', 'azul'][times[id]]}, ${marcou[id] ? `${marcou[id]} ${marcou[id] > 1 ? 'gols' : 'gol'}` : 'sem gol'}`])),
          revela: { gols: [...gols] },
        };
      },
      tirar(id) { jogadores.delete(id); delete times[id]; },
    };
  },
});

const LADO = 1000;
const CASA = 5;
const POR_LADO = LADO / CASA;
export const minhoca = arena({
  id: 'minhoca', nome: 'Minhoca', tipo: 'arena', min: 2,
  resumo: 'Faz curva e não encosta em rastro nenhum.', como: 'Segura um lado da tela pra virar.',
  regras: 'Tua minhoca anda sozinha e deixa um rastro. Segura o lado esquerdo ou direito da tela pra virar. Bateu na parede ou num rastro, morreu. De vez em quando o rastro falha e abre um buraco pra passar.',
  titulo: ['é a última minhoca de pé', 'são as últimas minhocas de pé'],
  limite: 40_000,
  mundo(ctx) {
    const ids = embaralha(ctx.ids());
    const mapa = new Int32Array(POR_LADO * POR_LADO); // dono * 100000 + tique
    const morreu = {};
    const cobras = new Map(ids.map((id, i) => {
      const a = (i / ids.length) * giro;
      return [id, { id, n: i + 1, x: 500 + Math.cos(a) * 310, y: 500 + Math.sin(a) * 310, a: a + Math.PI / 2 + acaso(-.3, .3), furo: 40 + Math.floor(acaso(0, 30)), viva: true, rastro: [] }];
    }));
    const vivas = () => [...cobras.values()].filter((c) => c.viva);
    let tique = 0;

    const batido = (c, x, y, t) => {
      if (x < 6 || y < 6 || x > LADO - 6 || y > LADO - 6) return true;
      const v = mapa[Math.floor(y / CASA) * POR_LADO + Math.floor(x / CASA)];
      // O próprio pescoço não conta.
      return v > 0 && !(Math.floor(v / 1e5) === c.n && t - (v % 1e5) < 5);
    };
    const pintar = (c, de, t) => {
      for (let i = 0; i <= 4; i++) {
        const x = de.x + ((c.x - de.x) * i) / 4;
        const y = de.y + ((c.y - de.y) * i) / 4;
        for (const [ox, oy] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) {
          const cx = Math.floor((x + ox) / CASA);
          const cy = Math.floor((y + oy) / CASA);
          if (cx >= 0 && cy >= 0 && cx < POR_LADO && cy < POR_LADO) mapa[cy * POR_LADO + cx] ||= c.n * 1e5 + t;
        }
      }
    };
    const doBot = (c, t) => {
      const livre = (desvio) => {
        for (let d = 14; d < 190; d += 8) if (batido(c, c.x + Math.cos(c.a + desvio) * d, c.y + Math.sin(c.a + desvio) * d, t)) return d;
        return 190;
      };
      const [frente, esq, dir] = [livre(0), livre(-.75), livre(.75)];
      if (frente >= 150) return Math.random() < .06 ? Math.sign(Math.random() - .5) : 0;
      return esq > dir ? -1 : 1;
    };

    return {
      publico: { todos: ids, lado: LADO },
      passo(entradas, t) {
        tique = t;
        for (const c of vivas()) {
          const vira = ctx.bot(c.id) ? doBot(c, t) : Math.sign(entradas[c.id]?.x ?? 0);
          const de = { x: c.x, y: c.y };
          c.a += vira * 2.9 * DT;
          const v = 190 + Math.min(110, t * .2);
          c.x += Math.cos(c.a) * v * DT;
          c.y += Math.sin(c.a) * v * DT;
          const buraco = t % c.furo < 6 && t > 10;
          c.rastro.push(Math.round(c.x), Math.round(c.y), buraco ? 0 : 1);
          if (batido(c, c.x + Math.cos(c.a) * 5, c.y + Math.sin(c.a) * 5, t)) { c.viva = false; morreu[c.id] = t; }
          if (!buraco) pintar(c, de, t);
        }
      },
      // `tudo` é pra quem chegou ou voltou no meio: o rastro inteiro de cada uma.
      quadro: (tudo) => ({
        c: [...cobras.values()].map((c) => [c.id, c.viva ? 1 : 0, ...c.rastro.slice(-3 * Math.max(1, Math.round(ctx.velocidade / 3)))]),
        ...(tudo && { tudo: [...cobras.values()].map((c) => [c.id, c.rastro]) }),
      }),
      acabou: () => vivas().length <= 1,
      pontuar() {
        const durou = Object.fromEntries([...cobras.values()].map((c) => [c.id, c.viva ? 1e6 : morreu[c.id]]));
        return {
          ganhos: porOrdem(durou),
          linhas: Object.fromEntries(Object.entries(durou).map(([id, t]) => [id, t === 1e6 ? 'sobreviveu' : `durou ${Math.round(t * DT)} s`])),
        };
      },
      tirar(id) { cobras.delete(id); },
    };
  },
});
