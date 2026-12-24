import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { Hub } from './hub.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const GALERA = path.join(path.dirname(PUBLIC), 'data', 'galera.json');
const MAX_MSG_POR_SEGUNDO = 40;

async function servirArquivo(req, res) {
  try {
    const { pathname } = new URL(req.url, 'http://x');
    const arquivo = path.join(PUBLIC, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!arquivo.startsWith(PUBLIC + path.sep)) throw new Error('fora da pasta');
    const corpo = await readFile(arquivo);
    const ext = path.extname(arquivo);
    res.writeHead(200, {
      'content-type': TIPOS[ext] ?? 'application/octet-stream',
      'cache-control': ext === '.woff2' ? 'public, max-age=604800' : 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    res.end(corpo);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Não achei essa página.');
  }
}

export function iniciar({ porta = 0, tempos, arquivoGalera } = {}) {
  const hub = new Hub({ tempos, arquivoGalera });
  // Nos testes o relógio corre mais rápido, e as mensagens também.
  const limite = MAX_MSG_POR_SEGUNDO * hub.tempos.velocidade;
  const http = createServer(servirArquivo);
  const wss = new WebSocketServer({ server: http, maxPayload: 4096 });

  wss.on('connection', (ws) => {
    ws.vivo = true;
    ws.on('error', () => {});
    ws.on('pong', () => { ws.vivo = true; });

    const conexao = {
      enviar: (msg) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg)); },
      fechar: () => ws.close(),
    };
    let janela = 0;
    let quantas = 0;

    ws.on('message', (dados) => {
      const agora = Math.floor(Date.now() / 1000);
      if (agora !== janela) { janela = agora; quantas = 0; }
      if (++quantas > limite) return;
      let msg;
      try { msg = JSON.parse(dados); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      // Um erro num jogo não pode derrubar as outras salas.
      try { hub.receber(conexao, msg); } catch (erro) { console.error(erro); }
    });
    ws.on('close', () => hub.desconectar(conexao));
  });

  const batimento = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.vivo) { ws.terminate(); continue; }
      ws.vivo = false;
      ws.ping();
    }
  }, 15000);

  return new Promise((ok, falhou) => {
    http.once('error', falhou);
    http.listen(porta, () => ok({
      porta: http.address().port,
      hub,
      parar: () => {
        clearInterval(batimento);
        hub.parar();
        for (const ws of wss.clients) ws.terminate();
        wss.close();
        return new Promise((fim) => http.close(fim));
      },
    }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { porta } = await iniciar({ porta: Number(process.env.PORT) || 3000, arquivoGalera: GALERA });
  console.log(`TCPTF rodando em http://localhost:${porta}`);
  // Só endereços de rede de casa: VPN e máquina virtual não servem pros celulares.
  const casa = Object.values(networkInterfaces()).flat()
    .filter((r) => r.family === 'IPv4' && !r.internal && /^(192\.168|10)\./.test(r.address));
  for (const { address } of casa) console.log(`No mesmo Wi-Fi: http://${address}:${porta}`);
}
