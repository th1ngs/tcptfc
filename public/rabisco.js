import { h, quem, rosto, vibrar } from './dom.js';

// Mesma ordem no servidor (TINTAS). A última é a borracha.
const TINTAS = [['Preto', '#1a1446'], ['Vermelho', '#e0142f'], ['Azul', '#1f5fe8'], ['Verde', '#149a4e'],
  ['Amarelo', '#ffc400'], ['Marrom', '#8a5228'], ['Rosa', '#ff6fb1'], ['Borracha', '#ffffff']];
const LADO = 1000;

// Quadro de 1000 por 1000, na resolução que o celular tiver.
function criarQuadro() {
  const tela = h('canvas', { class: 'quadro', role: 'img', 'aria-label': 'Desenho' });
  const pincel = tela.getContext('2d');
  let tracos = [];

  // Desenha do ponto `de` em diante, emendando no que já tava na tela.
  const passar = ({ cor, grosso, pontos }, de = 0) => {
    const inicio = Math.max(0, de - 2);
    pincel.strokeStyle = TINTAS[cor][1];
    pincel.lineWidth = (grosso ? 46 : 14) * (cor === TINTAS.length - 1 ? 1.6 : 1);
    pincel.beginPath();
    pincel.moveTo(pontos[inicio], pontos[inicio + 1]);
    if (pontos.length === 2) pincel.lineTo(pontos[0] + .1, pontos[1]);
    for (let i = inicio + 2; i < pontos.length; i += 2) pincel.lineTo(pontos[i], pontos[i + 1]);
    pincel.stroke();
  };
  const tudo = () => {
    pincel.setTransform(1, 0, 0, 1, 0, 0);
    pincel.clearRect(0, 0, tela.width, tela.height);
    pincel.scale(tela.width / LADO, tela.height / LADO);
    pincel.lineCap = pincel.lineJoin = 'round';
    for (const t of tracos) passar(t);
  };
  new ResizeObserver(() => {
    const lado = Math.round(tela.clientWidth * Math.min(devicePixelRatio || 1, 2.5));
    if (!lado || lado === tela.width) return;
    tela.width = tela.height = lado;
    tudo();
  }).observe(tela);

  return {
    tela,
    trocar(novos) { tracos = novos; tudo(); },
    somar({ novo, cor, grosso, pontos }) {
      if (novo || !tracos.length) tracos.push({ cor, grosso, pontos: [] });
      const t = tracos.at(-1);
      const de = t.pontos.length;
      t.pontos.push(...pontos);
      passar(t, de);
    },
    vazio: () => !tracos.length,
    desfazer() { tracos.pop(); tudo(); },
    limpar() { tracos = []; tudo(); },
  };
}

function ferramentas(quadro, agir, numero) {
  let cor = 0;
  let grosso = false;
  let pendente = [];
  let novo = false;
  let relogio = null;
  let dedo = null;

  const mandar = () => {
    clearTimeout(relogio);
    relogio = null;
    if (!pendente.length) return;
    agir('risco', { numero, novo, cor, grosso, pontos: pendente });
    novo = false;
    pendente = [];
  };
  const ponto = (e) => {
    const r = quadro.tela.getBoundingClientRect();
    const onde = (v, inicio, tamanho) => Math.min(LADO, Math.max(0, Math.round(((v - inicio) / tamanho) * LADO)));
    const p = [onde(e.clientX, r.left, r.width), onde(e.clientY, r.top, r.height)];
    quadro.somar({ novo: novo && !pendente.length, cor, grosso, pontos: p });
    pendente.push(...p);
    if (pendente.length >= 200) mandar();
    else relogio ??= setTimeout(mandar, 50);
  };
  quadro.tela.addEventListener('pointerdown', (e) => {
    if (dedo != null) return;
    e.preventDefault();
    dedo = e.pointerId;
    try { quadro.tela.setPointerCapture(dedo); } catch { /* o dedo já saiu */ }
    novo = true;
    ponto(e);
  });
  quadro.tela.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) ponto(e); });
  const soltar = (e) => { if (e.pointerId === dedo) { dedo = null; mandar(); } };
  for (const evento of ['pointerup', 'pointercancel', 'lostpointercapture']) quadro.tela.addEventListener(evento, soltar);

  const cores = TINTAS.map(([nome, valor], i) => h('button', {
    class: `tinta ${i === TINTAS.length - 1 ? 'borracha' : ''}`, type: 'button', 'aria-label': nome, 'aria-pressed': String(!i),
    style: { background: valor }, onclick: () => { cor = i; cores.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i))); },
  }));
  const pincel = h('button', {
    class: 'botao claro', type: 'button',
    onclick: () => { grosso = !grosso; pincel.textContent = grosso ? 'Grosso' : 'Fino'; },
  }, 'Fino');
  return h('div', { class: 'ferramentas' }, h('div', { class: 'tintas' }, cores), h('div', { class: 'acoes' }, pincel,
    h('button', { class: 'botao claro', type: 'button', onclick: () => { mandar(); quadro.desfazer(); agir('desfazer', { numero }); } }, 'Desfazer'),
    h('button', { class: 'botao claro', type: 'button', onclick: () => { mandar(); quadro.limpar(); agir('limpar', { numero }); } }, 'Limpar')));
}

