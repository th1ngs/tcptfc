import { randomInt, randomUUID } from 'node:crypto';
import { JOGOS, SELECOES, TIPOS } from './games/index.js';
import { embaralha } from './games/util.js';
import { jogada, NOMES } from './robo.js';
import { Galera, limparNome, limparPersonagem } from './galera.js';
import { caraSorteada } from './public/caras.js';

export const MAX_JOGADORES = 8;
const MAX_SALAS = 200;
const BOTS_POR_VEZ = 3;
const LETRAS = 'BCDFGHJKLMNPQRSTVWXZ'; // só consoantes, pra não formar palavra sem querer
const TEMPOS = { trocarDono: 15_000, removerSumido: 90_000, velocidade: 1, explicar: true, entreJogos: 4_500 };
const MAX_SERIE = 15;
const VINHETA = { nova: 6_000, conhecida: 3_000, sozinho: 15_000 };
// Jogar já rende, ganhar rende mais. Emendando, cada jogo é curtinho e paga menos.
const moedasPor = (pontos, emendado) => (emendado ? 2 + pontos * 2 : 6 + pontos * 5);
const moedasDoCampeao = (partidas) => Math.min(40, partidas * 5);

// O que os outros veem de um personagem. Moeda e peça guardada só vão pro dono.
const visual = (cara) => {
  if (!cara) return null;
  const { moedas, itens, ...resto } = cara;
  return resto;
};

// Tela de "como joga". Emendando jogos ela é uma vinheta rápida, que passa sozinha.
function explicacao(ctx, def, ms, comecar) {
  const prontos = new Set();
  const conferir = () => {
    const aqui = ctx.presentes();
    if (aqui.length && aqui.every((id) => prontos.has(id))) comecar();
  };
  ctx.fase(ms, comecar);
  return {
    ver: (id) => ({ fase: 'regras', regras: def.regras, pronto: prontos.has(id) }),
    agir(id, { acao }) {
      if (acao !== 'pronto') return false;
      prontos.add(id);
      conferir();
    },
    mudouGente: conferir,
    saiu: conferir,
  };
}

class Sala {
  constructor(hub, codigo) {
    this.hub = hub;
    this.codigo = codigo;
    this.jogadores = []; // { id, token, nome, cor, cara, pts, conexao, relogios }
    this.dono = null;
    this.fase = 'lobby'; // lobby | jogo | fim
    this.jogo = null;
    this.resultado = null;
    this.rodada = 0;
    this.usados = new Map(); // o que já saiu nesta sala, pra não repetir
    this.explicados = new Set();
    this.vezes = new Map(); // quantas vezes cada um já foi o centro das atenções
    this.serie = null; // { nome, jogos, i, jogados, pontos, sempre, tipos }
    this.relogioSerie = null;
  }

  achar(id) { return this.jogadores.find((j) => j.id === id); }

  nomeLivre(nome, exceto) {
    let livre = nome;
    for (let n = 2; this.jogadores.some((j) => j !== exceto && j.nome.toLowerCase() === livre.toLowerCase()); n++) {
      livre = `${nome.slice(0, 12)} ${n}`;
    }
    return livre;
  }

  entrar(token, nome, conexao, cara = null) {
    const cores = new Set(this.jogadores.map((j) => j.cor));
    const cor = [...Array(MAX_JOGADORES).keys()].find((c) => !cores.has(c));
    const jogador = { id: randomUUID().slice(0, 8), token, nome: this.nomeLivre(nome), cor, cara, pts: 0, conexao, relogios: [] };
    this.jogadores.push(jogador);
    this.dono ??= jogador.id;
    return jogador;
  }

  chamarBots() {
    const nomes = NOMES.filter((n) => !this.jogadores.some((j) => j.nome === n));
    const vagas = Math.min(BOTS_POR_VEZ, MAX_JOGADORES - this.jogadores.length, nomes.length);
    for (const nome of nomes.slice(0, vagas)) {
      const bot = this.entrar(`bot-${randomUUID()}`, nome, null, caraSorteada());
      let ultimo = null;
      bot.bot = true;
      bot.conexao = {
        enviar: (estado) => {
          const plano = jogada(estado);
          if (!plano || plano.momento === ultimo) return;
          ultimo = plano.momento;
          const demora = plano.demora ?? 1_200 + randomInt(2_500);
          setTimeout(() => {
            if (!this.jogadores.includes(bot)) return;
            try { this.agir(bot, { ...plano.extra, acao: plano.acao, rodada: estado.rodada }); } catch (erro) { console.error(erro); }
          }, demora / this.hub.tempos.velocidade);
        },
      };
    }
    this.atualizar();
    this.hub.avisarInicio();
  }

