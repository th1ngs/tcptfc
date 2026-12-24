import { h, rosto } from './dom.js';
import { BOCAS, CABELOS, CORES, ESTAMPAS, EXTRAS, MAX_FRASE, MAX_NOME, OLHOS, RARIDADES, TINTURAS, caraSorteada, raridade } from './caras.js';

const NOMES_TINTURAS = ['Preto', 'Castanho', 'Loiro', 'Vermelho', 'Azul', 'Rosa', 'Verde', 'Branco'];
const ABAS = [
  ['cabelo', 'Cabeça', CABELOS.map(([nome]) => nome)],
  ['olhos', 'Olhos', OLHOS.map(([nome]) => nome)],
  ['boca', 'Boca', BOCAS.map(([nome]) => nome)],
  ['extra', 'Extra', EXTRAS.map(([nome]) => nome)],
  ['cor', 'Cor', CORES.map(([, , nome]) => nome)],
  ['estampa', 'Estampa', ESTAMPAS.map(([nome]) => nome)],
];

export const personagemNovo = (nome = '') => ({ nome, frase: '', ...caraSorteada() });

// Edita uma cópia: nada muda no jogo até tocar em salvar.
export function telaPersonagem({ inicial, editando, aoSalvar, aoCancelar, aoApagar, avisar }) {
  const p = { estampa: 0, ...inicial };
  const itens = inicial.itens ?? [];
  const tenho = (parte, n) => !raridade(parte, n) || itens.includes(`${parte}:${n}`);
  let aba = 'cabelo';
  const retrato = h('div', { class: 'retrato' });
  const abas = h('div', { class: 'abas' });
  const pecas = h('div', { class: 'pecas' });

  const mudar = (parte, valor) => { p[parte] = valor; desenhar(); };
  const amostra = (parte, valor, nome) => {
    const nivel = raridade(parte, valor);
    const minha = tenho(parte, valor);
    return h('button', {
      class: `peca ${nivel ? `r${nivel}` : ''} ${minha ? '' : 'trancada'}`, type: 'button', 'aria-label': minha ? nome : `${nome}, só na caixa`, 'aria-pressed': String(p[parte] === valor),
      onclick: () => (minha ? mudar(parte, valor) : avisar(`${nome} é peça ${RARIDADES[nivel].toLowerCase()}. Só sai nas caixas.`)),
    }, rosto({ cara: { ...p, [parte]: valor } }));
  };

  const desenhar = () => {
    retrato.replaceChildren(rosto({ cara: p }, 'enorme'));
    abas.replaceChildren(...ABAS.map(([parte, nome]) => h('button', {
      class: 'aba', type: 'button', 'aria-pressed': String(parte === aba), onclick: () => { aba = parte; desenhar(); },
    }, nome)));
    const [, , nomes] = ABAS.find(([parte]) => parte === aba);
    pecas.replaceChildren(
      ...(aba === 'cabelo' && p.cabelo ? [h('div', { class: 'tinturas' }, TINTURAS.map((cor, i) => h('button', {
        class: 'tintura', type: 'button', 'aria-label': `Cor ${NOMES_TINTURAS[i]}`, 'aria-pressed': String(p.tintura === i),
        style: { background: cor }, onclick: () => mudar('tintura', i),
      })))] : []),
      h('div', { class: 'grade' }, nomes.map((nome, i) => [nome, i]).sort((a, b) => tenho(aba, b[1]) - tenho(aba, a[1])).map(([nome, i]) => amostra(aba, i, nome))),
    );
  };
  desenhar();

  let certeza = false;
  const el = h('form', { class: 'tela personagem', onsubmit: (e) => { e.preventDefault(); aoSalvar(p); } },
    h('div', { class: 'cabecalho' }, retrato,
      h('div', { class: 'dados' },
        h('label', { class: 'campo' }, 'Nome', h('input', {
          id: 'nome', maxlength: String(MAX_NOME), autocomplete: 'nickname', value: p.nome, enterkeyhint: 'done',
          oninput: (e) => { p.nome = e.target.value; },
          onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } },
        })),
        h('button', { class: 'botao claro', type: 'button', onclick: () => { Object.assign(p, caraSorteada(itens)); desenhar(); } }, 'Sortear cara'))),
    h('label', { class: 'campo' }, 'O que tu fala quando ganha', h('input', {
      id: 'frase', maxlength: String(MAX_FRASE), autocomplete: 'off', value: p.frase, placeholder: 'Opcional', enterkeyhint: 'done',
      oninput: (e) => { p.frase = e.target.value; },
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } },
    })),
    h('div', {}, abas, pecas),
    aoApagar ? h('button', {
      class: 'discreto', type: 'button',
      onclick: (e) => {
        if (certeza) return aoApagar();
        certeza = true;
        e.currentTarget.textContent = `Apagar ${inicial.nome} de vez?`;
      },
    }, 'Apagar personagem') : null,
    h('div', { class: 'rodape dois' },
      h('button', { class: 'botao claro', type: 'button', onclick: aoCancelar }, 'Voltar'),
      h('button', { class: 'botao' }, editando ? 'Salvar' : 'Criar')));
  // A tela não depende do servidor: atualização da sala não pode apagar o que a pessoa tá montando.
  return { el, atualizar() {} };
}
