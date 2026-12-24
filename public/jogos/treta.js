import { h, quem, rosto, tampinhaLisa, vibrar } from '../dom.js';
import { estourar, noMeio, pular, tremer } from '../festa.js';
import { icone } from '../icones.js';
import { rapido, rodadas } from '../motor.js';
import { som } from '../som.js';

/* ---------- Faroeste ---------- */
export const faroeste = rodadas({
  montar({ estado, jogo, joga }) {
    const alvos = jogo.ordem.filter((id) => id !== estado.eu);
    const el = h('div', { class: 'tela faroeste' });
    let largada = null;
    let feito = Boolean(jogo.meu);
    const recado = (grande, texto, classe = '') => el.replaceChildren(...[h('div', { class: `duelo ${classe}` }, h('strong', { class: 'gigante' }, grande), h('p', { class: 'detalhe' }, texto)), el.querySelector('.pe')].filter(Boolean));
    const atirar = (id, e) => {
      if (feito) return;
      feito = true;
      const alvo = e.currentTarget;
      joga({ alvo: id, ms: performance.now() - largada });
      som.boom();
      vibrar(80);
      alvo.classList.add('alvejado');
      estourar(...noMeio(alvo), { n: 26, forca: 420, cores: ['#ff8a1f', '#ffd02e', '#1a1446'] });
      tremer(el, 10);
      el.querySelectorAll('.alvo-vivo').forEach((b) => { b.disabled = true; });
    };
    const sacar = () => {
      if (feito) return;
      som.vai();
      vibrar(60);
      el.replaceChildren(...[h('h1', { class: 'ja' }, 'JÁ!'), h('div', { class: `mira ${alvos.length > 4 ? 'muitos' : ''}` }, alvos.map((id) => rapido({ class: 'alvo-vivo' }, (e) => atirar(id, e), rosto(quem(estado, id)), h('span', {}, quem(estado, id).nome)))), el.querySelector('.pe')].filter(Boolean));
      el.classList.add('valendo');
      requestAnimationFrame(() => { largada = performance.now(); });
    };
    recado('Calma...', 'Mão no coldre. Ainda não!', 'tenso');
    if (jogo.meu) recado(jogo.meu.travou ? 'Travou!' : 'Pá!', 'Esperando os outros');
    // Tocou antes da hora: a arma trava.
    el.addEventListener('pointerdown', () => {
      if (feito || largada != null || el.classList.contains('valendo')) return;
      feito = true;
      joga({ travou: true });
      som.errado();
      vibrar([80, 40, 80]);
      recado('Travou!', 'Sacou antes da hora. Essa tu só assiste.', 'travou');
    });
    const relogio = setTimeout(sacar, jogo.espera);
    return { el, sair: () => clearTimeout(relogio) };
  },
  mostra(estado) {
    const { tiros, caidos } = estado.jogo.revela;
    const de = (id) => rosto(quem(estado, id));
    return {
      titulo: caidos.length ? (caidos.includes(estado.eu) ? 'Te acertaram!' : tiros.some((t) => t.de === estado.eu && t.valeu) ? 'Na mosca!' : 'Quem caiu, caiu') : 'Ninguém acertou ninguém',
      topo: tiros.length ? h('div', { class: 'tiros' }, tiros.map((t, i) => h('div', { class: t.valeu ? 'valeu' : 'vento', style: { '--i': String(i) } },
        de(t.de), h('b', {}, t.valeu ? 'PÁ!' : t.morto ? 'já era' : 'errou'), h('span', { class: t.valeu ? 'tombou' : '' }, de(t.alvo))))) : null,
    };
  },
});