  tirarBots(quantos = MAX_JOGADORES) {
    for (const bot of this.jogadores.filter((j) => j.bot).slice(0, quantos)) this.sair(bot);
  }

  agir(jogador, msg) {
    if (!this.jogo?.ids.includes(jogador.id)) return;
    // A jogada vem com a rodada: toque atrasado de um jogo que já acabou não vale.
    if (msg.rodada !== this.rodada) return;
    if (this.jogo.instancia.agir(jogador.id, msg) !== false) this.atualizar();
  }

  sumiu(jogador) {
    jogador.conexao = null;
    const { trocarDono, removerSumido } = this.hub.tempos;
    jogador.relogios = [
      setTimeout(() => { this.passarDono(jogador); this.atualizar(); }, trocarDono),
      setTimeout(() => this.sair(jogador), removerSumido),
    ];
    this.jogo?.instancia.mudouGente?.();
    this.atualizar();
  }

  voltou(jogador, conexao) {
    jogador.relogios.forEach(clearTimeout);
    jogador.relogios = [];
    jogador.conexao = conexao;
  }

  passarDono(jogador) {
    if (this.dono !== jogador.id) return;
    const novo = this.jogadores.find((j) => j !== jogador && j.conexao && !j.bot);
    if (novo) this.dono = novo.id;
  }

  sair(jogador) {
    jogador.relogios.forEach(clearTimeout);
    this.passarDono(jogador);
    this.jogadores = this.jogadores.filter((j) => j !== jogador);
    this.hub.porToken.delete(jogador.token);
    if (this.jogadores.every((j) => j.bot)) {
      this.jogadores = [];
      this.pararJogo();
      clearTimeout(this.relogioSerie);
      this.hub.salas.delete(this.codigo);
    } else {
      if (!this.achar(this.dono)) this.dono = this.jogadores.find((j) => !j.bot).id;
      const jogo = this.jogo;
      if (jogo?.ids.includes(jogador.id)) {
        jogo.ids = jogo.ids.filter((id) => id !== jogador.id);
        if (jogo.ids.length < jogo.def.min) this.terminar({ titulo: 'Faltou gente pra continuar', pontos: {} });
        else jogo.instancia.saiu(jogador.id);
      }
    }
    this.atualizar();
    this.hub.avisarInicio();
  }

  comecarSerie(nome, jogos, mais = {}) {
    const gente = this.jogadores.filter((j) => j.conexao).length;
    const cabem = jogos.filter((id) => JOGOS[id].min <= gente);
    if (!cabem.length) return 'Precisa de mais gente pra jogar isso.';
    this.serie = { nome, jogos: cabem, i: 0, jogados: 0, pontos: {}, ...mais };
    return this.comecar(cabem[0]);
  }

  // Todos os jogos que cabem, embaralhados sem dois do mesmo tipo seguidos (enquanto der).
  sortearFila(tipos, depoisDe) {
    const aqui = this.jogadores.filter((j) => j.conexao);
    const gente = aqui.filter((j) => !j.bot).length;
    const monte = embaralha(Object.values(JOGOS).filter((j) => j.min <= aqui.length && (j.minGente ?? 0) <= gente && (!tipos.length || tipos.includes(j.tipo))));
    const fila = [];
    let antes = JOGOS[depoisDe];
    while (monte.length) {
      const outro = monte.findIndex((j) => j.tipo !== antes?.tipo);
      const n = outro >= 0 ? outro : Math.max(0, monte.findIndex((j) => j !== antes));
      [antes] = monte.splice(n, 1);
      fila.push(antes.id);
    }
    return fila;
  }

  // Acabou a fila? O modo direto embaralha outra e segue.
  encherFila() {
    const { serie } = this;
    if (serie.sempre && serie.i + 1 >= serie.jogos.length) serie.jogos.push(...this.sortearFila(serie.tipos, serie.jogos.at(-1)));
  }

