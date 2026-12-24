import { h, quem, rosto, tampinhaLisa, vibrar } from '../dom.js';
import { estourar, noMeio, pular, sacudir, subir, tremer } from '../festa.js';
import { plural, rapido, rodadas } from '../motor.js';
import { som } from '../som.js';
import { icone } from '../icones.js';

export const toupeira = rodadas({
  dica: () => 'Não bate na tua cara',
  montar({ estado, jogo, joga, resta }) {
    let [a, e, valor] = [jogo.meu?.a ?? 0, jogo.meu?.e ?? 0, jogo.meu?.valor ?? 0];
    let acabou = Boolean(jogo.meu?.fim);
    const passou = Math.max(0, jogo.duracao + 1_500 - resta);
    const relogios = [];
    const daqui = (ms, fn) => { if (ms >= 0) relogios.push(setTimeout(fn, ms)); };
    const pontos = h('strong', { class: 'conta-certas' }, String(valor));
    const tempo = h('i');
    const dentro = Array(9).fill(null);
    const buracos = Array.from({ length: 9 }, (_, n) => rapido({ class: 'buraco', 'aria-label': `Buraco ${n + 1}` }, () => bater(n), h('span', { class: 'bicho' })));
    const campo = h('div', { class: 'buracos' }, buracos);
    const esconder = (n) => { dentro[n] = null; buracos[n].classList.remove('fora'); };
    const bater = (n) => {
      const alvo = dentro[n];
      if (!alvo || acabou) return som.toque();
      const [x, y] = noMeio(buracos[n]);
      const ruim = alvo === 'bomba' || alvo === estado.eu;
      const ganho = ruim ? -2 : alvo === 'ouro' ? 3 : 1;
      valor += ganho;
      if (ruim) { e++; vibrar(120); tremer(campo); if (alvo === 'bomba') som.boom(); else som.errado(); } else { a++; som.tapa(); vibrar(18); if (alvo === 'ouro') som.moeda(); }
      estourar(x, y, { n: ruim ? 20 : 10, cores: alvo === 'bomba' ? ['#ff8a1f', '#1a1446', '#ffd02e'] : undefined });
      subir(ganho > 0 ? `+${ganho}` : `${ganho}`, x, y - 20, ruim ? '#ff4b3e' : '#ffd02e');
      buracos[n].classList.add('amassado');
      setTimeout(() => buracos[n].classList.remove('amassado'), 160);
      esconder(n);
      pontos.textContent = String(valor);
      pular(pontos);
      joga({ a, e, valor });
    };
    for (const { t, onde, fica, quem: alvo } of jogo.agenda) {
      daqui(t - passou, () => {
        if (acabou) return;
        dentro[onde] = alvo;
        const bicho = buracos[onde].firstChild;
        bicho.replaceChildren(alvo === 'bomba' ? icone('bomba') : alvo === 'ouro' ? tampinhaLisa('url(#g-ouro)') : rosto(quem(estado, alvo)));
        bicho.classList.toggle('sou-eu', alvo === estado.eu);
        buracos[onde].classList.add('fora');
        relogios.push(setTimeout(() => { if (dentro[onde] === alvo) esconder(onde); }, fica));
      });
    }
    daqui(Math.max(0, jogo.duracao - passou), () => {
      if (acabou) return;
      acabou = true;
      for (let n = 0; n < 9; n++) esconder(n);
      som.fim();
      joga({ a, e, valor, fim: true });
    });
    tempo.animate([{ transform: `scaleX(${1 - passou / jogo.duracao})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, jogo.duracao - passou), fill: 'forwards' });
    return {
      el: h('div', { class: 'tela enxurrada' }, h('div', { class: 'regua-tempo' }, tempo),
        h('div', { class: 'placarzinho' }, h('span', {}, 'Bate em todo mundo, menos em ti'), pontos), campo),
      sair: () => relogios.forEach(clearTimeout),
    };
  },
});

const segundos = (ms, casas = 2) => (ms / 1000).toFixed(casas).replace('.', ',');
export const mosca = rodadas({
  dica: (jogo) => `Para em ${jogo.alvo / 1000} segundos`,
  montar({ jogo, joga }) {
    const inicio = performance.now();
    let parado = jogo.meu?.valor ?? null;
    let vivo = true;
    const visor = h('strong', { class: 'visor' });
    const nota = h('p', { class: 'detalhe' }, 'Conta de cabeça e toca');
    const girar = () => {
      if (!vivo) return;
      const passou = performance.now() - inicio;
      if (parado != null) { visor.textContent = segundos(parado); return; }
      const some = passou > jogo.some;
      visor.textContent = some ? '?,??' : segundos(passou);
      visor.classList.toggle('sumiu', some);
      requestAnimationFrame(girar);
    };
    girar();
    const tique = setInterval(() => { if (parado == null && performance.now() - inicio < jogo.some) som.tique(); }, 500);
    const parar = () => {
      if (parado != null) return;
      parado = performance.now() - inicio;
      const erro = Math.abs(parado - jogo.alvo);
      joga({ valor: parado });
      visor.textContent = segundos(parado);
      visor.classList.remove('sumiu');
      vibrar(40);
      nota.textContent = erro <= 50 ? 'Na mosca!' : `${segundos(erro)} s ${parado > jogo.alvo ? 'a mais' : 'a menos'}`;
      if (erro < 250) { som.certo(); estourar(...noMeio(visor), { n: 30 }); } else som.pop();
    };
    return {
      el: h('div', { class: 'tela centro toda', role: 'button', tabindex: '0', 'aria-label': 'Parar o relógio', onpointerdown: parar, onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); parar(); } } },
        h('p', { class: 'rotulo' }, 'Para em'), h('p', { class: 'alvo-tempo' }, `${jogo.alvo / 1000},00`), visor, nota),
      sair() { vivo = false; clearInterval(tique); },
    };
  },
  mostra: ({ jogo }) => ({ titulo: `Era pra parar em ${jogo.revela.alvo / 1000},00` }),
});

const TINTAS = [['VERMELHO', '#e0142f'], ['AZUL', '#1f5fe8'], ['VERDE', '#0f8f45'], ['AMARELO', '#e0a800'], ['ROSA', '#f0489a'], ['ROXO', '#7a35e8']];

export const cores = rodadas({
  dica: (jogo) => jogo.dica,
  montar({ jogo, joga, resta }) {
    let i = (jogo.meu?.a ?? 0) + (jogo.meu?.e ?? 0);
    let [a, e] = [jogo.meu?.a ?? 0, jogo.meu?.e ?? 0];
    let travado = false;
    let acabou = Boolean(jogo.meu?.fim);
    let seguidas = 0;
    const fim = performance.now() + Math.min(jogo.duracao, Math.max(0, resta - 1_200));
    const tempo = h('i');
    const conta = h('strong', { class: 'conta-certas' }, String(a));
    const fogo = h('span', { class: 'fogo' });
    const quadro = h('div', { class: 'quadro-pergunta' });
    const botoes = h('div', { class: 'respostas' });
    const responder = (certo, el) => {
      if (travado || acabou) return;
      if (certo) {
        a++;
        seguidas++;
        conta.textContent = String(a);
        pular(conta);
        som.certo();
        estourar(...noMeio(el), { n: 8, forca: 200 });
      } else {
        e++;
        seguidas = 0;
        som.errado();
        vibrar(60);
        sacudir(quadro);
      }
      fogo.textContent = seguidas > 2 ? `${seguidas} seguidas` : '';
      joga({ a, e });
      travado = true;
      botoes.classList.toggle('travado', !certo);
      setTimeout(() => { travado = false; botoes.classList.remove('travado'); i++; mostrar(); }, certo ? 60 : 650);
    };
    const mostrar = () => {
      const pergunta = jogo.lista[i % jogo.lista.length];
      quadro.replaceChildren(h('p', { class: 'conta palavrao', style: { color: TINTAS[pergunta.tinta][1] } }, TINTAS[pergunta.escrito][0]));
      botoes.replaceChildren(...pergunta.o.map((c, n) => rapido({ class: 'resposta' }, (ev) => responder(n === pergunta.c, ev.currentTarget), TINTAS[c][0])));
    };
    const relogio = setInterval(() => {
      const falta = Math.max(0, fim - performance.now());
      tempo.style.transform = `scaleX(${falta / jogo.duracao})`;
      if (falta || acabou) return;
      acabou = true;
      som.fim();
      joga({ a, e, fim: true });
      quadro.replaceChildren(h('h1', { class: 'grande' }, `Deu! ${plural(a, 'certa', 'certas')}`));
      botoes.replaceChildren();
    }, 80);
    mostrar();
    return {
      el: h('div', { class: 'tela enxurrada' }, h('div', { class: 'regua-tempo' }, tempo),
        h('div', { class: 'placarzinho' }, h('span', {}, jogo.dica), fogo, conta), quadro, botoes),
      sair: () => clearInterval(relogio),
    };
  },
});
