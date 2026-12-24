import { saldo, telaCaixas } from './caixas.js';
import { h, porDegrades, rosto, tampinha } from './dom.js';
import { chover, pular, subir, noMeio, varrer } from './festa.js';
import { icone } from './icones.js';
import { personagemNovo, telaPersonagem } from './personagem.js';
import { acordarSom, semSom, som, trocarSom } from './som.js';
import { telaJogo, temaDe } from './telas.js';

porDegrades();

const app = document.getElementById('app');
const caixaAviso = document.getElementById('aviso');

const guardar = {
  ler(k) { try { return localStorage.getItem(k); } catch { return null; } },
  por(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* aba anônima: vale só enquanto estiver aberta */ } },
};
const novoToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

let token = guardar.ler('tcptf-token');
if (!token) guardar.por('tcptf-token', token = novoToken());

let ws;
let conectado = false;
let trocouDeAba = false;
let espera = 500;
let jogos = [];
let tipos = [];
let selecoes = [];
let estado = { t: 'carregando' };
let codigoDoLink = location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let chaveAtual = null;
let telaViva = null;
// Coisas só deste celular: rascunhos e o que tá aberto na tela.
const local = { eu: lerPersonagem(), editor: null, caixas: false, trocando: false, codigo: codigoDoLink, fim: null, modo: 'direto', aba: 'todos', semTipo: new Set(), lista: null };

function lerPersonagem() {
  try { return JSON.parse(guardar.ler('tcptf-personagem')); } catch { return null; }
}
function serPersonagem(p) {
  local.eu = p;
  local.trocando = false;
  guardar.por('tcptf-personagem', p && JSON.stringify(p));
}

const enviar = (msg) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); };
const agir = (acao, extra = {}) => enviar({ t: 'acao', acao, rodada: estado.rodada, ...extra });

function conectar() {
  if (trocouDeAba) return;
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  const esta = ws;
  esta.onopen = () => { espera = 500; conectado = true; enviar({ t: 'oi', token }); };
  esta.onmessage = (e) => receber(JSON.parse(e.data));
  esta.onclose = () => {
    if (esta !== ws || trocouDeAba) return;
    conectado = false;
    desenharConexao();
    setTimeout(conectar, espera);
    espera = Math.min(espera * 1.7, 5000);
  };
}

function receber(msg) {
  if (msg.t === 'ola') { ({ jogos, tipos, selecoes } = msg); return; }
  if (msg.t === 'erro') return avisar(msg.texto);
  if (msg.t === 'outraAba') { trocouDeAba = true; estado = msg; return desenhar(); }
  if (msg.t === 'salvo') {
    serPersonagem(msg.personagem);
    local.editor = null;
    return desenhar();
  }
  // Risco do desenho e afins: vai direto pra tela aberta, sem redesenhar nada.
  if (['desenho', 'risco', 'eco', 'quadro'].includes(msg.t)) return telaViva?.evento?.(msg);
  if (msg.t === 'premio') {
    serPersonagem(msg.personagem);
    return telaViva?.premio?.(msg);
  }
  estado = msg;
  if (msg.t === 'inicio' && local.eu) {
    const salvo = msg.galera.find((p) => mesmoNome(p, local.eu));
    if (salvo) local.eu = salvo;
  }
  if (msg.t === 'sala') {
    local.fim = msg.jogo?.resta != null ? performance.now() + msg.jogo.resta : null;
    if (location.hash.slice(1) !== msg.codigo) history.replaceState(null, '', `#${msg.codigo}`);
    codigoDoLink = '';
    const minha = msg.jogadores.find((j) => j.id === msg.eu)?.cara;
    if (minha && msg.bolso) serPersonagem({ ...minha, ...msg.bolso });
    if (msg.fase === 'jogo') local.caixas = false;
  }
  desenhar();
}

let relogioAviso;
function avisar(texto) {
  caixaAviso.textContent = texto;
  caixaAviso.classList.add('aberto');
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => caixaAviso.classList.remove('aberto'), 3200);
}

function desenharConexao() {
  document.body.classList.toggle('sem-rede', !conectado && estado.t !== 'carregando');
}

/* ---------- Telas fora do jogo ---------- */

const mesmoNome = (a, b) => a.nome.toLowerCase() === b.nome.toLowerCase();