  proximoDaSerie() {
    clearTimeout(this.relogioSerie);
    const { serie } = this;
    if (!serie) return;
    this.encherFila();
    const gente = this.jogadores.filter((j) => j.conexao).length;
    do serie.i++; while (serie.i < serie.jogos.length && JOGOS[serie.jogos[serie.i]].min > gente);
    if (serie.i >= serie.jogos.length || !gente) return this.encerrar();
    this.comecar(serie.jogos[serie.i]);
  }

  comecar(idJogo) {
    const presentes = this.jogadores.filter((j) => j.conexao);
    const def = Object.hasOwn(JOGOS, idJogo) ? JOGOS[idJogo] : null;
    if (!def) return 'Esse jogo não existe.';
    if (presentes.length < def.min) return `${def.nome} precisa de pelo menos ${def.min} pessoas.`;

    this.pararJogo();
    this.rodada++;
    this.fase = 'jogo';
    this.resultado = null;
    const jogo = { def, ids: presentes.map((j) => j.id), relogios: new Set(), fim: null };
    this.jogo = jogo;
    const vale = () => this.jogo === jogo;
    const ctx = {
      ids: () => jogo.ids,
      presentes: () => jogo.ids.filter((id) => this.achar(id)?.conexao),
      nome: (id) => this.achar(id)?.nome ?? 'Quem saiu',
      bot: (id) => Boolean(this.achar(id)?.bot),
      curto: Boolean(this.serie), // emendando jogos, cada um é uma partida só
      // Quem vai ser o centro das atenções: sempre quem foi menos vezes.
      vezDeQuem: (ids) => {
        const menor = Math.min(...ids.map((id) => this.vezes.get(id) ?? 0));
        const id = embaralha(ids.filter((x) => (this.vezes.get(x) ?? 0) === menor))[0];
        this.vezes.set(id, menor + 1);
        return id;
      },
      velocidade: this.hub.tempos.velocidade,
      // Recado direto, fora do estado: pro que muda rápido demais, tipo os riscos do desenho.
      mandar: (ids, msg) => { for (const id of ids) this.achar(id)?.conexao?.enviar(msg); },
      // Relógio da fase: um por vez. `visivel` mostra a contagem nos celulares; se for número, mostra esse tempo.
      fase: (ms, fn, visivel = true) => {
        jogo.relogios.forEach(clearTimeout);
        jogo.relogios.clear();
        const real = ms / this.hub.tempos.velocidade;
        jogo.fim = visivel === false ? null : Date.now() + (visivel === true ? real : visivel / this.hub.tempos.velocidade);
        const relogio = setTimeout(() => {
          if (!vale()) return;
          let mudou;
          try { mudou = fn(); } catch (erro) { console.error(erro); this.terminar({ titulo: 'Deu ruim nesse jogo', pontos: {} }); }
          // A arena devolve false: ela mesma manda as posições.
          if (mudou !== false) this.atualizar();
        }, real);
        jogo.relogios.add(relogio);
      },
      sortear: (chave, lista) => this.sortearNovo(chave, lista),
      terminar: (resultado) => { if (vale()) this.terminar(resultado); },
    };
    const abrir = () => { jogo.instancia = def.criar(ctx); };
    const nova = !this.explicados.has(def.id);
    if (this.hub.tempos.explicar && (nova || this.serie)) {
      this.explicados.add(def.id);
      jogo.instancia = explicacao(ctx, def, !this.serie ? VINHETA.sozinho : nova ? VINHETA.nova : VINHETA.conhecida, abrir);
    } else abrir();
    this.atualizar();
    this.hub.avisarInicio();
    return null;
  }

  sortearNovo(chave, lista) {
    let usados = this.usados.get(chave);
    if (!usados || usados.size >= lista.length) this.usados.set(chave, usados = new Set());
    const livres = lista.map((_, i) => i).filter((i) => !usados.has(i));
    const i = livres[randomInt(livres.length)];
    usados.add(i);
    return lista[i];
  }

  pararJogo() {
    this.jogo?.relogios.forEach(clearTimeout);
    this.jogo = null;
  }

  terminar({ titulo, detalhe = '', pontos }) {
    const def = this.jogo.def;
    this.pararJogo();
    const moedas = {};
    for (const j of this.jogadores) {
      j.pts += pontos[j.id] ?? 0;
      if (!j.bot && j.id in pontos) moedas[j.id] = moedasPor(pontos[j.id], Boolean(this.serie));
    }
    this.fase = 'fim';
    this.resultado = { jogo: def.id, titulo, detalhe, ganhos: pontos, moedas };
    if (this.serie) this.contarSerie(pontos, moedas);
    this.pagar(moedas);
    this.hub.avisarInicio();
  }

