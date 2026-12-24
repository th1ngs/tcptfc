import { h, quem, rosto, vibrar } from './dom.js';
import { estourar, noMeio, tremer } from './festa.js';
import { icone } from './icones.js';
import { futebol, minhoca, sumo } from './jogos/arena.js';
import { batata, batatinha, chao, coroa, pinta } from './jogos/caos.js';
import { cores, mosca, toupeira } from './jogos/dedo.js';
import { stop } from './jogos/palavra.js';
import { mimica, prefere, sintonia } from './jogos/papo.js';
import { campo, dado, faroeste, jokenpo, racha, sozinho } from './jogos/treta.js';
import { torre, voa } from './jogos/voo.js';
import { rabisco } from './rabisco.js';
import { som } from './som.js';

// Botões com a galera, usados em toda votação.
function votacao(estado, { votei, podeEu, aoVotar }) {
  const alvos = estado.jogadores.filter((j) => j.jogando && (podeEu || j.id !== estado.eu));
  return h('div', { class: 'votacao' }, alvos.map((j) => h('button', {
    class: 'voto', 'aria-pressed': String(votei === j.id), onclick: () => aoVotar(j.id),
  }, rosto(j), h('span', {}, j.id === estado.eu ? 'Eu' : j.nome))));
}

function quemFalta(estado, feitos, oQue = 'votos') {
  const falta = estado.jogadores.filter((j) => j.jogando && j.on && !feitos.includes(j.id));
  if (!falta.length) return '';
  return falta.length > 3 ? `Faltam ${falta.length} ${oQue}` : `Falta ${falta.map((j) => (j.id === estado.eu ? 'tu' : j.nome)).join(', ')}`;
}

/* ---------- Impostor ---------- */

const carta = { quando: null, aberta: false };
let avisado = null;

function impostor({ estado, agir }) {
  const jogo = estado.jogo;
  // A cada rodada a palavra se esconde de novo, pra ninguém esquecer aberta.
  const quando = [estado.rodada, jogo.fase, jogo.numero].join();
  if (carta.quando !== quando) Object.assign(carta, { quando, aberta: false });
  const segredo = (classe, face) => h('button', {
    class: classe, 'aria-pressed': String(carta.aberta),
    onclick: (e) => {
      carta.aberta = !carta.aberta;
      e.currentTarget.setAttribute('aria-pressed', String(carta.aberta));
      e.currentTarget.replaceChildren(...face());
    },
  }, face());

  if (jogo.fase === 'olha') {
    return ['impostor-olha', () => h('div', { class: 'tela' },
      segredo('carta', () => (carta.aberta
        ? [h('span', { class: 'rotulo' }, jogo.souImpostor ? `O tema é ${jogo.tema}` : jogo.tema),
          h('strong', {}, jogo.souImpostor ? 'Tu é o impostor' : jogo.palavra),
          h('span', { class: 'dica' }, jogo.souImpostor ? 'Finge que sabe a palavra' : 'Toca pra esconder')]
        : [h('strong', {}, 'Toca pra ver'), h('span', { class: 'dica' }, 'Cuida quem tá do lado')])),
      h('p', { class: 'detalhe' }, 'Uma rodada pra cada um: na tua vez, pergunta pra alguém em voz alta.'))];
  }
  if (jogo.fase === 'rodada') {
    const minha = jogo.vez === estado.eu;
    const j = quem(estado, jogo.vez);
    const depois = jogo.depois && quem(estado, jogo.depois);
    const votar = h('button', { class: `botao ${minha ? 'claro' : ''}`, disabled: jogo.queroVotar, onclick: () => agir('votar') },
      jogo.querem ? `Votar já (${jogo.querem} de ${jogo.precisa})` : 'Votar já');
    return [`impostor-${jogo.numero}`, () => ({
      el: h('div', { class: 'tela interrogatorio' },
        h('p', { class: 'rotulo' }, `Rodada ${jogo.numero} de ${jogo.total}`),
        h('div', { class: 'quem-pergunta' }, rosto(j, 'enorme'),
          h('h1', { class: 'grande' }, minha ? 'Tu pergunta!' : `${j.nome} pergunta`),
          h('p', { class: 'detalhe' }, minha ? 'Escolhe alguém da mesa e pergunta sobre a palavra. Só não entrega!'
            : j.bot ? 'Bot não fala, então já passa pro próximo.' : 'Se for contigo, responde em voz alta sem entregar a palavra.')),
        h('p', { class: 'espera' }, depois ? `Depois: ${depois.id === estado.eu ? 'tu' : depois.nome}` : 'Última rodada, depois vem a votação'),
        h('div', { class: 'rodape' },
          segredo('segredo', () => [carta.aberta ? (jogo.souImpostor ? `Tu é o impostor. Tema: ${jogo.tema}` : jogo.palavra) : 'Ver a palavra de novo']),
          minha ? h('div', { class: 'par' }, votar, h('button', { class: 'botao', onclick: () => agir('proximo') }, 'Próximo')) : votar)),
      pronta() { if (minha && avisado !== quando) { avisado = quando; vibrar(120); som.vai(); } },
    })];
  }
  if (jogo.fase === 'voto') {
    return ['impostor-voto', () => h('div', { class: 'tela' },
      h('h1', { class: 'grande' }, 'Quem é o impostor?'),
      votacao(estado, { votei: jogo.votei, aoVotar: (alvo) => agir('voto', { alvo }) }),
      h('p', { class: 'espera' }, quemFalta(estado, jogo.jaVotaram)))];
  }
  if (jogo.souImpostor) {
    return ['impostor-chute', () => h('div', { class: 'tela' },
      h('h1', { class: 'grande' }, 'Te pegaram. Qual era a palavra?'),
      h('div', { class: 'opcoes' }, jogo.opcoes.map((p) => h('button', { class: 'botao', onclick: () => agir('chute', { alvo: p }) }, p))))];
  }
  const j = quem(estado, jogo.chutador);
  return ['impostor-chute', () => h('div', { class: 'tela centro' },
    rosto(j, 'enorme'),
    h('h1', { class: 'grande' }, `Era ${j.nome}`),
    h('p', { class: 'detalhe' }, 'Agora tem uma chance de adivinhar a palavra. Ninguém ajuda.'))];
}