function editar(personagem) {
  local.editor = { antes: personagem?.nome ?? null, inicial: personagem ?? personagemNovo(guardar.ler('tcptf-nome') ?? ''), vez: Date.now() };
  desenhar();
}

function abrirEditor() {
  const { antes, inicial } = local.editor;
  const fechar = () => { local.editor = null; desenhar(); };
  return telaPersonagem({
    inicial, editando: Boolean(antes), avisar,
    aoCancelar: fechar,
    aoSalvar: (p) => (p.nome.trim() ? enviar({ t: 'salvar', personagem: p, antes }) : avisar('Escreve o nome do personagem.')),
    aoApagar: antes && estado.t === 'inicio' ? () => {
      enviar({ t: 'apagar', nome: antes });
      serPersonagem(null);
      fechar();
    } : null,
  });
}

const meuPersonagem = () => ({ moedas: 0, itens: [], ...local.eu });
const abrirCaixas = () => { local.caixas = true; desenhar(); };
const montarCaixas = () => telaCaixas({
  eu: meuPersonagem,
  aoAbrir: (caixa) => enviar({ t: 'caixa', caixa, nome: local.eu.nome }),
  aoVoltar: () => { local.caixas = false; desenhar(); },
  aoUsar: ({ parte, n }) => {
    enviar({ t: 'salvar', antes: local.eu.nome, personagem: { ...local.eu, [parte]: n, ...(parte === 'cabelo' && { extra: 0 }) } });
    local.caixas = false;
    avisar('Vestiu! Ficou lindo.');
  },
});
const botaoCaixas = () => h('button', { class: 'botao claro com-saldo', onclick: abrirCaixas }, 'Caixas', saldo(meuPersonagem().moedas));

const botaoSom = () => h('button', {
  class: `botao-som ${semSom() ? 'mudo' : ''}`, 'aria-label': semSom() ? 'Ligar som' : 'Desligar som',
  onclick: (e) => { trocarSom(); e.currentTarget.replaceWith(botaoSom()); },
}, h('i', { 'aria-hidden': 'true' }));

function entrar(codigo) {
  if (!local.eu) return avisar('Escolhe ou cria teu personagem primeiro.');
  enviar({ ...(codigo ? { t: 'entrar', codigo } : { t: 'criar' }), nome: local.eu.nome, personagem: local.eu });
}

function quemSouEu() {
  const { eu } = local;
  if (eu && !local.trocando) {
    return [h('div', { class: 'eu' }, rosto({ cara: eu }, 'grandona'),
      h('div', { class: 'quem' }, h('strong', {}, eu.nome), eu.frase ? h('small', {}, `"${eu.frase}"`) : null),
      h('div', { class: 'eu-botoes' },
        h('button', { class: 'botao claro', onclick: () => editar(eu) }, 'Mudar'),
        h('button', { class: 'botao claro', onclick: () => { local.trocando = true; telaViva.atualizar(); } }, 'Trocar'))),
    h('div', { class: 'mesa' }, botaoCaixas())];
  }
  return [h('h2', {}, 'Quem é tu?'), h('div', { class: 'galera' },
    estado.galera.map((p) => h('button', { onclick: () => { serPersonagem(p); telaViva.atualizar(); } }, rosto({ cara: p }), h('span', {}, p.nome))),
    h('button', { onclick: () => editar(null) }, h('span', { class: 'mais', 'aria-hidden': 'true' }, '+'), h('span', {}, 'Criar')))];
}