/* ---------- Racha ou rouba ---------- */
export const racha = rodadas({
  montar({ jogo, joga }) {
    const opcoes = [[false, 'Racha', 'Todo mundo rachou: 3 pra cada'], [true, 'Rouba', 'Só tu roubou: 6 pra ti']];
    const botoes = opcoes.map(([rouba, nome, conta]) => h('button', {
      class: `mao ${rouba ? 'roubar' : 'rachar'}`, type: 'button', disabled: Boolean(jogo.meu), 'aria-pressed': String(jogo.meu?.rouba === rouba),
      onclick: (e) => {
        joga({ rouba });
        som.moeda();
        vibrar(20);
        pular(e.currentTarget);
        botoes.forEach((b) => { b.disabled = true; b.setAttribute('aria-pressed', String(b === e.currentTarget)); });
      },
    }, h('div', {}, nome, h('small', {}, conta))));
    return { el: h('div', { class: 'tela maos' }, h('div', { class: 'saco' }, icone('racha'), h('p', { class: 'detalhe' }, 'Dois ladrões ou mais? Ladrão fica sem nada, e quem rachou ganha 2.')), botoes) };
  },
  mostra(estado) {
    const { ladroes, caso, gente } = estado.jogo.revela;
    const nome = (id) => (id === estado.eu ? 'Tu' : quem(estado, id).nome);
    const titulo = !gente.length ? 'Ninguém quis o dinheiro' : [`Todo mundo rachou. Que lindo`, `${nome(ladroes[0])} levou tudo!`, `${ladroes.length} ladrões se atrapalharam`][caso];
    return {
      titulo,
      topo: h('div', { class: 'maos-abertas' }, gente.map((id, i) => h('div', { class: ladroes.includes(id) ? 'ladrao' : '', style: { '--i': String(i) } }, h('span', {}, ladroes.includes(id) ? '😈' : '🤝'), rosto(quem(estado, id))))),
    };
  },
});

/* ---------- Ninguém comigo ---------- */
export const sozinho = rodadas({
  montar({ jogo, joga }) {
    const casas = Array.from({ length: jogo.ate }, (_, i) => i + 1).map((n) => h('button', {
      class: 'numerao', type: 'button', disabled: Boolean(jogo.meu), 'aria-pressed': String(jogo.meu?.n === n),
      onclick: (e) => {
        joga({ n });
        som.tapa();
        vibrar(20);
        pular(e.currentTarget);
        casas.forEach((b) => { b.disabled = true; b.setAttribute('aria-pressed', String(b === e.currentTarget)); });
      },
    }, String(n), h('small', {}, `${n} ${n > 1 ? 'pontos' : 'ponto'}`)));
    return { el: h('div', { class: 'tela maos' }, h('div', {}, h('h1', { class: 'grande' }, 'Escolhe um número'), h('p', { class: 'detalhe' }, 'Só vale se ninguém mais escolher o mesmo.')), h('div', { class: 'numeros' }, casas)) };
  },
  mostra(estado) {
    const { escolhas } = estado.jogo.revela;
    const { ate } = estado.jogo;
    const de = (n) => Object.keys(escolhas).filter((id) => escolhas[id] === n);
    const meu = de(escolhas[estado.eu]);
    return {
      titulo: !(estado.eu in escolhas) ? 'Dormiu no ponto' : meu.length === 1 ? `O ${escolhas[estado.eu]} é só teu!` : 'Tiveram a mesma ideia que tu',
      topo: h('div', { class: 'quem-foi' }, Array.from({ length: ate }, (_, i) => ate - i).map((n, i) => {
        const gente = de(n);
        return h('div', { class: gente.length === 1 ? 'so' : gente.length ? 'trombou' : 'vazio', style: { '--i': String(i) } }, h('b', {}, String(n)), h('span', {}, gente.map((id) => rosto(quem(estado, id)))));
      })),
    };
  },
});

/* ---------- Jokenpô, campo minado e dado ---------- */
const MAOS = [['Pedra', '✊'], ['Papel', '✋'], ['Tesoura', '✌️']];
export const jokenpo = rodadas({
  montar({ jogo, joga }) {
    const botoes = MAOS.map(([nome, mao], n) => h('button', {
      class: 'mao', type: 'button', disabled: Boolean(jogo.meu), 'aria-pressed': String(jogo.meu?.mao === n),
      onclick: (e) => {
        joga({ mao: n });
        som.tapa();
        vibrar(20);
        pular(e.currentTarget);
        botoes.forEach((b, i) => { b.disabled = true; b.setAttribute('aria-pressed', String(i === n)); });
      },
    }, h('span', {}, mao), nome));
    return { el: h('div', { class: 'tela maos' }, h('h1', { class: 'grande' }, 'Qual é a tua?'), botoes) };
  },
  mostra(estado) {
    const { maos } = estado.jogo.revela;
    return { topo: h('div', { class: 'maos-abertas' }, Object.entries(maos).map(([id, n], i) => h('div', { style: { '--i': String(i) } }, h('span', {}, MAOS[n][1]), rosto(quem(estado, id))))) };
  },
});