/* ---------- Quem é mais provável ---------- */

function provavel({ estado, agir }) {
  const jogo = estado.jogo;
  const cabeca = [
    h('p', { class: 'rotulo' }, `Pergunta ${jogo.numero} de ${jogo.total}`),
    h('h1', { class: 'grande' }, h('small', {}, 'Quem é mais provável de'), ` ${jogo.pergunta}?`),
  ];
  if (jogo.fase === 'voto') {
    return [`provavel-${jogo.numero}`, () => h('div', { class: 'tela' }, cabeca,
      votacao(estado, { votei: jogo.votei, podeEu: true, aoVotar: (alvo) => agir('voto', { alvo }) }),
      h('p', { class: 'espera' }, quemFalta(estado, jogo.jaVotaram)))];
  }
  const porAlvo = {};
  for (const [de, para] of Object.entries(jogo.votos)) (porAlvo[para] ??= []).push(de);
  const linhas = Object.entries(porAlvo).sort((a, b) => b[1].length - a[1].length);
  return [`provavel-${jogo.numero}-r`, () => h('div', { class: 'tela' }, cabeca,
    linhas.length ? h('ul', { class: 'apuracao' }, linhas.map(([id, votos]) => {
      const j = quem(estado, id);
      return h('li', { class: jogo.maisVotados.includes(id) ? 'lider' : '' },
        rosto(j),
        h('span', { class: 'quem' }, j.nome),
        h('span', { class: 'de', 'aria-label': `Votos de ${votos.map((v) => quem(estado, v).nome).join(', ')}` },
          votos.map((v) => rosto(quem(estado, v)))));
    })) : h('p', { class: 'detalhe' }, 'Ninguém votou nessa.'))];
}

/* ---------- Blefe ---------- */

// Põe `meio` no lugar do ___ da frase.
function comLacuna(frase, meio) {
  const [antes, depois] = frase.split('___');
  return h('h1', { class: 'fato' }, antes, meio, depois);
}