  pagar(moedas) {
    for (const j of this.jogadores) {
      if (!moedas[j.id] || !j.cara) continue;
      j.cara = this.hub.galera.mudar(j.cara.nome, { moedas: (this.hub.galera.achar(j.cara.nome)?.moedas ?? 0) + moedas[j.id] }, false) ?? j.cara;
    }
    this.hub.galera.gravar();
  }

  contarSerie(pontos, moedas) {
    const { serie } = this;
    serie.jogados++;
    this.encherFila();
    for (const [id, n] of Object.entries(pontos)) serie.pontos[id] = (serie.pontos[id] ?? 0) + n;
    const acabou = serie.i === serie.jogos.length - 1;
    this.resultado.serie = {
      nome: serie.nome, numero: serie.jogados, total: serie.sempre ? null : serie.jogos.length, pontos: { ...serie.pontos },
      proximo: acabou ? null : serie.jogos[serie.i + 1],
    };
    if (acabou) return this.coroar(moedas);
    const espera = this.hub.tempos.entreJogos / this.hub.tempos.velocidade;
    this.resultado.serie.fim = Date.now() + espera;
    clearTimeout(this.relogioSerie);
    this.relogioSerie = setTimeout(() => this.proximoDaSerie(), espera);
  }

  coroar(moedas) {
    const { pontos, jogados } = this.serie;
    const maior = Math.max(1, ...Object.values(pontos));
    const campeoes = this.jogadores.filter((j) => pontos[j.id] === maior);
    this.resultado.serie.campeoes = campeoes.map((j) => j.id);
    for (const j of campeoes) if (!j.bot) moedas[j.id] = (moedas[j.id] ?? 0) + moedasDoCampeao(jogados);
    this.serie = null;
  }

  // Parou no meio: se já saiu algum jogo, mostra quem tava ganhando antes de voltar pro lobby.
  encerrar() {
    const { serie } = this;
    if (!serie?.jogados) return this.voltarLobby();
    this.pararJogo();
    clearTimeout(this.relogioSerie);
    const moedas = {};
    this.fase = 'fim';
    this.resultado = {
      jogo: serie.jogos[Math.min(serie.i, serie.jogos.length - 1)], titulo: '', detalhe: '', ganhos: {}, moedas,
      serie: { nome: serie.nome, numero: serie.jogados, total: null, pontos: { ...serie.pontos }, proximo: null },
    };
    this.coroar(moedas);
    this.pagar(moedas);
    this.atualizar();
    this.hub.avisarInicio();
  }

  voltarLobby() {
    this.pararJogo();
    clearTimeout(this.relogioSerie);
    this.serie = null;
    this.fase = 'lobby';
    this.resultado = null;
    this.atualizar();
    this.hub.avisarInicio();
  }

  atualizar() {
    const jogadores = this.jogadores.map((j) => ({
      id: j.id, nome: j.nome, cor: j.cor, cara: visual(j.cara), pts: j.pts, on: Boolean(j.conexao), bot: Boolean(j.bot),
      jogando: Boolean(this.jogo?.ids.includes(j.id)),
    }));
    const base = {
      t: 'sala', codigo: this.codigo, dono: this.dono, fase: this.fase, rodada: this.rodada,
      jogadores, resultado: this.resultado, max: MAX_JOGADORES,
      serie: this.serie && { nome: this.serie.nome, numero: this.serie.jogados + (this.fase === 'jogo' ? 1 : 0), total: this.serie.sempre ? null : this.serie.jogos.length },
    };
    if (base.resultado?.serie?.fim) {
      base.resultado = { ...base.resultado, serie: { ...base.resultado.serie, resta: Math.max(0, base.resultado.serie.fim - Date.now()) } };
    }
    for (const j of this.jogadores) {
      if (!j.conexao) continue;
      let jogo = null;
      if (this.jogo?.instancia) {
        jogo = {
          id: this.jogo.def.id,
          resta: this.jogo.fim ? Math.max(0, this.jogo.fim - Date.now()) : null,
          dentro: this.jogo.ids.includes(j.id),
        };
        if (jogo.dentro) Object.assign(jogo, this.jogo.instancia.ver(j.id));
      }
      j.conexao.enviar({ ...base, eu: j.id, bolso: j.cara && { moedas: j.cara.moedas, itens: j.cara.itens }, jogo });
    }
  }
}