// A tela inicial fica montada enquanto a lista muda, senão o teclado do celular fecha.
function telaInicio() {
  const lista = h('div', { class: 'salas' });
  const eu = h('section', {});
  const campoCodigo = h('input', {
    id: 'codigo', maxlength: '4', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false',
    placeholder: 'ABCD', value: local.codigo, enterkeyhint: 'go',
    oninput: (e) => { e.target.value = local.codigo = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); },
  });
  const el = h('div', { class: 'tela inicio' }, botaoSom(),
    h('h1', { class: 'marca', 'aria-label': 'TCPTF' }, [...'TCPTF'].map((l, i) => tampinha(l, [0, 1, 7, 2, 3][i]))),
    eu,
    h('section', {}, h('h2', {}, 'Salas abertas'), lista),
    h('form', {
      class: 'linha-codigo',
      onsubmit: (e) => {
        e.preventDefault();
        if (local.codigo.length === 4) entrar(local.codigo);
        else avisar('O código tem 4 letras.');
      },
    }, h('label', { class: 'campo' }, 'Código da sala', campoCodigo), h('button', { class: 'botao claro' }, 'Entrar')),
    h('div', { class: 'rodape' }, h('button', { class: 'botao', onclick: () => entrar() }, 'Criar sala')),
  );
  const atualizar = () => {
    eu.replaceChildren(...quemSouEu());
    const salas = [...estado.salas].sort((a, b) => (b.codigo === codigoDoLink) - (a.codigo === codigoDoLink));
    lista.replaceChildren(...(salas.length ? salas.map((s) => {
      const cheia = s.gente >= s.max;
      return h('button', { class: 'sala', disabled: cheia, onclick: () => entrar(s.codigo) },
        h('span', { class: 'sala-nome' }, `Sala de ${s.dono}`),
        h('span', { class: 'sala-info' }, `${s.codigo} · ${cheia ? 'cheia' : `${s.gente} de ${s.max}`}${s.jogando ? ` · jogando ${s.jogando}` : ''}`),
        h('span', { class: 'sala-gente' }, s.caras.map((c) => rosto(c))));
    }) : [h('p', { class: 'vazio' }, 'Nenhuma sala aberta. Cria a primeira e manda o link pra galera.')]));
  };
  atualizar();
  return { el, atualizar };
}