function blefe({ estado, agir }) {
  const jogo = estado.jogo;
  const rotulo = h('p', { class: 'rotulo' }, `Fato ${jogo.numero} de ${jogo.total}`);

  if (jogo.fase === 'escreve') {
    // Fica montada enquanto os outros respondem, senão o teclado fecha a cada resposta.
    return [`blefe-${jogo.numero}`, () => {
      const erro = h('p', { class: 'erro', role: 'alert' });
      const nota = h('p', { class: 'espera' });
      const campo = h('input', { id: 'mentira', maxlength: '40', autocomplete: 'off', autocapitalize: 'none', placeholder: 'Tua mentira', 'aria-label': 'Tua mentira', enterkeyhint: 'send' });
      const botao = h('button', { class: 'botao' });
      const atualizar = ({ jogo: j, ...resto }) => {
        erro.textContent = j.aviso ?? '';
        erro.hidden = !j.aviso;
        nota.textContent = j.minha ? `Tua mentira: "${j.minha}". ${quemFalta({ ...resto, jogo: j }, j.prontos, 'respostas')}` : 'Escreve algo que pareça verdade';
        botao.textContent = j.minha ? 'Trocar' : 'Mentir';
      };
      atualizar(estado);
      return {
        el: h('div', { class: 'tela' }, rotulo, comLacuna(jogo.frase, h('span', { class: 'lacuna', 'aria-label': 'lacuna' })),
          h('form', {
            class: 'linha-palavra',
            onsubmit: (e) => { e.preventDefault(); agir('mentira', { texto: campo.value }); if (campo.value.trim()) campo.blur(); },
          }, campo, botao), erro, nota),
        atualizar,
      };
    }];
  }
  if (jogo.fase === 'voto') {
    return [`blefe-${jogo.numero}-v`, () => h('div', { class: 'tela' }, rotulo,
      comLacuna(jogo.frase, h('span', { class: 'lacuna', 'aria-label': 'lacuna' })),
      h('div', { class: 'opcoes' }, jogo.opcoes.map((o, n) => h('button', {
        class: 'opcao', disabled: o.minha, 'aria-pressed': String(jogo.votei === n), onclick: () => agir('voto', { n }),
      }, o.texto, o.minha ? h('small', {}, 'a tua') : null))),
      h('p', { class: 'espera' }, jogo.votei == null ? 'Qual é a verdadeira?' : quemFalta(estado, jogo.prontos)))];
  }
  const verdadeira = jogo.opcoes.find((o) => o.verdade);
  const mentiras = jogo.opcoes.filter((o) => !o.verdade).sort((a, b) => b.votos.length - a.votos.length);
  const linha = (o) => h('li', { class: o.verdade ? 'lider' : '' },
    h('span', { class: 'quem' }, h('span', { class: 'texto' }, o.texto), h('small', {}, o.verdade
      ? (o.votos.length ? 'Acertaram' : 'Ninguém acertou')
      : `${o.minha && o.autores.length === 1 ? 'Tua mentira' : o.autores.length ? `Mentira de ${o.autores.map((id) => (id === estado.eu ? 'ti' : quem(estado, id).nome)).join(' e ')}` : 'Mentira do jogo'}${o.votos.length ? ', enganou' : ''}`)),
    h('span', { class: 'de', 'aria-label': o.votos.map((v) => quem(estado, v).nome).join(', ') }, o.votos.map((v) => rosto(quem(estado, v)))));
  return [`blefe-${jogo.numero}-r`, () => h('div', { class: 'tela' }, rotulo,
    comLacuna(jogo.frase, h('mark', {}, verdadeira.texto)),
    h('ul', { class: 'apuracao' }, linha(verdadeira), mentiras.map(linha)),
    h('p', { class: 'espera' }, jogo.ganhos[estado.eu] ? `Tu fez ${jogo.ganhos[estado.eu]} ${jogo.ganhos[estado.eu] > 1 ? 'pontos' : 'ponto'}` : 'Tu não pontuou nessa'))];
}

/* ---------- Bomba ---------- */