export class Hub {
  constructor({ tempos, arquivoGalera } = {}) {
    this.galera = new Galera(arquivoGalera);
    this.tempos = { ...TEMPOS, ...tempos };
    this.salas = new Map();
    this.porToken = new Map(); // token -> { sala, jogador }
    this.conexoes = new Map(); // conexao -> { token, nome }
  }

  catalogo() {
    return Object.values(JOGOS).map(({ id, nome, tipo, min, resumo, como, regras }) => ({ id, nome, tipo, min, resumo, como, regras }));
  }

  listaSalas() {
    return [...this.salas.values()].map((s) => ({
      codigo: s.codigo,
      dono: s.achar(s.dono)?.nome ?? '',
      gente: s.jogadores.length,
      caras: s.jogadores.map(({ cor, cara }) => ({ cor, cara: visual(cara) })),
      max: MAX_JOGADORES,
      jogando: s.fase === 'jogo' ? s.jogo.def.nome : null,
    }));
  }

  avisarInicio(so) {
    const msg = { t: 'inicio', salas: this.listaSalas(), galera: this.galera.lista };
    if (so) return so.enviar(msg);
    for (const [conexao, { token }] of this.conexoes) {
      if (!this.porToken.has(token)) conexao.enviar(msg);
    }
  }

  codigoNovo() {
    let codigo;
    do codigo = Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
    while (this.salas.has(codigo));
    return codigo;
  }