export const campo = rodadas({
  montar({ estado: inicial, jogo, joga }) {
    let meu = jogo.meu ?? { abertas: [] };
    const andamento = h('div', { class: 'andamento' });
    const total = h('strong', { class: 'conta-certas' }, String(meu.abertas.length));
    const casas = Array.from({ length: jogo.casas }, (_, n) => h('button', { class: 'casa-campo', type: 'button', 'aria-label': `Tampinha ${n + 1}`, onclick: () => { som.toque(); joga({ casa: n }); } },
      h('span', { class: 'verso' }, tampinhaLisa('#ffd02e')), h('span', { class: 'frente' })));
    const parar = h('button', { class: 'botao', type: 'button', onclick: () => { som.moeda(); joga({ parar: true }); } });
    const pintar = () => {
      casas.forEach((c, n) => {
        const boa = meu.abertas.includes(n);
        const bomba = meu.boom === n;
        c.disabled = boa || Boolean(meu.fim);
        if ((boa || bomba) && !c.classList.contains('virada')) {
          c.classList.add('virada', bomba ? 'bum' : 'boa');
          c.lastChild.replaceChildren(bomba ? icone('bomba') : h('b', {}, `+1`));
        }
      });
      total.textContent = String(meu.boom != null ? 0 : meu.abertas.length);
      parar.disabled = Boolean(meu.fim) || !meu.abertas.length;
      parar.textContent = meu.boom != null ? 'Perdeu tudo' : meu.fim ? `Garantiu ${meu.abertas.length}` : meu.abertas.length ? `Parar e garantir ${meu.abertas.length}` : 'Abre a primeira';
    };
    const verOutros = (e) => andamento.replaceChildren(...Object.entries(e.jogo.andamento).filter(([id]) => id !== e.eu).map(([id, txt]) => h('span', { class: txt === 'boom' ? 'foi-se' : txt.endsWith('ok') ? 'salvo' : '' }, rosto(quem(e, id)), txt === 'boom' ? 'bum' : txt.replace(' ok', ''))));
    pintar();
    verOutros(inicial);
    return {
      el: h('div', { class: 'tela campo-minado' }, h('div', { class: 'placarzinho' }, h('span', {}, '4 bombas em 20 tampinhas'), total), h('div', { class: 'casas-campo' }, casas), andamento, parar),
      atualizar(e) {
        verOutros(e);
        const novo = e.jogo.meu;
        if (!novo || (novo.abertas.length === meu.abertas.length && novo.fim === meu.fim)) return;
        const casa = novo.boom ?? novo.abertas.at(-1);
        if (novo.boom != null) { som.boom(); vibrar([200, 60, 200]); estourar(...noMeio(casas[casa]), { n: 40, forca: 480, cores: ['#ff8a1f', '#ffd02e', '#1a1446'] }); tremer(casas[0].parentElement, 14); } else if (novo.abertas.length > meu.abertas.length) { som.tampa(Math.min(3, novo.abertas.length - 1), .16); vibrar(12); pular(total); }
        meu = novo;
        pintar();
      },
    };
  },
});