// Fica montada o jogo inteiro: se o campo sumisse a cada vez, o teclado do celular fecharia.
function bomba({ estado: inicial, agir }) {
  return ['bomba', () => {
    let estado = inicial;
    let vezAntes = null;
    let faseAntes = null;
    let ultimoEnvio = 0;
    let pendente;
    const roda = h('ul', { class: 'roda' });
    const silaba = h('p', { class: 'silaba' });
    const legenda = h('p', { class: 'legenda', 'aria-live': 'polite' });
    const erro = h('p', { class: 'erro', role: 'alert' });
    const pavio = h('div', { class: 'pavio' }, silaba);
    const minhaVez = () => estado.jogo.fase === 'jogando' && estado.jogo.vez === estado.eu;
    const campo = h('input', {
      id: 'palavra', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send',
      maxlength: '24', 'aria-label': 'Tua palavra',
      oninput: () => {
        if (!minhaVez()) return;
        erro.textContent = '';
        clearTimeout(pendente);
        const mandar = () => { ultimoEnvio = Date.now(); if (minhaVez()) agir('digitando', { texto: campo.value }); };
        pendente = setTimeout(mandar, Math.max(0, 120 - (Date.now() - ultimoEnvio)));
      },
    });
    const botao = h('button', { class: 'botao' }, 'Passar');
    const form = h('form', {
      class: 'linha-palavra',
      onsubmit: (e) => {
        e.preventDefault();
        if (!minhaVez()) return;
        clearTimeout(pendente);
        agir('palavra', { texto: campo.value });
        campo.focus();
      },
    }, campo, botao);

    const atualizar = (novo) => {
      estado = novo;
      const jogo = estado.jogo;
      const eu = minhaVez();
      const dono = quem(estado, jogo.vez);
      const viva = jogo.vidas[estado.eu] > 0;

      roda.replaceChildren(...jogo.ordem.map((id) => {
        const j = quem(estado, id);
        const vidas = jogo.vidas[id];
        return h('li', { class: `${id === jogo.vez ? 'vez' : ''} ${vidas ? '' : 'morto'}` },
          rosto(j), h('span', {}, j.nome),
          h('small', {}, vidas ? (jogo.vidasIniciais > 1 ? `${vidas} ${vidas > 1 ? 'vidas' : 'vida'}` : '') : 'fora'));
      }));
      const explodiu = jogo.fase === 'explodiu';
      pavio.classList.toggle('boom', explodiu);
      pavio.classList.toggle('minha', eu);
      silaba.textContent = explodiu ? 'BUM' : jogo.silaba.toUpperCase();
      if (explodiu) {
        const alvo = quem(estado, jogo.explodiu ?? jogo.vez);
        legenda.textContent = alvo.id === estado.eu ? 'Explodiu na tua mão' : `Explodiu na mão de ${alvo.nome}`;
      } else if (eu) legenda.textContent = 'Tua vez. Escreve uma palavra com essa sílaba';
      else legenda.textContent = jogo.digitando ? `${dono.nome}: ${jogo.digitando}` : `Tá com ${dono.nome}`;

      erro.textContent = eu ? jogo.aviso ?? '' : '';
      if (eu && vezAntes !== `${estado.eu}${jogo.silaba}`) { campo.value = ''; vibrar(60); som.pop(); }
      if (!eu) campo.value = '';
      vezAntes = eu ? `${estado.eu}${jogo.silaba}` : null;
      if (explodiu && faseAntes !== 'explodiu') {
        vibrar([120, 60, 300]);
        som.boom();
        tremer(roda.parentElement ?? roda, 14);
        if (pavio.isConnected) estourar(...noMeio(pavio), { n: 60, forca: 620, r: 9, cores: ['#ff5a1f', '#ffd02e', '#1a1446', '#ffffff'] });
      }
      faseAntes = jogo.fase;
      form.hidden = !viva;
      botao.disabled = !eu;
      campo.placeholder = eu ? `Palavra com ${jogo.silaba.toUpperCase()}` : 'Espera tua vez';
    };
    atualizar(inicial);
    return {
      el: h('div', { class: 'tela bomba' }, roda, pavio, legenda, h('div', { class: 'rodape' }, erro, form)),
      atualizar,
      pronta: () => { if (minhaVez()) campo.focus(); },
    };
  }];
}

/* ---------- Reflexo ---------- */

const ISCAS = ['Espera', 'Quase', 'Calma'];