  receber(conexao, msg) {
    if (msg.t === 'oi') return this.oi(conexao, msg);
    const sessao = this.conexoes.get(conexao);
    if (!sessao) return;
    const erro = (texto) => conexao.enviar({ t: 'erro', texto });
    const lugar = this.porToken.get(sessao.token);

    if (msg.t === 'salvar') {
      if (lugar?.sala.fase === 'jogo') return erro('Espera a partida acabar pra mudar o personagem.');
      const { erro: problema, personagem } = this.galera.salvar(msg.personagem, msg.antes);
      if (problema) return erro(problema);
      if (lugar) {
        lugar.jogador.cara = personagem;
        lugar.jogador.nome = lugar.sala.nomeLivre(personagem.nome, lugar.jogador);
      }
      conexao.enviar({ t: 'salvo', personagem });
      lugar?.sala.atualizar();
      return this.avisarInicio();
    }
    if (msg.t === 'caixa') {
      const { erro: problema, ...premio } = this.galera.abrirCaixa(lugar?.jogador.cara?.nome ?? msg.nome, msg.caixa);
      if (problema) return erro(problema);
      if (lugar) lugar.jogador.cara = premio.personagem;
      conexao.enviar({ t: 'premio', caixa: msg.caixa, ...premio });
      if (lugar) lugar.sala.atualizar();
      return this.avisarInicio();
    }
    if (msg.t === 'apagar') {
      this.galera.apagar(msg.nome);
      return this.avisarInicio();
    }

    if (msg.t === 'criar' || msg.t === 'entrar') {
      if (lugar) return lugar.sala.atualizar();
      let cara = this.galera.achar(msg.nome);
      if (!cara) {
        // O celular guarda uma cópia: se o arquivo sumiu, o personagem volta por ela.
        cara = limparPersonagem(msg.personagem);
        if (cara) this.galera.salvar(cara);
      }
      const nome = cara?.nome ?? limparNome(msg.nome);
      if (!nome) return erro('Escreve teu nome primeiro.');
      let sala;
      if (msg.t === 'criar') {
        if (this.salas.size >= MAX_SALAS) return erro('Tem sala demais aberta agora. Entra numa que já existe.');
        sala = new Sala(this, this.codigoNovo());
        this.salas.set(sala.codigo, sala);
      } else {
        const codigo = String(msg.codigo ?? '').toUpperCase().trim();
        sala = this.salas.get(codigo);
        if (!sala) return erro(`Não tem sala aberta com o código ${codigo.slice(0, 4)}.`);
        // Gente de verdade tem preferência no lugar de um bot.
        if (sala.jogadores.length >= MAX_JOGADORES && sala.fase !== 'jogo') sala.tirarBots(1);
        if (sala.jogadores.length >= MAX_JOGADORES) return erro(`Essa sala já tem ${MAX_JOGADORES} pessoas.`);
      }
      const jogador = sala.entrar(sessao.token, nome, conexao, cara);
      this.porToken.set(sessao.token, { sala, jogador });
      sala.atualizar();
      return this.avisarInicio();
    }

    if (!lugar) return this.avisarInicio(conexao);
    const { sala, jogador } = lugar;
    const ehDono = sala.dono === jogador.id;

    if (msg.t === 'sair') {
      sala.sair(jogador);
      return this.avisarInicio(conexao);
    }
    if (msg.t === 'acao') return sala.agir(jogador, msg);
    if (msg.t === 'bots') {
      if (!ehDono || sala.fase === 'jogo') return;
      if (msg.tirar) sala.tirarBots();
      else sala.chamarBots();
      return;
    }
    if (msg.t === 'comecar') {
      if (!ehDono) return erro('Só quem manda na sala escolhe o jogo.');
      if (sala.fase === 'jogo') return;
      clearTimeout(sala.relogioSerie);
      sala.serie = null;
      const problema = sala.comecar(String(msg.jogo));
      if (problema) erro(problema);
      return;
    }
    if (msg.t === 'serie') {
      if (!ehDono) return erro('Só quem manda na sala escolhe o jogo.');
      if (sala.fase === 'jogo') return;
      const pronta = SELECOES.find((s) => s.id === msg.id);
      const lista = Array.isArray(msg.jogos) ? msg.jogos.filter((id) => typeof id === 'string' && Object.hasOwn(JOGOS, id)).slice(0, MAX_SERIE) : [];
      const problema = pronta ? sala.comecarSerie(pronta.nome, sala.sortearFila(pronta.tipos).slice(0, pronta.quantos)) : lista.length ? sala.comecarSerie('Seleção da casa', lista) : 'Escolhe pelo menos um jogo.';
      if (problema) erro(problema);
      return;
    }
    if (msg.t === 'direto') {
      if (!ehDono) return erro('Só quem manda na sala escolhe o jogo.');
      if (sala.fase === 'jogo') return;
      const escolhidos = Array.isArray(msg.tipos) ? TIPOS.map((t) => t.id).filter((id) => msg.tipos.includes(id)) : [];
      clearTimeout(sala.relogioSerie);
      const problema = sala.comecarSerie('Direto', sala.sortearFila(escolhidos), { sempre: true, tipos: escolhidos });
      if (problema) erro(problema);
      return;
    }
    // Serve pra ir logo pro próximo e pra pular um jogo chato no meio.
    if (msg.t === 'proximo') {
      if (ehDono && msg.rodada === sala.rodada) sala.proximoDaSerie();
      return;
    }
    if (msg.t === 'lobby') {
      if (ehDono) sala.encerrar();
    }
  }

  oi(conexao, msg) {
    const token = String(msg.token ?? '');
    if (!/^[\w-]{16,64}$/.test(token) || this.conexoes.has(conexao)) return;
    // Mesmo celular em duas abas: vale a mais nova.
    for (const [outra, sessao] of this.conexoes) {
      if (sessao.token === token) {
        this.conexoes.delete(outra);
        outra.enviar({ t: 'outraAba' });
        outra.fechar();
      }
    }
    this.conexoes.set(conexao, { token });
    conexao.enviar({ t: 'ola', jogos: this.catalogo(), tipos: TIPOS, selecoes: SELECOES });
    const lugar = this.porToken.get(token);
    if (!lugar) return this.avisarInicio(conexao);
    lugar.sala.voltou(lugar.jogador, conexao);
    lugar.sala.atualizar();
  }

  desconectar(conexao) {
    const sessao = this.conexoes.get(conexao);
    if (!sessao) return;
    this.conexoes.delete(conexao);
    const lugar = this.porToken.get(sessao.token);
    if (lugar?.jogador.conexao === conexao) lugar.sala.sumiu(lugar.jogador);
  }

  parar() {
    for (const sala of this.salas.values()) {
      sala.pararJogo();
      clearTimeout(sala.relogioSerie);
      sala.jogadores.forEach((j) => j.relogios.forEach(clearTimeout));
    }
    // Sem isso, cada celular que cai ao desligar abriria relógios novos.
    this.conexoes.clear();
    this.salas.clear();
    this.porToken.clear();
  }
}
