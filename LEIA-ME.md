# TCPTF

Hub com 30 joguinhos rápidos pra 2 a 8 pessoas, cada uma no seu celular. Precisa do Node 21 ou mais novo.

```
npm install
npm start
```

Abre `http://localhost:3000` no PC. Quem estiver no mesmo Wi-Fi entra pelo endereço que aparece no terminal.

- `npm test` roda partidas inteiras com jogadores simulados.
- Sozinho? Na sala, toca em "Chamar 3 bots" e joga contra eles.
- **Sem parar** é o modo padrão: acabou um jogo, o próximo começa sozinho, sorteado entre os tipos marcados, até o chefe da sala tocar em "Parar". Aí sai o campeão. "Pular" troca de jogo no meio.
- **Só um jogo** joga o que tu escolher e no fim pergunta se quer continuar.
- Os jogos vêm em cinco tipos: Arena, Treta, Dedo, Papo e Palavra.
- **Seleções** são sequências de jogos com placar próprio e campeão no fim. Dá pra usar as prontas (em `games/index.js`) ou montar uma na hora, em "Monta a tua".
- Jogar rende moeda, e moeda abre caixa com peça rara pro personagem. Não tem dinheiro de verdade em lugar nenhum. Preços e prêmios ficam em `public/caras.js`.
- O tempo entre um jogo e outro (`entreJogos`) e o da apresentação de cada jogo (`VINHETA`) ficam no começo do `hub.js`.
- Perguntas, palavras e sílabas ficam em `data/`. É só editar as listas.
- Os personagens criados ficam em `data/galera.json`, um por linha, com as moedas e as peças de cada um, sem banco de dados. Dá pra editar na mão com o servidor desligado. Pra levar a galera junto, leva esse arquivo.
- Peça nova de personagem (cabelo, olhos, boca): uma linha no fim da lista certa em `public/caras.js`.
- Jogo novo: a regra em `games/`, uma linha em `games/index.js`, a tela em `public/jogos/` (e em `public/telas.js`), o ícone em `public/icones.js` e a jogada dos bots em `robo.js`. Os motores prontos em `games/motor.js` e `public/motor.js` já cuidam de rodada, tempo e placar. `como` é a frase que aparece antes de o jogo começar, `minGente` é quantas pessoas de verdade ele precisa pra entrar no sorteio, e `curto` avisa que é uma sequência, pra ter menos rodadas.

As salas ficam na memória: reiniciar o servidor fecha todas. Online, tem que rodar em uma máquina só.