function reflexo({ estado, agir }) {
  const jogo = estado.jogo;
  if (jogo.fase === 'tempos') {
    const ordem = Object.entries(jogo.tempos).sort((a, b) => (a[1] === 'queimou') - (b[1] === 'queimou') || a[1] - b[1]);
    const dormiram = estado.jogadores.filter((j) => j.jogando && !(j.id in jogo.tempos));
    const linha = (id, texto) => {
      const j = quem(estado, id);
      return h('li', {}, rosto(j), h('span', { class: 'quem' }, j.nome),
        h('span', { class: 'ms' }, texto), h('span', { class: 'ganho' }, jogo.ganhos[id] ? `+${jogo.ganhos[id]}` : ''));
    };
    return [`reflexo-${jogo.numero}-t`, () => h('div', { class: 'tela' },
      h('p', { class: 'rotulo' }, `Rodada ${jogo.numero} de ${jogo.total}`),
      h('h1', { class: 'grande' }, 'Quem foi mais rápido'),
      h('ol', { class: 'placar' }, ordem.map(([id, ms]) => linha(id, ms === 'queimou' ? 'queimou' : `${ms} ms`)),
        dormiram.map((j) => linha(j.id, 'dormiu')))), `reflexo`];
  }

  const ja = jogo.fase === 'ja';
  const tema = jogo.meu === 'queimou' ? 'reflexo-queimou' : ja ? 'reflexo-ja' : `reflexo-isca${jogo.isca}`;
  const texto = jogo.meu === 'queimou' ? 'Queimou' : jogo.meu ? `${jogo.meu} ms` : ja ? 'Toca' : ISCAS[jogo.isca];
  const nota = jogo.meu === 'queimou' ? 'Tocou antes do verde' : jogo.meu ? 'Esperando os outros' : ja ? '' : 'Só vale no verde';
  return [`reflexo-${jogo.numero}-${jogo.fase}-${jogo.isca}-${jogo.meu}`, () => {
    let largada = null;
    // Conta a partir do quadro em que o verde aparece de fato na tela.
    if (ja) requestAnimationFrame(() => { largada = performance.now(); });
    let tocou = false;
    const tocar = () => {
      if (tocou || jogo.meu) return;
      tocou = true;
      const ms = largada == null ? 0 : performance.now() - largada;
      vibrar(30);
      if (largada == null) som.errado(); else som.tapa();
      agir('toque', { ms, numero: jogo.numero });
    };
    return h('div', {
      class: 'tela centro alvo', role: 'button', tabindex: '0',
      onpointerdown: tocar, onkeydown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tocar(); } },
    }, h('p', { class: 'rotulo' }, `Rodada ${jogo.numero} de ${jogo.total}`),
    h('strong', { class: 'gigante' }, texto), h('p', { class: 'detalhe' }, nota));
  }, tema];
}

/* ---------- Guerra de dedo ---------- */

const TIMES = ['vermelho', 'azul'];

