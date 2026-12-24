// As peças dos personagens. O servidor também lê este arquivo, pra conferir o que chega.
// Desenho novo: soma uma linha na lista, sempre no fim (o número da peça é o que fica salvo).
// O último número da linha é a raridade: 1 comum, 2 rara, 3 épica, 4 lendária. Sem número, a peça é de graça.
const N = '#1a1446';
const L = `stroke="${N}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const linha = (d, largura = 4) => `<path d="${d}" fill="none" stroke="${N}" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bola = (x, y, r, cor, traco = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}" ${traco}/>`;
const olho = (x, r = 8, p = 4) => bola(x, 48, r, '#fff', L) + bola(x, 48, p, N);

export const RARIDADES = ['', 'Comum', 'Rara', 'Épica', 'Lendária'];

// Degradês e recorte usados pelos desenhos. Vai uma vez na página, e junto em cada imagem do canvas.
const degrade = (id, ...cores) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${cores.map((c, i) => `<stop offset="${i / (cores.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
export const DEFS = `<defs>${degrade('g-ouro', '#fff3a8', '#f0b400', '#fff0a0', '#c98a00')}${degrade('g-prata', '#ffffff', '#a9b4c6', '#f4f7ff', '#7d899e')}${
  degrade('g-holo', '#ff8ad8', '#ffe27a', '#7dffc4', '#7ac8ff', '#c79bff')}${degrade('g-galaxia', '#1b0b4b', '#5a1fb5', '#c2349a', '#26105e')}${
  degrade('g-fogo', '#ffe14d', '#ff8a1f', '#e0142f')}<clipPath id="g-miolo"><circle cx="50" cy="50" r="45"/></clipPath></defs>`;

// Fundo e tinta de cada tampinha, nome e raridade.
export const CORES = [
  ['#ffd02e', '#1a1446', 'Amarelo'], ['#ff4b3e', '#ffffff', 'Vermelho'], ['#1fa35b', '#ffffff', 'Verde'], ['#ff9ccb', '#1a1446', 'Rosa'],
  ['#8a4fff', '#ffffff', 'Roxo'], ['#ff8a1f', '#1a1446', 'Laranja'], ['#7fe3ea', '#1a1446', 'Azul-claro'], ['#ffffff', '#1a1446', 'Branco'],
  ['#3a3654', '#ffffff', 'Preta', 1], ['#b8f5c9', '#1a1446', 'Menta', 1], ['url(#g-prata)', '#1a1446', 'Prata', 2],
  ['url(#g-galaxia)', '#ffffff', 'Galáxia', 3], ['url(#g-ouro)', '#1a1446', 'Ouro', 4], ['url(#g-holo)', '#1a1446', 'Holográfica', 4],
];
const dentro = (d) => `<g clip-path="url(#g-miolo)">${d}</g>`;
export const ESTAMPAS = [
  ['Lisa', ''],
  ['Listrada', dentro('<path d="M10-5V105M30-5V105M50-5V105M70-5V105M90-5V105" stroke="#1a1446" stroke-opacity=".34" stroke-width="9"/>'), 1],
  ['Bolinhas', dentro([[20, 22], [50, 14], [80, 22], [12, 50], [88, 50], [22, 80], [50, 90], [78, 80], [35, 35], [65, 35]].map(([x, y]) => bola(x, y, 5, '#fff')).join('')), 1],
  ['Xadrez', dentro(`<path d="${[0, 1, 2, 3, 4, 5].flatMap((i) => [0, 1, 2, 3, 4, 5].filter((j) => (i + j) % 2).map((j) => `M${i * 17} ${j * 17}h17v17h-17Z`)).join('')}" fill="#1a1446" fill-opacity=".34"/>`), 2],
  ['Raio', dentro('<path d="M70-5 22 52H46L28 108 84 40H56L88-5Z" fill="#fff" fill-opacity=".75"/>'), 2],
  ['Chamas', dentro('<path d="M0 105V60C10 72 12 52 8 40 22 50 24 66 30 72 34 58 30 46 38 34 50 50 48 64 56 72 64 60 60 50 70 38 78 52 76 64 82 70 88 60 88 50 100 42V105Z" fill="url(#g-fogo)"/>'), 3],
  ['Estrelada', dentro([[18, 24, 7], [50, 11, 6], [84, 28, 8], [12, 60, 6], [88, 64, 7], [30, 86, 7], [66, 90, 6]].map(([x, y, r]) => `<path d="M${x} ${y - r}l${r * .3} ${r * .7} ${r * .7} ${r * .3}-${r * .7} ${r * .3}-${r * .3} ${r * .7}-${r * .3}-${r * .7}-${r * .7}-${r * .3} ${r * .7}-${r * .3}Z" fill="#fff"/>`).join('')), 3],
];
export const TINTURAS = ['#3a241a', '#8a5228', '#f0c04a', '#cf2338', '#3b56e8', '#ff6fb1', '#22c065', '#f4f1ff'];

const topo = 'M13 38C10 0 90 0 87 38 68 20 32 20 13 38Z';
export const CABELOS = [
  ['Nada', () => ''],
  ['Boné', (c) => `<path d="M17 33C17 0 83 0 83 33Z" fill="${c}" ${L}/><path d="M48 25h46c7 0 7 10 0 10H48Z" fill="${c}" ${L}/>`],
  ['Cachos', (c) => [[15, 32], [24, 17], [39, 8], [56, 6], [72, 13], [84, 28]].map(([x, y]) => bola(x, y, 11, c, L)).join('') + `<path d="M17 31C28 6 72 4 82 28 64 18 34 18 17 31Z" fill="${c}"/>`],
  ['Comprido', (c) => `<path d="M9 82C-2 40 12 0 50 0s52 40 41 82L78 78C85 52 80 36 68 26 52 34 38 32 32 26 20 36 15 52 22 78Z" fill="${c}" ${L}/>`],
  ['Franja', (c) => `<path d="M12 42C8 10 32-2 52 0s38 16 36 42C80 36 73 29 68 21 56 33 34 35 12 42Z" fill="${c}" ${L}/>`],
  ['Moicano', (c) => `<path d="M34 24 26-4 41 5 50-14 59 5 74-4 66 24Z" fill="${c}" ${L}/>`],
  ['Gorro', (c) => `${bola(50, -5, 8, '#fff', L)}<path d="M18 30C18-6 82-6 82 30Z" fill="${c}" ${L}/><path d="M13 24h74v12H13Z" fill="#fff" ${L}/>`],
  ['Coroa', (c) => `<path d="M21 28 15-2 34 12 50-10 66 12 85-2 79 28Z" fill="${c}" ${L}/>${bola(50, 17, 4, '#fff', L)}`],
  ['Gaúcho', (c) => `<ellipse cx="50" cy="26" rx="53" ry="8" fill="${c}" ${L}/><path d="M26 25C24-8 38-6 50-1 62-6 76-8 74 25Z" fill="${c}" ${L}/>${linha('M26 17Q50 24 74 17')}`],
  ['Chifres', (c) => `<path d="M20 26C6 18 6 2 13-8 17 5 27 9 37 13Z" fill="${c}" ${L}/><path d="M80 26C94 18 94 2 87-8 83 5 73 9 63 13Z" fill="${c}" ${L}/>`],
  ['Coque', (c) => `${bola(50, -3, 12, c, L)}<path d="${topo}" fill="${c}" ${L}/>`],
  ['Chiquinha', (c) => `${bola(5, 36, 12, c, L)}${bola(95, 36, 12, c, L)}<path d="${topo}" fill="${c}" ${L}/>`],
  ['Fone', (c) => `<path d="M8 50C4-8 96-8 92 50" fill="none" stroke="${N}" stroke-width="11"/><path d="M8 50C4-8 96-8 92 50" fill="none" stroke="${c}" stroke-width="5"/><rect x="-3" y="38" width="16" height="28" rx="7" fill="${c}" ${L}/><rect x="87" y="38" width="16" height="28" rx="7" fill="${c}" ${L}/>`, 1],
  ['Mestre-cuca', (c) => `<path d="M24 28V10C6 6 12-14 28-10 32-26 66-26 72-10 88-14 94 6 76 10V28Z" fill="#fff" ${L}/><path d="M24 18H76V29H24Z" fill="${c}" ${L}/>`, 1],
  ['Cartola', (c) => `<path d="M27 24 24-20H76L73 24Z" fill="${c}" ${L}/><path d="M26 8H74L73 18H27Z" fill="#fff" ${L}/><rect x="8" y="22" width="84" height="9" rx="4.5" fill="${c}" ${L}/>`, 2],
  ['Viking', (c) => `<path d="M20 22C2 16 0-4 6-16 14-4 22 0 32 4ZM80 22C98 16 100-4 94-16 86-4 78 0 68 4Z" fill="#fff" ${L}/><path d="M16 34C16-4 84-4 84 34Z" fill="${c}" ${L}/><path d="M12 28H88V38H12ZM45 0H55V30H45Z" fill="url(#g-ouro)" ${L}/>`, 2],
  ['Anjinho', (c) => `<ellipse cx="50" cy="-8" rx="26" ry="7" fill="none" stroke="${N}" stroke-width="10"/><ellipse cx="50" cy="-8" rx="26" ry="7" fill="none" stroke="#ffe14d" stroke-width="5"/><path d="${topo}" fill="${c}" ${L}/>`, 2],
  ['Abacaxi', () => `<path d="M50 20C30 14 26 0 28-10 36-6 40 0 42 4 38-10 42-20 50-28 58-20 62-10 58 4 60 0 64-6 72-10 74 0 70 14 50 20Z" fill="#1fa35b" ${L}/><path d="M18 34C22 8 78 8 82 34Z" fill="#ffc400" ${L}/>${linha('M32 18 48 32M52 14 70 30M68 18 52 32M46 14 30 30', 2)}`, 3],
  ['Unicórnio', (c) => `<path d="M50-34 60 14H40Z" fill="url(#g-ouro)" ${L}/>${linha('M45 2 57-4M47-8 55-13M43 11 59 5', 2.5)}<path d="M12 42C6 20 22 4 40 8 26 14 28 28 12 42ZM88 42C94 20 78 4 60 8 74 14 72 28 88 42Z" fill="${c}" ${L}/>`, 3],
  ['Cabeça em chamas', () => `<path d="M14 38C4 18 16 10 16-6 26 0 28 8 30 12 32-6 42-14 46-30 58-18 58-4 62 6 66 0 68-8 76-14 76 0 96 14 86 38 70 22 30 22 14 38Z" fill="url(#g-fogo)" ${L}/><path d="M34 24C32 12 44 8 47-4 56 6 66 14 64 24 54 20 44 20 34 24Z" fill="#fff3a8"/>`, 4],
  ['Patinho', () => `<path d="M22 22C16 2 34-4 46 2 42-24 74-28 74-8 74 0 70 4 72 8 84 14 80 26 68 28H34C28 28 24 26 22 22Z" fill="#ffd02e" ${L}/><path d="M73-12 90-8 74-2Z" fill="#ff8a1f" ${L}/>${bola(63, -11, 3, N)}${linha('M34 14Q44 22 54 13', 3)}`, 4],
];
export const OLHOS = [
  ['Normal', olho(35) + olho(65)],
  ['Arregalado', olho(34, 12, 3) + olho(66, 12, 3)],
  ['Feliz', linha('M27 50Q35 39 43 50') + linha('M57 50Q65 39 73 50')],
  ['Óculos escuros', `<path d="M22 41h25v8c0 12-23 12-25 0ZM53 41h25c0 20-25 20-25 8Z" fill="${N}" ${L}/>${linha('M14 40h72')}${`<path d="M28 45l6 0M59 45l6 0" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`}`],
  ['Óculos', olho(33, 12, 4) + olho(67, 12, 4) + linha('M45 47q5-3 10 0M21 46l-6-3M79 46l6-3', 3)],
  ['Dormindo', linha('M27 47Q35 55 43 47') + linha('M57 47Q65 55 73 47')],
  ['Desconfiado', olho(35) + olho(65) + `<path d="M26 47V38H44V47ZM56 47V38H74V47Z" fill="${N}"/>`],
  ['Apaixonado', [35, 65].map((x) => `<path d="M${x} 57C${x - 17} 45 ${x - 6} 34 ${x} 43 ${x + 6} 34 ${x + 17} 45 ${x} 57Z" fill="#e0142f" ${L}/>`).join('')],
  ['Piscada', olho(35) + linha('M57 50Q65 43 73 50')],
  ['Brabo', olho(35) + olho(65) + linha('M23 35 43 42M77 35 57 42', 5)],
  ['Pirata', olho(65) + linha('M16 30 84 38', 3) + `<path d="M24 38H46C46 60 24 60 24 38Z" fill="${N}"/>`],
  ['Nocauteado', linha('M29 42l12 12M41 42 29 54M59 42l12 12M71 42 59 54')],
  ['Óculos 3D', `<path d="M16 38H84V52C84 60 60 60 54 50H46C40 60 16 60 16 52Z" fill="#fff" ${L}/><path d="M22 43H43V51C38 56 24 56 22 51Z" fill="#e0142f"/><path d="M57 43H78V51C76 56 62 56 57 51Z" fill="#1f9fe8"/>`, 1],
  ['Estrelas', [33, 67].map((x) => `<path d="M${x} 35l4 8 9 1-6.5 6 1.5 9-8-4.5-8 4.5 1.5-9-6.5-6 9-1Z" fill="#ffc400" ${L}/>`).join(''), 2],
  ['Cifrão', [34, 66].map((x) => bola(x, 48, 12, '#1fa35b', L) + `<path d="M${x + 5} 43C${x - 9} 38 ${x - 7} 48 ${x} 48S${x + 8} 58 ${x - 5} 53M${x} 38V58" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`).join(''), 2],
  ['Ciclope', bola(50, 45, 17, '#fff', L) + bola(50, 46, 9, '#1fa35b') + bola(50, 46, 4.5, N) + bola(46, 41, 2.5, '#fff'), 3],
  ['Laser', `<path d="M36 46-14 78M66 46 114 78" stroke="#ff2038" stroke-width="9" stroke-linecap="round" stroke-opacity=".45"/><path d="M36 46-14 78M66 46 114 78" stroke="#fff" stroke-width="3" stroke-linecap="round"/>${bola(35, 47, 8, '#ff2038', L)}${bola(65, 47, 8, '#ff2038', L)}${linha('M23 33 44 41M77 33 56 41', 5)}`, 4],
];
export const BOCAS = [
  ['Sorriso', linha('M36 66Q50 80 64 66')],
  ['Sorrisão', `<path d="M31 64H69C67 87 33 87 31 64Z" fill="#fff" ${L}/>`],
  ['Reta', linha('M38 71H62')],
  ['Língua', `<path d="M47 71v8c0 9 14 9 14 0v-9Z" fill="#ff5c7a" ${L}/>${linha('M34 67Q50 76 66 67')}`],
  ['Triste', linha('M36 76Q50 63 64 76')],
  ['Espanto', `<ellipse cx="50" cy="73" rx="7" ry="9" fill="${N}"/>`],
  ['Dentuço', `<path d="M42 70h8v11h-8ZM50 70h8v11h-8Z" fill="#fff" ${L}/>${linha('M33 67Q50 75 67 67')}`],
  ['Beijo', `<path d="M46 63C60 61 58 71 50 71 60 72 59 82 46 79 51 74 51 68 46 63Z" fill="#e0142f" ${L}/>`],
  ['Chiclete', bola(56, 74, 13, '#ff9ccb', L) + bola(51, 69, 3, '#fff'), 1],
  ['Vampiro', `<path d="M33 66Q50 76 67 66L63 71 60 80 55 72.5H45L40 80 37 71Z" fill="#fff" ${L}/>`, 2],
  ['Robô', `<rect x="31" y="64" width="38" height="15" rx="3" fill="#d6dce8" ${L}/>${linha('M40 64V79M50 64V79M60 64V79', 3)}`, 2],
  ['Dente de ouro', `<path d="M30 63H70C68 88 32 88 30 63Z" fill="url(#g-ouro)" ${L}/>${linha('M40 64V78M50 64V81M60 64V78', 2)}`, 3],
];
export const EXTRAS = [
  ['Nada', ''],
  ['Bigode', `<path d="M50 60C42 54 30 58 24 66 34 70 44 68 50 64 56 68 66 70 76 66 70 58 58 54 50 60Z" fill="${N}"/>`],
  ['Barba', '<path d="M15 52C16 96 84 96 85 52 76 64 64 60 50 60S24 64 15 52Z" fill="#6b3d22"/>'],
  ['Sardas', [[24, 60], [30, 64], [22, 67], [76, 60], [70, 64], [78, 67]].map(([x, y]) => bola(x, y, 2, '#8a4a20')).join('')],
  ['Vergonha', '<ellipse cx="24" cy="62" rx="8" ry="5" fill="#ff5c7a" opacity=".75"/><ellipse cx="76" cy="62" rx="8" ry="5" fill="#ff5c7a" opacity=".75"/>'],
  ['Brinco', bola(4, 60, 5, '#ffd02e', L) + bola(96, 60, 5, '#ffd02e', L)],
  ['Curativo', `<g transform="rotate(-24 74 64)"><rect x="63" y="59" width="22" height="10" rx="5" fill="#f3cfa6" ${L}/></g>`],
  ['Lágrima', `<path d="M27 58C20 68 22 74 27 74S34 68 27 58Z" fill="#7fe3ea" ${L}/>`],
  ['Cicatriz', linha('M70 32 78 62M69 42 78 39M71 53 80 50', 3), 1],
  ['Pintura de guerra', '<path d="M14 58H32M15 65H32M68 58H86M68 65H85" stroke="#e0142f" stroke-width="5" stroke-linecap="round"/>', 1],
  ['Flor', `${[0, 72, 144, 216, 288].map((a) => `<circle cx="86" cy="14" r="6.5" fill="#ff6fb1" ${L} transform="rotate(${a} 86 22)"/>`).join('')}${bola(86, 22, 5, '#ffd02e', L)}`, 2],
  ['Monóculo', `<circle cx="66" cy="48" r="14" fill="#fff" fill-opacity=".25" stroke="url(#g-ouro)" stroke-width="4"/><path d="M78 56Q90 74 80 92" fill="none" stroke="url(#g-ouro)" stroke-width="3"/>`, 2],
  ['Correntão', `<path d="M16 76Q50 112 84 76" fill="none" stroke="${N}" stroke-width="11"/><path d="M16 76Q50 112 84 76" fill="none" stroke="url(#g-ouro)" stroke-width="6" stroke-dasharray="7 3"/>${bola(50, 98, 9, 'url(#g-ouro)', L)}`, 3],
  ['Asas', `<path d="M8 50C-14 26-34 28-36 22-38 48-26 60-14 62-20 66-26 66-28 66-16 78 0 76 10 66ZM92 50C114 26 134 28 136 22 138 48 126 60 114 62 120 66 126 66 128 66 116 78 100 76 90 66Z" fill="#fff" ${L}/>`, 4],
];

// Nome de cada campo salvo e quantas opções ele tem.
export const PARTES = {
  cabelo: CABELOS.length, tintura: TINTURAS.length, olhos: OLHOS.length,
  boca: BOCAS.length, extra: EXTRAS.length, cor: CORES.length, estampa: ESTAMPAS.length,
};
const LISTAS = { cabelo: CABELOS, olhos: OLHOS, boca: BOCAS, extra: EXTRAS, cor: CORES, estampa: ESTAMPAS };
export const raridade = (parte, n) => LISTAS[parte]?.[n]?.[parte === 'cor' ? 3 : 2] ?? 0;
export const nomeDaPeca = (parte, n) => LISTAS[parte][n][parte === 'cor' ? 2 : 0];
// Tudo que só sai de caixa, no formato "olhos:3".
export const PREMIOS = Object.entries(LISTAS).flatMap(([parte, lista]) => lista.flatMap((_, n) => (raridade(parte, n) ? [{ id: `${parte}:${n}`, parte, n, raridade: raridade(parte, n) }] : [])));

// `chances` por raridade, em 100. Repetida devolve `TROCO` em moedas.
export const CAIXAS = [
  { id: 'boteco', nome: 'Caixa do boteco', preco: 30, chances: [0, 66, 25, 8, 1] },
  { id: 'patrao', nome: 'Caixa do patrão', preco: 90, chances: [0, 0, 62, 30, 8] },
];
export const TROCO = [0, 10, 18, 40, 80];
export const MAX_NOME = 14;
export const MAX_FRASE = 40;

// Só com peça de graça, ou com as que a pessoa já tem.
export const caraSorteada = (itens = []) => Object.fromEntries(Object.entries(PARTES).map(([parte, n]) => {
  const pode = Array.from({ length: n }, (_, i) => i).filter((i) => !raridade(parte, i) || itens.includes(`${parte}:${i}`));
  return [parte, pode[Math.floor(Math.random() * pode.length)]];
}));

export const estampaDaCara = (c) => ESTAMPAS[c.estampa ?? 0][1];
export const desenhoDaCara = (c) =>
  EXTRAS[c.extra][1] + BOCAS[c.boca][1] + OLHOS[c.olhos][1] + CABELOS[c.cabelo][1](TINTURAS[c.tintura]);
