import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { jogada } from '../robo.js';

export class Bot {
  constructor(url, nome) {
    Object.assign(this, { url, nome, token: randomUUID(), estado: null, erros: [], historico: [], esperas: [], cerebro: null });
  }

  async conectar() {
    this.ws = new WebSocket(this.url);
    this.ws.on('error', () => {});
    this.ws.on('message', (d) => {
      const msg = JSON.parse(d);
      if (msg.t === 'erro') this.erros.push(msg.texto);
      if (msg.t === 'sala' || msg.t === 'inicio') { this.estado = msg; this.historico.push(msg); this.cerebro?.(msg); }
      this.esperas = this.esperas.filter((e) => !(e.teste() && (e.ok(this.estado), true)));
    });
    await new Promise((ok, falhou) => { this.ws.once('open', ok); this.ws.once('error', falhou); });
    this.enviar({ t: 'oi', token: this.token });
    await this.ate(() => this.estado);
    return this;
  }

  enviar(msg) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg)); }
  agir(acao, extra) { this.enviar({ t: 'acao', acao, rodada: this.estado.rodada, ...extra }); }

  ate(teste, limite = 10_000) {
    const seguro = () => { try { return teste(this.estado); } catch { return false; } };
    if (seguro()) return Promise.resolve(this.estado);
    return new Promise((ok, falhou) => {
      const t = setTimeout(() => falhou(new Error(`${this.nome} esperou demais: ${teste}\n${JSON.stringify(this.estado)?.slice(0, 900)}`)), limite);
      this.esperas.push({ teste: seguro, ok: (v) => { clearTimeout(t); ok(v); } });
    });
  }

  // Joga sozinho qualquer um dos jogos. `demora` devolve quantos ms pensar.
  jogar(demora = () => 5) {
    let feito = null;
    this.cerebro = (e) => {
      const plano = jogada(e);
      if (!plano || plano.momento === feito) return;
      feito = plano.momento;
      setTimeout(() => this.agir(plano.acao, plano.extra), plano.extra.ms ? plano.extra.ms / 50 : demora(plano));
    };
    if (this.estado) this.cerebro(this.estado);
  }

  cair() { this.ws.terminate(); }
}

export async function montarSala(porta, quantos) {
  const url = `ws://localhost:${porta}`;
  const bots = await Promise.all(Array.from({ length: quantos }, (_, i) => new Bot(url, `Bot${i + 1}`).conectar()));
  bots[0].enviar({ t: 'criar', nome: bots[0].nome });
  const { codigo } = await bots[0].ate((e) => e.t === 'sala');
  for (const b of bots.slice(1)) { b.enviar({ t: 'entrar', codigo, nome: b.nome }); await b.ate((e) => e.t === 'sala'); }
  await bots[0].ate((e) => e.jogadores.length === quantos);
  return { bots, codigo, url };
}