function guerra({ estado: inicial, agir }) {
  const { fase, numero, meuTime } = inicial.jogo;
  const outro = 1 - meuTime;
  const galera = (estado, t) => estado.jogadores.filter((j) => estado.jogo.times[j.id] === t);

  if (fase === 'placar') {
    const { venceu, toques, vitorias } = inicial.jogo;
    const lista = Object.entries(toques).sort((a, b) => b[1] - a[1]);
    return [`guerra-${numero}-p`, () => h('div', { class: 'tela' },
      h('p', { class: 'rotulo' }, `Vermelho ${vitorias[0]} x ${vitorias[1]} azul`),
      h('h1', { class: 'grande' }, venceu == null ? 'Empatou' : `Time ${TIMES[venceu]} levou essa`),
      h('ol', { class: 'placar' }, lista.map(([id, n]) => h('li', {}, rosto(quem(inicial, id)),
        h('span', { class: 'quem' }, quem(inicial, id).nome, h('small', {}, `Time ${TIMES[inicial.jogo.times[id]]}`)),
        h('span', { class: 'ms' }, `${n} toques`)))))];
  }

  // Preparação e puxada na mesma tela: o dedo já fica no lugar certo quando começa.
  return [`guerra-${numero}`, () => {
    let puxando = false;
    let pendente = 0;
    let meus = 0;
    let relogio = null;
    const conta = h('strong', { class: 'gigante' });
    const nota = h('p', { class: 'detalhe' });
    const deles = h('div', { class: `lado time-${outro}` });
    const nosso = h('div', { class: `lado time-${meuTime}` }, conta, nota);
    const mandar = () => {
      relogio = null;
      if (pendente) agir('toques', { n: pendente, numero });
      pendente = 0;
    };
    const tocar = () => {
      if (!puxando) return;
      pendente++;
      conta.textContent = String(++meus);
      vibrar(8);
      som.toque();
      relogio ??= setTimeout(mandar, 100);
    };
    const atualizar = (estado) => {
      const { jogo } = estado;
      const faixa = (t) => h('div', { class: 'faixa' }, h('b', {}, `Time ${TIMES[t]}`), h('div', {}, galera(estado, t).map((j) => rosto(j))));
      if (!deles.firstChild || puxando !== (jogo.fase === 'puxa')) {
        deles.replaceChildren(faixa(outro));
        nosso.replaceChildren(conta, nota, faixa(meuTime));
      }
      const comecou = !puxando && jogo.fase === 'puxa';
      puxando = jogo.fase === 'puxa';
      if (comecou) { meus = jogo.meus; vibrar(120); som.vai(); }
      conta.textContent = puxando ? String(meus) : 'Prepara';
      nota.textContent = puxando ? 'Toca, toca, toca' : `Tu é do time ${TIMES[meuTime]}`;
      const vantagem = jogo.corda * (meuTime === 0 ? 1 : -1);
      deles.style.flexGrow = String(1 - vantagem * .8);
      nosso.style.flexGrow = String(1 + vantagem * .8);
    };
    atualizar(inicial);
    return {
      el: h('div', {
        class: 'tela guerra', role: 'button', tabindex: '0', 'aria-label': 'Tocar',
        onpointerdown: tocar, oncontextmenu: (e) => e.preventDefault(),
        onkeydown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tocar(); } },
      }, deles, nosso),
      atualizar,
    };
  }];
}

function regras({ estado, agir, jogos }) {
  const jogo = estado.jogo;
  const ficha = jogos.find((j) => j.id === jogo.id);
  // Emendando jogos: só o nome, uma frase e já vai.
  if (estado.serie) {
    return ['vinheta', () => {
      const tempo = h('i');
      const tela = h('div', { class: 'tela vinheta', onpointerdown: () => { agir('pronto'); tela.classList.add('pronta'); } },
        icone(jogo.id, 'gigantesco'), h('h1', {}, ficha.nome), h('p', { class: 'como' }, ficha.como), h('div', { class: 'regua-tempo' }, tempo),
        h('p', { class: 'dica-toque' }, 'Todo mundo pronto? Toca que já começa.'));
      return {
        el: tela,
        atualizar() {},
        pronta() { som.pop(); tempo.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: Math.max(1, jogo.resta ?? 1), fill: 'forwards' }); },
      };
    }];
  }
  return ['regras', () => h('div', { class: 'tela' },
    h('div', { class: 'miolo' },
      icone(jogo.id, 'gigantesco'),
      h('p', { class: 'rotulo' }, 'Como joga'),
      h('h1', { class: 'grande' }, ficha.nome),
      h('p', { class: 'detalhe' }, jogo.regras)),
    h('div', { class: 'rodape' }, h('button', { class: 'botao', disabled: jogo.pronto, onclick: () => agir('pronto') },
      jogo.pronto ? 'Esperando a galera ler' : 'Entendi')))];
}

const TELAS = {
  impostor, blefe, rabisco, guerra, provavel, bomba, reflexo,
  prefere, sintonia, mimica, stop, sumo, futebol, minhoca, batata, coroa, chao, pinta, batatinha,
  voa, torre, toupeira, mosca, cores, faroeste, racha, sozinho, dado, campo, jokenpo,
};
// Estes têm toalha própria; os outros usam a cor do tipo.
const COM_TOALHA = new Set(['impostor', 'blefe', 'rabisco', 'guerra', 'provavel', 'bomba', 'reflexo']);
export const temaDe = (id, jogos) => (COM_TOALHA.has(id) ? id : `tipo-${jogos.find((j) => j.id === id)?.tipo}`);

export function telaJogo(ctx) {
  const [chave, montar, tema] = (ctx.estado.jogo.fase === 'regras' ? regras : TELAS[ctx.estado.jogo.id])(ctx);
  return [`${ctx.estado.rodada}-${chave}`, tema ?? temaDe(ctx.estado.jogo.id, ctx.jogos), montar];
}
