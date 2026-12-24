import { CAIXAS, PREMIOS, RARIDADES, nomeDaPeca } from './caras.js';
import { h, rosto, vibrar } from './dom.js';
import { chover, estourar, noMeio, tremer } from './festa.js';
import { icone } from './icones.js';
import { som } from './som.js';

const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const moeda = () => h('i', { class: 'moeda', 'aria-hidden': 'true' });
export const saldo = (n) => h('span', { class: 'saldo' }, moeda(), h('span', {}, String(n)));

const comPeca = (dono, { parte, n }) => ({ cara: { ...dono, [parte]: n, ...(parte === 'cabelo' && { extra: 0 }) } });
const cartao = (dono, premio, classe = '') => h('div', { class: `premio r${premio.raridade} ${classe}` }, rosto(comPeca(dono, premio)), h('small', {}, nomeDaPeca(premio.parte, premio.n)));

function sorteado(caixa) {
  let dado = Math.random() * 100;
  const nivel = caixa.chances.findIndex((c) => (dado -= c) < 0);
  const opcoes = PREMIOS.filter((p) => p.raridade === nivel);
  return opcoes[Math.floor(Math.random() * opcoes.length)];
}

/*
 * `eu()` devolve o personagem com moedas e itens. O prêmio já vem decidido do servidor:
 * a roleta aqui é só o suspense, com a peça certa plantada no lugar onde ela para.
 */
export function telaCaixas({ eu, aoAbrir, aoVoltar, aoUsar }) {
  let girando = false;
  let vivo = true;
  const carteira = h('div', {});
  const palco = h('div', { class: 'palco-caixas' });
  const album = h('section', {});

  const mostrarAlbum = (p) => album.replaceChildren(h('h2', {}, `Tua coleção: ${p.itens.length} de ${PREMIOS.length}`),
    h('div', { class: 'album' }, [...PREMIOS].sort((a, b) => a.raridade - b.raridade).map((x) => cartao(p, x, p.itens.includes(x.id) ? '' : 'falta'))));
  const vitrine = () => {
    const p = eu();
    carteira.replaceChildren(saldo(p.moedas));
    palco.replaceChildren(...CAIXAS.map((c) => h('button', {
      class: `caixa-loja ${c.id} ${p.moedas < c.preco ? 'cara' : ''}`, type: 'button', onclick: () => { if (!girando) aoAbrir(c.id); },
    }, icone('caixa', 'gigantesco'), h('strong', {}, c.nome), saldo(c.preco),
    h('span', { class: 'chances' }, c.chances.map((n, r) => (n ? h('span', { class: `r${r}` }, `${RARIDADES[r]} ${n}%`) : null))))));
    mostrarAlbum(p);
  };

  const revelar = ({ premio, repetido, troco, personagem }) => {
    const grande = rosto(comPeca(personagem, premio), 'enorme');
    palco.replaceChildren(h('div', { class: `revelado r${premio.raridade}` }, h('span', { class: 'etiqueta' }, RARIDADES[premio.raridade]), grande,
      h('strong', {}, nomeDaPeca(premio.parte, premio.n)),
      repetido ? h('p', {}, `Tu já tinha essa. Voltaram ${troco} moedas.`) : null,
      h('div', { class: 'dupla' },
        h('button', { class: 'botao claro', type: 'button', onclick: vitrine }, 'Abrir outra'),
        h('button', { class: 'botao', type: 'button', onclick: () => aoUsar(premio) }, 'Usar agora'))));
    carteira.replaceChildren(saldo(personagem.moedas));
    mostrarAlbum(personagem);
    som.premio(premio.raridade);
    vibrar(premio.raridade > 2 ? [80, 50, 80, 50, 300] : 80);
    estourar(...noMeio(grande), { n: 20 + premio.raridade * 15, forca: 300 + premio.raridade * 90, tipo: 'tampa', r: 10 });
    if (premio.raridade > 2) { chover(60 * (premio.raridade - 1)); tremer(palco, 10); }
  };

  vitrine();
  const el = h('div', { class: 'tela caixas' },
    h('header', { class: 'topo' }, h('h1', { class: 'grande' }, 'Caixas'), carteira),
    palco,
    h('p', { class: 'detalhe' }, 'Moeda se ganha jogando, e quem ganha a partida leva mais.'),
    album,
    h('div', { class: 'rodape' }, h('button', { class: 'botao claro', type: 'button', onclick: aoVoltar }, 'Voltar')));

  return {
    el,
    atualizar() { if (!girando && !palco.querySelector('.revelado')) vitrine(); },
    async premio(msg) {
      girando = true;
      const caixa = CAIXAS.find((c) => c.id === msg.caixa);
      const CERTA = 34;
      const fila = Array.from({ length: 40 }, (_, i) => (i === CERTA ? msg.premio : sorteado(caixa)));
      const fita = h('div', { class: 'fita' }, fila.map((p) => cartao(msg.personagem, p)));
      const janela = h('div', { class: 'roleta' }, fita, h('i', { class: 'agulha' }));
      palco.replaceChildren(janela);
      carteira.replaceChildren(saldo(msg.personagem.moedas - msg.troco));
      const passo = fita.children[1].offsetLeft - fita.children[0].offsetLeft;
      const fim = fita.children[CERTA].offsetLeft + passo / 2 - janela.clientWidth / 2 + (Math.random() - .5) * passo * .6;
      if (!calmo.matches) {
        const DURA = 5_200;
        const inicio = performance.now();
        let batida = -1;
        await new Promise((pronto) => {
          const girar = (agora) => {
            if (!vivo) return pronto();
            const t = Math.min(1, (agora - inicio) / DURA);
            const x = fim * (1 - (1 - t) ** 4);
            fita.style.transform = `translateX(${-x}px)`;
            const n = Math.floor((x + janela.clientWidth / 2) / passo);
            if (n !== batida) { batida = n; som.roleta(); }
            if (t < 1) requestAnimationFrame(girar); else pronto();
          };
          requestAnimationFrame(girar);
        });
        if (!vivo) return;
        fita.children[CERTA].classList.add('escolhida');
        await new Promise((ok) => { setTimeout(ok, 550); });
      }
      girando = false;
      if (vivo) revelar(msg);
    },
    sair() { vivo = false; },
  };
}
