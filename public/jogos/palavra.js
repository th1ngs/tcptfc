import { h, quem, rosto, vibrar } from '../dom.js';
import { pular } from '../festa.js';
import { som } from '../som.js';

const limpar = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/g, '');

export function stop({ estado, agir }) {
  const { jogo } = estado;
  const letra = jogo.letra.toLowerCase();
  if (jogo.fase === 'escreve') {
    return [`stop-${jogo.numero}`, () => {
      let relogio = null;
      const textos = jogo.colunas.map((_, i) => jogo.minhas[i] ?? '');
      const mandar = () => { clearTimeout(relogio); relogio = null; agir('escreve', { textos }); };
      const vale = (t) => limpar(t).startsWith(letra);
      const linhas = jogo.colunas.map((nome, i) => {
        const campo = h('input', {
          id: `stop${i}`, maxlength: '28', autocomplete: 'off', autocapitalize: 'none', enterkeyhint: i < 4 ? 'next' : 'done', value: textos[i], placeholder: `${jogo.letra}...`,
          oninput: () => { textos[i] = campo.value; conferir(); relogio ??= setTimeout(mandar, 250); },
          onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); (linhas[i + 1]?.querySelector('input') ?? campo).focus(); if (i === 4) campo.blur(); } },
        });
        return h('label', { class: 'campo-stop' }, h('span', {}, nome), campo);
      });
      const botao = h('button', { class: 'botao botao-stop', type: 'button', onclick: () => { mandar(); agir('stop'); } }, 'STOP!');
      const conferir = () => { linhas.forEach((l, i) => l.classList.toggle('ok', vale(textos[i]))); botao.disabled = !textos.every(vale); };
      conferir();
      let parou = null;
      return {
        el: h('div', { class: 'tela stop' }, h('div', { class: 'cabeca-stop' }, h('strong', { class: 'letrona' }, jogo.letra), h('p', { class: 'detalhe' }, 'Tudo tem que começar com essa letra')), linhas, h('div', { class: 'rodape' }, botao)),
        atualizar(novo) {
          if (!novo.jogo.parou || parou) return;
          parou = novo.jogo.parou;
          som.gol();
          vibrar([80, 40, 160]);
          botao.disabled = true;
          botao.textContent = parou === novo.eu ? 'Tu gritou STOP!' : `STOP de ${quem(novo, parou).nome}!`;
          pular(botao);
        },
        sair: () => { if (relogio) mandar(); },
      };
    }];
  }
  return [`stop-${jogo.numero}-${jogo.coluna}`, () => {
    const lista = h('ul', { class: 'respostas-stop' });
    const nota = h('p', { class: 'espera' });
    const atualizar = (e) => {
      const { jogo: j } = e;
      const acabou = j.fase === 'soma';
      if (acabou && !lista.classList.contains('somou')) { lista.classList.add('somou'); if (j.ganhos[e.eu]) som.certo(); else som.pop(); }
      nota.textContent = acabou ? '' : 'Toca nas que tu acha que não valem';
      lista.replaceChildren(...j.respostas.map((r) => {
        const pessoa = quem(e, r.id);
        return h('li', {}, h('button', {
          type: 'button', class: `resposta-stop ${!r.vale || r.caiu ? 'caiu' : ''} ${r.eu ? 'marquei' : ''}`, disabled: acabou || r.id === e.eu || !r.vale, onclick: () => { som.toque(); agir('contra', { alvo: r.id }); },
        }, rosto(pessoa), h('span', { class: 'quem' }, r.texto || 'em branco', h('small', {}, pessoa.nome)),
        acabou ? h('strong', { class: 'pts' }, j.ganhos[r.id] ? `+${j.ganhos[r.id]}` : '0') : r.contra ? h('span', { class: 'contra' }, `${r.contra} contra`) : null));
      }));
    };
    atualizar(estado);
    return { el: h('div', { class: 'tela' }, h('p', { class: 'rotulo' }, `Letra ${jogo.letra}, coluna ${jogo.coluna + 1} de ${jogo.colunas.length}`), h('h1', { class: 'grande' }, jogo.colunas[jogo.coluna]), lista, nota), atualizar };
  }];
}