async function mandarLink() {
  const url = `${location.origin}/#${estado.codigo}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'TCPTF', text: 'Entra na sala:', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); avisar('Link copiado.'); } catch { avisar(`Passa esse link: ${url}`); }
}

// Primeiro toque pergunta, segundo confirma.
function botaoComCerteza(texto, pergunta, fazer) {
  let certeza = false;
  return h('button', {
    class: 'discreto',
    onclick: (e) => {
      if (certeza) return fazer();
      certeza = true;
      e.currentTarget.textContent = pergunta;
    },
  }, texto);
}

const sair = () => { history.replaceState(null, '', location.pathname); local.codigo = ''; enviar({ t: 'sair' }); };
const souDono = () => estado.dono === estado.eu;

function placar(pontos = null) {
  const ganhos = estado.resultado?.ganhos;
  const total = (j) => (pontos ? pontos[j.id] ?? 0 : j.pts);
  const lista = [...estado.jogadores].sort((a, b) => total(b) - total(a));
  return h('ol', { class: `placar ${lista.length > 4 ? 'cheio' : ''}` }, lista.map((j) => h('li', { class: j.on ? '' : 'fora' },
    rosto(j),
    h('span', { class: 'quem' }, j.nome,
      h('small', {}, [j.id === estado.eu && 'tu', j.id === estado.dono && 'chefe', j.bot && 'bot', !j.on && 'caiu a conexão'].filter(Boolean).join(' · '))),
    ganhos?.[j.id] ? h('span', { class: 'ganho' }, `+${ganhos[j.id]}`) : null,
    h('span', { class: 'pts' }, String(total(j))))));
}

function botoesMesa(gente) {
  const mudar = [h('button', { class: 'botao claro', onclick: () => editar(local.eu) }, 'Mudar cara'), local.eu ? botaoCaixas() : null];
  if (!souDono()) return [h('div', { class: 'mesa' }, mudar)];
  const temBot = estado.jogadores.some((j) => j.bot);
  return [
    gente === 1 ? h('p', { class: 'sozinho' }, 'Tu tá sozinho. Manda o link pra galera ou chama uns bots pra testar.') : null,
    h('div', { class: 'mesa' }, mudar,
      h('button', { class: 'botao claro bots', onclick: () => enviar({ t: 'bots', tirar: temBot }) }, temBot ? 'Tirar os bots' : 'Chamar 3 bots')),
  ];
}

function motivo(j, gente) {
  const falta = j.min - gente;
  return falta > 0 ? (falta > 1 ? `Faltam ${falta} pessoas` : 'Falta 1 pessoa') : null;
}

function cartaoJogo(j, gente) {
  const falta = motivo(j, gente);
  const vez = local.lista?.indexOf(j.id) ?? -1;
  return h('button', {
    class: `jogo tipo-${j.tipo} ${!souDono() || falta ? 'travado' : ''}`, 'aria-pressed': local.lista ? String(vez >= 0) : null,
    onclick: () => {
      // Travado também responde ao toque: o servidor devolve o motivo e ele aparece na tela.
      if (!local.lista) return enviar({ t: 'comecar', jogo: j.id });
      if (vez >= 0) local.lista.splice(vez, 1);
      else if (local.lista.length >= 15) return avisar('Quinze jogos já tá bom, né?');
      else local.lista.push(j.id);
      telaViva.atualizar();
    },
  }, vez >= 0 ? h('b', { class: 'vez-lista' }, String(vez + 1)) : null, icone(j.id), h('strong', {}, j.nome), h('span', {}, j.resumo), falta ? h('em', {}, falta) : null);
}

const MODOS = [['direto', 'Sem parar'], ['um', 'Só um jogo'], ['selecoes', 'Seleções']];
const CARA_DO_TIPO = { arena: 'batata', treta: 'faroeste', dedo: 'guerra', papo: 'impostor', palavra: 'bomba' };
const comecarDireto = () => enviar({ t: 'direto', tipos: tipos.map((t) => t.id).filter((id) => !local.semTipo.has(id)) });

// O padrão: um jogo atrás do outro até alguém mandar parar. Dá pra tirar os tipos que ninguém quer.
function modoDireto() {
  const trocar = (id) => {
    if (local.semTipo.has(id)) local.semTipo.delete(id);
    else if (local.semTipo.size === tipos.length - 1) return avisar('Deixa pelo menos um tipo.');
    else local.semTipo.add(id);
    telaViva.atualizar();
  };
  return [
    h('p', { class: 'explica' }, souDono() ? 'Acabou um, já começa outro. Vai até tu mandar parar, e aí sai o campeão.' : 'Um jogo atrás do outro, sem parar.'),
    souDono() ? h('div', { class: 'tipos-direto' }, tipos.map((t) => h('button', { class: `tipo-direto tipo-${t.id}`, 'aria-pressed': String(!local.semTipo.has(t.id)), onclick: () => trocar(t.id) },
      icone(CARA_DO_TIPO[t.id]), h('strong', {}, t.nome), h('small', {}, local.semTipo.has(t.id) ? 'fora' : `${jogos.filter((j) => j.tipo === t.id).length} jogos`)))) : null,
    souDono() ? h('div', { class: 'rodape' }, h('button', { class: 'botao bora', onclick: comecarDireto }, icone('direto'), 'Bora jogar')) : null,
  ];
}

function escolhaDeJogo(gente) {
  const mudarModo = (id) => { local.modo = id; local.lista = null; telaViva.atualizar(); };
  const modos = h('div', { class: 'modos' }, MODOS.map(([id, nome]) => h('button', { 'aria-pressed': String(local.modo === id), onclick: () => mudarModo(id) }, nome)));
  return [modos, ...(local.modo === 'direto' ? modoDireto() : listaDeJogos(gente))];
}

function listaDeJogos(gente) {
  const mudarAba = (id) => { local.aba = id; telaViva.atualizar(); };
  const abas = [{ id: 'todos', nome: 'Todos' }, ...tipos];
  const chips = h('div', { class: 'chips' }, abas.map((a) => h('button', { class: `chip tipo-${a.id}`, 'aria-pressed': String(local.aba === a.id), onclick: () => mudarAba(a.id) }, a.nome)));
  if (local.modo === 'selecoes' && !local.lista) {
    return [h('div', { class: 'selecoes' },
      selecoes.map((s) => h('button', { class: `selecao ${souDono() ? '' : 'travado'}`, onclick: () => enviar({ t: 'serie', id: s.id }) },
        icone(s.id), h('span', { class: 'quem' }, h('strong', {}, s.nome), h('small', {}, s.resumo)), h('b', {}, `${s.quantos} jogos`))),
      h('button', { class: `selecao ${souDono() ? '' : 'travado'}`, onclick: () => { if (!souDono()) return avisar('Só quem manda na sala escolhe o jogo.'); local.lista = []; mudarAba('todos'); document.querySelector('.escolha-jogo')?.scrollIntoView({ behavior: 'smooth' }); } },
        icone('monta'), h('span', { class: 'quem' }, h('strong', {}, 'Monta a tua'), h('small', {}, 'Escolhe os jogos e a ordem.')))),
    ];
  }
  const cabe = jogos.filter((j) => local.aba === 'todos' || j.tipo === local.aba);
  return [chips, h('div', { class: 'jogos' }, cabe.map((j) => cartaoJogo(j, gente))),
    local.lista ? h('div', { class: 'rodape dois montando' },
      h('button', { class: 'botao claro', onclick: () => { local.lista = null; telaViva.atualizar(); } }, 'Desistir'),
      h('button', { class: 'botao', disabled: !local.lista.length, onclick: () => { const lista = local.lista; local.lista = null; enviar({ t: 'serie', jogos: lista }); } },
        local.lista.length ? `Começar ${local.lista.length} ${local.lista.length > 1 ? 'jogos' : 'jogo'}` : 'Toca nos jogos')) : null];
}

// Fica montada, pra lista de jogos não pular quando alguém entra.
function telaLobby() {
  const mesa = h('section', {});
  const escolha = h('section', { class: 'escolha-jogo' });
  const atualizar = () => {
    const gente = estado.jogadores.filter((j) => j.on).length;
    const dono = estado.jogadores.find((j) => j.id === estado.dono);
    const rolagem = escolha.querySelector('.chips')?.scrollLeft ?? 0;
    mesa.replaceChildren(h('h2', {}, `Na mesa: ${estado.jogadores.length} de ${estado.max}`), placar(), ...botoesMesa(gente).filter(Boolean));
    escolha.replaceChildren(...[h('h2', {}, souDono() ? 'Bora jogar o quê?' : `${dono?.nome ?? 'Alguém'} escolhe o jogo`), ...escolhaDeJogo(gente)].filter(Boolean));
    const chips = escolha.querySelector('.chips');
    if (chips) chips.scrollLeft = rolagem;
  };
  atualizar();
  return {
    atualizar,
    el: h('div', { class: 'tela lobby' },
      h('header', { class: 'topo' },
        h('div', {}, h('p', { class: 'rotulo' }, 'Código da sala'), h('p', { class: 'codigo' }, estado.codigo)),
        h('div', { class: 'topo-botoes' }, botaoSom(), h('button', { class: 'botao claro', onclick: mandarLink }, 'Mandar link'))),
      mesa, escolha, botaoComCerteza('Sair da sala', 'Sair mesmo? Perde os pontos', sair)),
  };
}

// Segundo, primeiro e terceiro degrau. Empate divide o mesmo degrau.
function podio(pontos) {
  const notas = [...new Set(Object.values(pontos).filter((n) => n > 0))].sort((a, b) => b - a).slice(0, 3);
  if (!notas.length) return null;
  const degraus = notas.map((nota, i) => h('div', { class: `degrau d${i + 1}` },
    h('div', { class: 'no-degrau' }, estado.jogadores.filter((j) => pontos[j.id] === nota).map((j) => h('span', {}, rosto(j), h('small', {}, j.nome)))),
    h('b', {}, String(i + 1))));
  return h('div', { class: 'podio' }, degraus[1] ?? h('div', { class: 'degrau' }), degraus[0], degraus[2] ?? h('div', { class: 'degrau' }));
}

function telaFim() {
  const { titulo, detalhe, jogo, ganhos, serie, moedas } = estado.resultado;
  const nome = (id) => estado.jogadores.find((j) => j.id === id)?.nome;
  const melhor = Math.max(1, ...Object.values(ganhos));
  const final = Boolean(serie?.campeoes);
  const campeoes = estado.jogadores.filter((j) => (final ? serie.campeoes.includes(j.id) : ganhos[j.id] === melhor));
  const falantes = campeoes.filter((j) => j.cara?.frase);
  const minhas = moedas?.[estado.eu];
  const cache = h('p', { class: 'ganhou-moeda' }, minhas && local.eu ? [h('i', { class: 'moeda' }), `+${minhas} moedas`] : null);
  const comeco = performance.now();
  const botoes = h('div', { class: 'rodape' });
  const lista = h('div', {});
  let relogio = null;
  const atualizar = () => {
    const quemManda = nome(estado.dono);
    if (serie) lista.replaceChildren(placar(serie.pontos));
    else {
      // Jogo avulso: o pódio já conta a história, aqui fica só quem não subiu.
      const fora = estado.jogadores.filter((j) => j.id in ganhos && !ganhos[j.id]);
      lista.replaceChildren(...(fora.length ? [h('div', { class: 'nao-subiu' }, h('b', {}, 'Ficou no chão'), h('div', {}, fora.map((j) => h('span', {}, rosto(j), h('small', {}, j.nome)))))] : []));
    }
    const { rodada } = estado;
    const botao = (texto, fazer, classe = '') => h('button', { class: `botao ${classe}`, onclick: fazer }, texto);
    if (serie?.proximo) {
      botoes.replaceChildren(h('div', { class: 'proximo-jogo' }, icone(serie.proximo), h('span', { class: 'quem' }, h('small', {}, 'Agora vem'), jogos.find((j) => j.id === serie.proximo)?.nome), h('b', { class: 'falta-pouco' })),
        ...(souDono() ? [h('div', { class: 'dupla' }, botao('Parar', () => enviar({ t: 'lobby' }), 'claro'), botao('Já!', () => enviar({ t: 'proximo', rodada })))] : []));
    } else if (!souDono()) {
      botoes.replaceChildren(h('p', { class: 'espera' }, `Esperando ${quemManda} decidir`));
    } else if (final) {
      botoes.replaceChildren(h('div', { class: 'dupla' }, botao('Voltar pra mesa', () => enviar({ t: 'lobby' }), 'claro'), botao('Mais jogos', comecarDireto)));
    } else {
      botoes.replaceChildren(h('p', { class: 'continuar' }, 'Quer continuar?'),
        h('div', { class: 'dupla' }, botao('Outro jogo', () => { local.modo = 'um'; enviar({ t: 'lobby' }); }, 'claro'), botao('Mais uma', () => enviar({ t: 'comecar', jogo }))),
        h('button', { class: 'discreto', onclick: comecarDireto }, 'Emendar um jogo no outro'));
    }
    contar();
  };
  const contar = () => { const el = botoes.querySelector('.falta-pouco'); if (el) el.textContent = String(Math.max(0, Math.ceil((serie.resta - (performance.now() - comeco)) / 1000))); };
  atualizar();
  relogio = setInterval(contar, 250);
  return {
    el: h('div', { class: `tela fim ${final ? 'final' : serie ? 'emendando' : ''}` },
      serie ? h('p', { class: 'rotulo' }, final ? `Placar final, ${serie.numero} ${serie.numero > 1 ? 'jogos' : 'jogo'}` : serie.total ? `${serie.nome}, jogo ${serie.numero} de ${serie.total}` : `Jogo ${serie.numero}`) : null,
      h('h1', { class: 'grande' }, final ? `${campeoes.map((j) => j.nome).join(' e ') || 'Ninguém'} ${campeoes.length > 1 ? 'são os campeões' : 'é campeão'}` : titulo),
      detalhe && !final ? h('p', { class: 'detalhe' }, detalhe) : null,
      // No meio da sequência o tempo é curto: vai direto pro placar geral.
      serie && !final ? null : podio(final ? serie.pontos : ganhos),
      // Só fala quem ganhou sozinho: com mais gente vira gritaria e não cabe.
      falantes.length === 1 && campeoes.length === 1 ? h('p', { class: 'fala' }, h('span', {}, falantes[0].cara.frase)) : null,
      cache, lista, botoes),
    atualizar,
    pronta() {
      const euGanhei = campeoes.some((j) => j.id === estado.eu) && ganhos[estado.eu];
      if (euGanhei || final) { som.vitoria(); chover(final ? 160 : 90); } else som.fim();
      if (minhas && local.eu) setTimeout(() => { if (cache.isConnected) { pular(cache); som.moeda(); subir(`+${minhas}`, ...noMeio(cache)); } }, 1_100);
    },
    sair: () => clearInterval(relogio),
  };
}

function telaDeFora() {
  const nome = jogos.find((j) => j.id === estado.jogo.id)?.nome;
  return h('div', { class: 'tela centro' },
    h('h1', { class: 'grande' }, 'Tu entra na próxima'),
    h('p', { class: 'detalhe' }, `A galera tá no meio de uma partida de ${nome}.`),
    placar());
}

function telaMensagem(titulo, texto, ...resto) {
  return h('div', { class: 'tela centro' }, h('h1', { class: 'grande' }, titulo), h('p', { class: 'detalhe' }, texto), resto);
}

/* ---------- Desenho ---------- */

function qualTela() {
  if (estado.t === 'carregando') return ['carregando', 'mesa', () => telaMensagem('TCPTF', 'Conectando...')];
  if (estado.t === 'outraAba') {
    return ['outraAba', 'mesa', () => telaMensagem('Abriu em outra aba', 'O jogo continua na aba mais nova.',
      h('button', { class: 'botao', onclick: () => location.reload() }, 'Usar esta aqui'))];
  }
  if (local.editor && (estado.t === 'inicio' || estado.fase === 'lobby')) return [`editor${local.editor.vez}`, 'mesa', abrirEditor];
  if (local.caixas && local.eu && estado.fase !== 'jogo') return ['caixas', 'mesa', montarCaixas];
  if (estado.t === 'inicio') return ['inicio', 'mesa', telaInicio];
  if (estado.fase === 'lobby') return ['lobby', 'mesa', telaLobby];
  if (estado.fase === 'fim') return [`fim${estado.rodada}${estado.resultado.serie?.campeoes ? 'c' : ''}`, temaDe(estado.resultado.jogo, jogos), telaFim];
  if (!estado.jogo?.dentro) return ['deFora', temaDe(estado.jogo?.id, jogos), telaDeFora];
  return telaJogo({ estado, agir, jogos });
}

function desenhar() {
  desenharConexao();
  const [chave, tema, montar] = qualTela();
  document.body.dataset.tema = tema;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--chao').trim();
  if (chave === chaveAtual && telaViva?.atualizar) {
    telaViva.atualizar(estado);
  } else {
    telaViva?.sair?.();
    const nova = montar();
    telaViva = nova.el ? nova : { el: nova };
    telaViva.el.classList.toggle('chegando', chave !== chaveAtual);
    const extra = estado.fase === 'jogo' && estado.t === 'sala' ? barraJogo() : null;
    app.replaceChildren(...[extra, telaViva.el].filter(Boolean));
    if (chave !== chaveAtual) {
      if (/^fim/.test(chaveAtual ?? '')) varrer();
      scrollTo(0, 0);
      if (extra && chaveAtual) som.pop();
    }
    chaveAtual = chave;
    telaViva.pronta?.();
  }
  contarTempo();
}

function barraJogo() {
  return h('div', { class: 'barra' },
    h('span', {}, jogos.find((j) => j.id === estado.jogo?.id)?.nome ?? '', estado.serie ? h('small', {}, `Jogo ${estado.serie.numero}${estado.serie.total ? ` de ${estado.serie.total}` : ''}`) : null),
    h('span', { class: 'tempo', role: 'timer' }),
    souDono() ? h('span', { class: 'mandos' }, estado.serie ? botaoComCerteza('Pular', 'Pular?', () => enviar({ t: 'proximo', rodada: estado.rodada })) : null, botaoComCerteza('Parar', 'Parar?', () => enviar({ t: 'lobby' }))) : botaoComCerteza('Sair', 'Sair mesmo?', sair));
}

function contarTempo() {
  const el = document.querySelector('.tempo');
  if (!el) return;
  const s = local.fim == null ? null : Math.max(0, Math.ceil((local.fim - performance.now()) / 1000));
  const texto = s == null ? '' : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
  if (el.textContent !== texto) {
    el.textContent = texto;
    if (s != null && s <= 5 && s > 0 && estado.jogo?.fase !== 'prepara' && estado.jogo?.fase !== 'mostra') som.tique();
  }
  el.classList.toggle('acabando', s != null && s <= 5);
}
setInterval(contarTempo, 200);

// Celular que bloqueou a tela costuma voltar com a conexão morta: tenta na hora.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !conectado && ws?.readyState === WebSocket.CLOSED) { espera = 500; conectar(); }
});

// O teclado do iPhone cobre a página em vez de encolher: aqui a tela segue o espaço que sobrou.
function medirTela() {
  const alto = window.visualViewport?.height ?? innerHeight;
  document.body.style.setProperty('--alto', `${Math.round(alto)}px`);
  document.body.classList.toggle('teclado', alto < 540);
  if (alto < 540 && document.activeElement?.matches('#palavra, #palpite, [id^=stop]')) scrollTo(0, 0);
}
window.visualViewport?.addEventListener('resize', medirTela);
medirTela();

document.addEventListener('pointerdown', acordarSom);
document.addEventListener('keydown', acordarSom);
document.addEventListener('click', (e) => { if (e.target.closest('.botao, .jogo, .aba, .voto, .opcao, .sala, .chip, .selecao, .peca, .carta')) som.toque(); });

// Não deixa a tela apagar no meio do jogo (onde o navegador permite).
let trava;
document.addEventListener('pointerdown', async () => {
  if (trava && !trava.released) return;
  try { trava = await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ }
});

desenhar();
conectar();
