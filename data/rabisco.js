// Coisas que dá pra desenhar com o dedo em um minuto.
export const PALAVRAS = [
  'casa', 'sol', 'árvore', 'peixe', 'gato', 'cachorro', 'carro', 'bicicleta', 'avião', 'barco',
  'guarda-chuva', 'óculos', 'chapéu', 'bolo', 'pizza', 'sorvete', 'banana', 'abacaxi', 'melancia', 'cenoura',
  'coração', 'estrela', 'lua', 'arco-íris', 'raio', 'vulcão', 'montanha', 'praia', 'cacto', 'flor',
  'borboleta', 'aranha', 'cobra', 'tartaruga', 'elefante', 'girafa', 'pinguim', 'coruja', 'jacaré', 'polvo',
  'fantasma', 'robô', 'alienígena', 'sereia', 'dragão', 'bruxa', 'vampiro', 'caveira', 'múmia', 'pirata',
  'violão', 'microfone', 'celular', 'televisão', 'relógio', 'chave', 'tesoura', 'martelo', 'escada', 'vela',
  'lâmpada', 'cadeira', 'cama', 'privada', 'chuveiro', 'escova de dente', 'papel higiênico', 'geladeira', 'fogão', 'panela',
  'chimarrão', 'churrasco', 'cerveja', 'café', 'ovo frito', 'cachorro-quente', 'hambúrguer', 'pipoca', 'queijo', 'pirulito',
  'foguete', 'helicóptero', 'trem', 'caminhão', 'semáforo', 'moto', 'castelo', 'ponte', 'igreja', 'pirâmide',
  'futebol', 'skate', 'bigode', 'boné', 'tênis', 'cueca', 'mala', 'balão', 'pipa', 'boneco de neve',
];

// O que os bots sabem desenhar, sem tirar o dedo da tela. Pontos de 0 a 1000: x, y, x, y...
export const DE_BOT = {
  casa: [250, 850, 250, 450, 500, 200, 750, 450, 250, 450, 750, 450, 750, 850, 560, 850, 560, 620, 440, 620, 440, 850, 250, 850, 750, 850],
  estrela: [500, 130, 610, 780, 160, 370, 840, 370, 390, 780, 500, 130],
  raio: [560, 100, 330, 520, 500, 520, 420, 900, 700, 420, 520, 420, 640, 100, 560, 100],
  peixe: [800, 500, 650, 370, 450, 340, 300, 430, 150, 320, 190, 500, 150, 680, 300, 570, 450, 660, 650, 630, 800, 500, 690, 470, 700, 450, 710, 470],
  montanha: [80, 800, 330, 300, 390, 420, 270, 420, 390, 420, 470, 570, 650, 220, 930, 800, 80, 800],
  escada: [350, 900, 350, 100, 350, 200, 650, 200, 350, 200, 350, 380, 650, 380, 350, 380, 350, 560, 650, 560, 350, 560, 350, 740, 650, 740, 650, 100, 650, 900],
  barco: [150, 640, 850, 640, 720, 830, 280, 830, 150, 640, 500, 640, 500, 150, 780, 570, 500, 570],
  coração: [500, 850, 180, 500, 170, 330, 270, 220, 400, 230, 500, 350, 600, 230, 730, 220, 830, 330, 820, 500, 500, 850],
  pipa: [500, 100, 740, 380, 500, 720, 260, 380, 500, 100, 500, 720, 440, 780, 540, 830, 450, 880, 520, 940],
  cama: [120, 300, 120, 820, 120, 680, 880, 680, 880, 820, 880, 520, 330, 520, 330, 420, 120, 420, 120, 520, 330, 520],
  pirâmide: [100, 820, 460, 200, 660, 820, 100, 820, 660, 820, 890, 690, 460, 200],
  cadeira: [300, 130, 300, 870, 300, 540, 680, 540, 680, 870, 680, 540, 300, 540, 300, 130],
  cobra: [120, 700, 220, 580, 320, 700, 420, 580, 520, 700, 620, 580, 720, 640, 760, 420, 850, 350, 900, 420, 820, 460, 960, 440],
  pizza: [500, 900, 180, 250, 340, 180, 500, 160, 660, 180, 820, 250, 500, 900, 820, 250, 660, 270, 500, 250, 340, 270, 180, 250],
};