const PINTAS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
function cubo(n, classe = '') {
  const el = h('span', { class: `cubo ${classe}`, 'aria-label': String(n) });
  el.innerHTML = `<svg viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" rx="20" fill="#fff" stroke="#1a1446" stroke-width="6"/>${PINTAS[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#1a1446"/>`).join('')}</svg>`;
  return el;
}

const escolha = { chave: null, q: 1, f: 1 };
export function dado({ estado, agir }) {
  const { jogo } = estado;
  const minha = jogo.vez === estado.eu && jogo.fase === 'aposta';
  const { aposta, fim } = jogo;
  const roda = h('div', { class: 'roda-dado' }, jogo.ordem.map((id) => h('div', { class: `${id === jogo.vez && !fim ? 'vez' : ''} ${jogo.quantos[id] ? '' : 'morto'} ${fim?.perdeu === id ? 'perdeu' : ''}` },
    rosto(quem(estado, id)), h('span', {}, quem(estado, id).nome),
    fim ? h('div', { class: 'dadinhos' }, (jogo.dados[id] ?? []).map((n) => cubo(n, n === fim.f ? 'conta-esse' : ''))) : h('small', {}, jogo.quantos[id] ? `${jogo.quantos[id]} ${jogo.quantos[id] > 1 ? 'dados' : 'dado'}` : 'fora'))));

  if (fim) {
    return [`dado-${jogo.numero}-m`, () => ({
      el: h('div', { class: 'tela' }, h('p', { class: 'rotulo' }, `${quem(estado, fim.duvidou).nome} duvidou de ${quem(estado, fim.de).nome}`),
        h('h1', { class: 'grande aposta-feita' }, `Tinha ${fim.tem} de`, cubo(fim.f)),
        h('p', { class: 'detalhe' }, `A aposta era ${fim.q}. ${fim.perdeu === estado.eu ? 'Tu perde' : `${quem(estado, fim.perdeu).nome} perde`} um dado.`), roda),
      atualizar() {},
      pronta() { som.dados(); setTimeout(() => (fim.perdeu === estado.eu ? (som.errado(), vibrar(150)) : som.certo()), 700); },
    })];
  }
  const chave = `${estado.rodada}-${jogo.numero}-${aposta?.q}-${aposta?.f}`;
  if (escolha.chave !== chave) {
    // Já deixa pronta a menor aposta que vale.
    const [q, f] = !aposta ? [1, jogo.dados[estado.eu]?.[0] ?? 1] : aposta.f < 6 ? [aposta.q, aposta.f + 1] : [aposta.q + 1, 1];
    Object.assign(escolha, { chave, q, f });
  }
  return [`dado-${jogo.numero}-${aposta?.q ?? 0}-${aposta?.f ?? 0}-${jogo.vez}`, () => {
    const vale = () => escolha.q <= jogo.naMesa && (!aposta || escolha.q > aposta.q || (escolha.q === aposta.q && escolha.f > aposta.f));
    const quantos = h('strong', { class: 'chute-numero' });
    const faces = [1, 2, 3, 4, 5, 6].map((n) => rapido({ class: 'face', 'aria-label': `Número ${n}` }, () => { escolha.f = n; som.toque(); pintar(); }, cubo(n)));
    const apostar = h('button', { class: 'botao', type: 'button', onclick: () => { som.certo(); agir('aposta', { q: escolha.q, f: escolha.f }); } });
    const pintar = () => {
      quantos.textContent = String(escolha.q);
      faces.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === escolha.f)));
      apostar.disabled = !vale();
      apostar.textContent = vale() ? 'Apostar' : 'Tem que subir';
    };
    const mais = (n) => { escolha.q = Math.min(jogo.naMesa, Math.max(1, escolha.q + n)); som.tique(); pintar(); };
    pintar();
    const meus = jogo.dados[estado.eu] ?? [];
    return {
      el: h('div', { class: 'tela dado' }, roda,
        h('div', { class: 'aposta-atual' }, aposta
          ? [h('span', {}, `${aposta.de === estado.eu ? 'Tu disse' : `${quem(estado, aposta.de).nome} disse`} que tem`), h('h1', { class: 'grande aposta-feita' }, `${aposta.q} de`, cubo(aposta.f))]
          : h('h1', { class: 'grande' }, minha ? 'Tu começa' : `${quem(estado, jogo.vez).nome} começa`), h('small', {}, `${jogo.naMesa} dados na mesa`)),
        meus.length ? h('div', { class: 'meus-dados' }, h('small', {}, 'Só tu vê'), h('div', {}, meus.map((n) => cubo(n)))) : h('p', { class: 'espera' }, 'Tu ficou sem dado. Assiste aí.'),
        h('div', { class: 'rodape' }, minha
          ? [h('div', { class: 'mais-menos' }, rapido({ class: 'botao claro', 'aria-label': 'Menos' }, () => mais(-1), '−'), quantos, rapido({ class: 'botao claro', 'aria-label': 'Mais' }, () => mais(1), '+')),
            h('div', { class: 'faces' }, faces),
            h('div', { class: 'dupla' }, aposta ? h('button', { class: 'botao perigo', type: 'button', onclick: () => agir('duvido') }, 'Duvido!') : null, apostar)]
          : meus.length ? h('p', { class: 'espera' }, `Vez de ${quem(estado, jogo.vez).nome}`) : null)),
      atualizar() {},
      pronta() { if (minha) { vibrar(60); som.pop(); } else if (!aposta) som.dados(); },
    };
  }];
}