export function rabisco({ estado: inicial, agir }) {
  const { fase, numero, vez, opcoes } = inicial.jogo;
  const artista = quem(inicial, vez);
  const minha = vez === inicial.eu;
  const rotulo = (jogo) => `Desenho ${numero} de ${jogo.total}`;

  if (fase === 'escolhe') {
    return [`rabisco-${numero}-e`, () => (minha
      ? h('div', { class: 'tela' }, h('p', { class: 'rotulo' }, rotulo(inicial.jogo)), h('h1', { class: 'grande' }, 'Tua vez. O que tu vai desenhar?'),
        h('div', { class: 'opcoes' }, opcoes.map((p) => h('button', { class: 'botao', onclick: () => agir('escolher', { alvo: p }) }, p))))
      : h('div', { class: 'tela centro' }, rosto(artista, 'enorme'), h('h1', { class: 'grande' }, `${artista.nome} vai desenhar`),
        h('p', { class: 'detalhe' }, 'Tá escolhendo a palavra')))];
  }

  // Do primeiro risco até a resposta é a mesma tela, pra não perder o desenho nem fechar o teclado.
  return [`rabisco-${numero}`, () => {
    const quadro = criarQuadro();
    const titulo = h('h1', { class: 'palavra' });
    const conversa = h('ul', { class: 'conversa', 'aria-live': 'polite' });
    const aviso = h('p', { class: 'erro', role: 'alert' });
    const campo = h('input', { id: 'palpite', maxlength: '24', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: 'O que é isso?', 'aria-label': 'Teu palpite' });
    const chute = minha ? null : h('form', {
      class: 'linha-palavra',
      onsubmit: (e) => {
        e.preventDefault();
        if (campo.value.trim()) agir('palpite', { texto: campo.value });
        campo.value = '';
        campo.focus();
      },
    }, campo, h('button', { class: 'botao' }, 'Chutar'));
    const caixa = minha ? ferramentas(quadro, agir, numero) : null;
    let acertei = false;

    const atualizar = (estado) => {
      const { jogo } = estado;
      const acabou = jogo.fase === 'mostra';
      if (acabou) titulo.textContent = `Era ${jogo.palavra}`;
      else if (jogo.palavra) titulo.textContent = minha ? `Desenha: ${jogo.palavra}` : `Acertou: ${jogo.palavra}`;
      else {
        titulo.replaceChildren(...jogo.tamanho.map((n) => h('span', { class: 'tracinhos' }, '_'.repeat(n))));
        titulo.setAttribute('aria-label', `Palavra com ${jogo.tamanho.join(' mais ')} letras`);
      }
      if (jogo.palavra) titulo.removeAttribute('aria-label');
      const agora = jogo.acertaram.includes(estado.eu);
      if (agora && !acertei) vibrar(80);
      acertei = agora;
      aviso.textContent = jogo.aviso ?? '';
      aviso.hidden = !jogo.aviso || acabou || agora;
      if (chute) chute.hidden = acabou || agora;
      if (caixa) caixa.hidden = acabou;
      quadro.tela.classList.toggle('parado', acabou || !minha);
      conversa.replaceChildren(...(acabou
        ? Object.entries(jogo.ganhos).sort((a, b) => b[1] - a[1]).map(([id, n]) => h('li', { class: 'certo' }, rosto(quem(estado, id)), h('span', {}, `${quem(estado, id).nome} +${n}`)))
        : jogo.palpites.map((p) => h('li', { class: p.certo ? 'certo' : '' }, rosto(quem(estado, p.id)), h('span', {}, p.certo ? `${quem(estado, p.id).nome} acertou` : p.texto)))));
      if (acabou && !conversa.children.length) conversa.append(h('li', {}, 'Ninguém acertou'));
    };
    atualizar(inicial);
    return {
      el: h('div', { class: 'tela rabisco' },
        h('div', { class: 'enunciado' }, h('p', { class: 'rotulo' }, minha ? rotulo(inicial.jogo) : `${rotulo(inicial.jogo)}, de ${artista.nome}`), titulo),
        quadro.tela, conversa, h('div', { class: 'rodape' }, aviso, chute, caixa)),
      atualizar,
      // Quem chega ou volta no meio pede o desenho até aqui.
      pronta: () => agir('desenho'),
      evento: (msg) => {
        if (msg.numero !== numero) return;
        if (msg.t === 'desenho') {
          // Quem já começou a desenhar tá na frente do que o servidor mandou.
          if (!minha || quadro.vazio()) quadro.trocar(msg.tracos);
        }
        else quadro.somar(msg);
      },
    };
  }];
}
