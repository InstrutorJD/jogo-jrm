// Bloco A — a Escola (onde o jogo começa).
// Legenda do mapa: . grama  , grama alta  " flores  = caminho  # árvore
// ~ água  F cerca  r pedra  R telhado  W parede  w janela  D porta
// p piso  o fonte (2x2)  b banco  a areia  x ponte
// M muro  P pilar  G piso de cimento do portão (vão de 2 tiles)  c calçada  e rua
// k bicicleta vermelha  K bicicleta azul  z faixa de pedestre
// q mesa de cimento (2 tiles de largura; o comprimento é o que tiver no mapa)
// n piso emborrachado (preto com bolinhas)  y pneu colorido com planta (cercado)
// v janela de vidro de correr  B bebedouro  L canto de prédio com porta na lateral direita
// J telhado com porta na lateral direita  H canto de prédio com lateral direita, sem porta  h telhado com lateral direita, sem porta
// i piso emborrachado com corrimão de ferro atravessando pelo meio (horizontal)  I o mesmo, com o corrimão no topo
// g corredor de cimento gasto (com rachaduras)  C piso de cerâmica (4 por quadrado)  m mesa de plástico com cadeiras (pátio)
// t mesa de ping-pong  f mesa de pebolim (as duas com 2 quadrados de largura)
// E piso de cerâmica escura  Q bancada de pedra com panelas (2 de largura)  Y ipê-amarelo
// T mesinha de madeira  * canteiro de flores  _ banco de cimento fino (horizontal)
// A árvore pequena na terra  S portão grande de correr, azul (2 de largura; abre sozinho às 14:00 para a saída)
// O pneu de trator com terra e cebolas (horta)  U lavatório de cerâmica com torneiras (2 de largura)
// Z cimento queimado (liso, cinza-azulado)  V tanque preto de lavar as mãos (no cimento queimado)
// X pneu colorido com planta, sobre o cimento queimado  d porta de metal azul (duas folhas)
// u canteiro redondo de cimento com cebolinha (no cimento queimado)  l pneu preto com terra e cebolinha (na grama)
VilaPixel.registrarBloco({
  id: 'bloco-a',
  nome: 'Bloco A',
  subtitulo: 'A Escola',
  // Dia 1: o estudante chega pela calçada, do lado de fora do portão da escola
  inicio: { x: 23.5, y: 26, dir: 'cima' },
  // a partir do Dia 2: já começa dentro da escola, no caminho logo depois do portão
  inicioDentro: { x: 24, y: 20, dir: 'cima' },
  // portão de grade (começa fechado): x/y = primeiro tile do vão (G G).
  // Quem abre é o NPC com `abre: '<id do portão>'`.
  portoes: [
    { id: 'portao-escola', x: 23, y: 25 }
  ],
  // nome da escola pintado no muro, à direita do portão (x = centro, em tiles)
  // tenda (pergolado com folhas) por cima das mesas: postes nos quadrados
  // (x1,y1), (x2,y1), (x1,y2) e (x2,y2) — coluna,linha da grade (tecla G)
  tendas: [
    { x1: 13, y1: 20, x2: 18, y2: 24 }
  ],
  // tetos de telha de zinco, ou tipo: 'telha' (vermelha) (de canto a canto, em quadrados): o estudante passa por baixo
  // e o teto fica transparente (transparente: 0.1 = 90% transparente)
  tetos: [
    { x1: 33, y1: 15, x2: 34, y2: 16, transparente: 0.1 },  // por cima do corrimão
    { x1: 23, y1: 17, x2: 24, y2: 21, transparente: 0.1 },  // por cima do caminho emborrachado da horta
    { x1: 13, y1: 15, x2: 15, y2: 15, tipo: 'telha', transparente: 0.1 }   // beiral: dá para passar por baixo
  ],
  // árvores grandes (maiores que um quadrado): (x, y) = quadrado do pé do tronco
  arvores: [
    { x: 35, y: 11, tipo: 'ipe' },   // ipê-amarelo
    { x: 43, y: 10, tipo: 'grande' },  // árvore grande, com o tronco à mostra
    { x: 2, y: 11, tipo: 'manga' },    // pé de manga bem grande, com mangas
    { x: 2, y: 8, tipo: 'mangaPequena' }   // pé de manga menor, com mangas
  ],
  // plaquinhas em pé: x = centro (em quadrados), y = quadrado dos pés dos postes
  placas: [],
  // quadra esportiva no chão (de canto a canto, em quadrados)
  quadras: [{ x1: 12, y1: 1, x2: 16, y2: 6 }],
  // corredor de cimento na diagonal: sai do pátio (coluna 22, linha 8) e chega na quadra pelo canto de baixo à direita (coluna 16, linha 6)
  corredores: [{ pontos: [[22.5, 9], [16.8, 6.8]], largura: 0.7 }],
  letreiros: [
    { x: 28.4, y: 25, texto: 'CEPI JOÃO ROBERTO MOREIRA' }
  ],
  mapa: [
    'MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMSSMMMMMMMMMMMMM',
    '============ppppp===========================M.#',
    '============ppppp===========================M.#',
    '============ppppp===========================M.#',
    '============ppppp====A=====A================M.#',
    '============ppppp===========================M.#',
    '============ppppp======A====================M.#',
    '===========================OOO==============M.#',
    '===========================OOO=======______=M.#',
    '===RRRZZZRRRRmmmmmRRRhCMMMCCCRRRR===========M.#',
    '===RRRZuZRRRRmmmmmRRRJCCffCCCRRRR=====T=*=T=M.#',
    '===RRRZZZRRRRmmmmmRRRhCCCCCCCRRRRA==========M.#',
    '===RRRZuZRRRRmmmmmRRRJCCttCCCRRRRppgggggggggM.#',
    '===RRRZZZRRRREEEEBWWWHCCCCCCCDWDvppgRRRRCRRRM.#',
    'RRhdWWZZZDUUDQQEnnCCCCCCCCCCCCCCBppgRRRRBRRRM.#',
    'RRhZZZZZZZZZZZZZppRRRJCCCCCCCCCCCIIgRRRRRRRRM=#',
    'RRhpRRRRR====WWWppWWWHCCCCCCCRRRRiigRRRRRRRRM=#',
    'RRJpRRRRR........yyyyyynnXXXZWWWWVZgDWDWWDWWM.#',
    'WWHpWWWWW.l...........ynnXZZZZZZZZZgggggggggM.#',
    '.........,............ynnXZZZZZZZZZZZZZZZZZZM.#',
    '......................ynnXZZZZZZZZZZZZZZZZZZM.#',
    '.............qq..qq...ynnZZZZZZZZZZZZZZZZRRRM.#',
    '.............qq..qq...MppMZkKkKkZZZZZZZZZRRRM##',
    '.............qq..qq...MppMZKkKkKZZZZZZZZZRRRM##',
    '......................MppMZkKkKkZZZZZZZZZRRRM##',
    'MMMMMMMMMMMMMMMMMMMMMMPGGMMMMMMMMMMMMMMMMMMMMMM',
    'ccccccccccccccccccccccccccccccccccccccccccccccc',
    'eeeeeeeeeeeeeeeeeeeeeeezzeeeeeeeeeeeeeeeeeeeeee'
  ],
  saidas: [],
  // almoço: às 11:15 os NPCs fazem fila no balcão (começando no 15,14, para a direita) e,
  // a cada 3 segundos, o da ponta vai se sentar nas mesas do refeitório. Cada um come 10 segundos
  // e vai lavar o prato no lavatório (10,15 e 11,15), 2 de cada vez, 5 segundos cada, e volta a
  // passear. Tudo termina antes das 12:15 (nessa hora, quem sobrou volta a passear).
  almoco: { inicio: '11:15', fim: '12:15', fila: { x: 15, y: 14 }, direcao: 'direita', olhar: 'esquerda', intervalo: 3,
    comer: 10, pias: [{ x: 10, y: 15 }, { x: 11, y: 15 }], lavar: 5,
    filaPia: { x: 9, y: 15, direcao: 'esquerda' } },   // quem espera a pia fica em pé do 9,15 para a esquerda
  npcs: [
    {
      // fixo: não passeia, fica no posto ao lado do portão.
      // alcance: dá para falar com ele por trás da grade.
      // abre: com o portão fechado, ele fala `antesDeAbrir`, vai até a grade,
      // abre com as mãos, volta ao posto e fala `depoisDeAbrir`.
      // As falas de `conversas` vêm de dialogos/seuZe.json (quando o arquivo existe).
      id: 'seuZe', nome: 'Seu Zé, o porteiro', x: 23, y: 22, fixo: true, alcance: 300,
      abre: 'portao-escola',
      cores: { pele: '#b07a4f', cabelo: '#3b2a20', boina: '#1b2a4a', camisa: '#2c4a7a', calca: '#1f2a3a', sapato: '#111111' },
      antesDeAbrir: ['Bom dia! Só um instante, que eu já abro o portão.'],
      depoisDeAbrir: ['Seja bem-vindo à escola, {nome}!', 'Pode entrar, fique à vontade.'],
      // de dentro da escola, depois das 14h (antes disso ele não abre)
      antesDeSair: ['Já são {horario}, hora da saída! Vou abrir para você.'],
      depoisDeSair: ['Até amanhã, {nome}! Bom descanso.'],
      conversas: [
        ['Bom estudo, {nome}! Qualquer coisa, estou aqui no portão.'],
        ['As bicicletas ficam ali no bicicletário. Pode deixar que eu fico de olho.'],
        ['A boina? É o charme do uniforme, ué.']
      ]
    },
    {
      // NPC1 (aluno): anda pela escola. Perto da porta da sala dos professores (22,15)
      // fala dela; no resto da escola, usa as `conversas`.
      id: 'alunoNpc1', nome: 'Aluno', copias: 2, x: 22, y: 16, raio: 8, direcao: 'direita',
      cores: { pele: '#6b431e', cabelo: '#000000', camisa: '#ffffff', calca: '#000c33' },
      falasPerto: [
        { x: 22, y: 15, raio: 1.5, falas: ['Aí é a sala dos professores, eles estão em reunião.'] }
      ],
      conversas: [
        ['E aí, {nome}! Tô dando uma volta antes da aula começar.'],
        ['Já foi na quadra? Na hora do intervalo fica lotada.'],
        ['Se precisar de alguma coisa, a secretaria fica ali perto do pátio.']
      ]
    },
    {
      // NPC2 (estudante): anda pelo lado esquerdo da escola, entre as salas novas e os pés de manga.
      id: 'alunoNpc2', nome: 'Estudante', copias: 2, x: 7, y: 15, raio: 6,
      cores: { pele: '#e8b98a', cabelo: '#111111', cabeloLongo: true, camisa: '#ffffff', calca: '#000c33' },
      conversas: [
        ['Oi, {nome}! Já viu o pé de manga ali do lado? Quando cai uma, é uma disputa.'],
        ['A cebolinha dos canteiros quem planta é a turma da horta.'],
        ['Tô esperando o sinal pra entrar na sala.']
      ]
    },
    {
      // NPC3 (estudante): anda pela área de cimento queimado, perto do bicicletário e do tanque.
      id: 'alunoNpc3', nome: 'Estudante', copias: 2, x: 30, y: 20, raio: 6,
      cores: { pele: '#6b431e', cabelo: '#111111', cabeloLongo: true, camisa: '#ffffff', calca: '#000c33' },
      conversas: [
        ['E aí, {nome}! Veio de bicicleta hoje também?'],
        ['Depois do intervalo eu sempre lavo as mãos naquele tanque preto.'],
        ['Dizem que o professor de inglês vai passar prova surpresa...']
      ]
    },
    {
      // NPC4 (estudante): anda pela quadra e pela área de terra em volta dela.
      id: 'alunoNpc4', nome: 'Estudante', copias: 2, x: 17, y: 6, raio: 6,
      cores: { pele: '#e8b98a', cabelo: '#111111', camisa: '#ffffff', calca: '#000c33' },
      conversas: [
        ['Bora jogar uma partida na quadra, {nome}?'],
        ['Lá atrás tem a horta, com os pneus de trator cheios de cebola.'],
        ['Se cansar, tem bebedouro perto do pátio.']
      ]
    },
    {
      // Professora Vanessa: entra e sai da sala dos professores (porta lateral, 21,15) e
      // vive indo para a quadra. Falas em dialogos/professores/vanessa.json (estas são a reserva).
      id: 'vanessa', nome: 'Prof. Vanessa', x: 22, y: 15, raio: 3,
      porta: [{ x: 21, y: 15, lado: 'direita' }],
      visitas: [{ x: 14, y: 5 }, { x: 22, y: 15 }],   // quadra e porta da sala dos professores
      cores: { pele: '#a0643c', cabelo: '#111111', cabeloLongo: true, camisa: '#1b1b1b', calca: '#1f2a5a' },
      conversas: [
        ['Eae gente, bora pra quadra?']
      ]
    },
    {
      // Professor Jairon: anda pelo corredor das salas de aula e entra e sai delas.
      // Falas em dialogos/professores/jairon.json (estas são a reserva).
      id: 'jairon', nome: 'Prof. Jairon', x: 38, y: 18, raio: 5,
      porta: [{ x: 36, y: 17 }, { x: 38, y: 17 }, { x: 41, y: 17 }],
      cores: { pele: '#f2c19b', cabelo: '#111111', camisa: '#1b1b1b', calca: '#1b1b1b' },
      conversas: [
        ['Fala, meu nobre. Tudo bom?']
      ]
    },
    {
      // Professora Lara: anda pelo pátio e pelo refeitório.
      id: 'lara', nome: 'Prof. Lara', x: 24, y: 12, raio: 5,
      cores: { pele: '#f2c19b', cabelo: '#111111', cabeloLongo: true, camisa: '#8b5a2b', calca: '#1f2a5a' },
      conversas: [
        ['Oi, {nome}! Já almoçou hoje?'],
        ['Não esquece de lavar o prato depois do almoço, hein!']
      ]
    },
    {
      // Diretor Josimar: anda pela escola, pela área da secretaria e do pátio de jogos.
      // Falas em dialogos/coordenacao/josimar.json (estas são a reserva).
      id: 'josimar', nome: 'Diretor Josimar', x: 26, y: 11, raio: 7,
      cores: { pele: '#f1c27d', cabelo: '#f1c27d', camisa: '#c0392b', calca: '#1f3a5f' },
      conversas: [
        ['Bom dia, {nome}! Tudo certo por aqui?']
      ]
    },
    {
      // Tia Suzana (coordenação): anda pelo pátio, de olho na entrada das salas e na fila do lanche.
      // Falas em dialogos/coordenacao/tiaSuzana.json (estas são a reserva).
      id: 'tiaSuzana', nome: 'Tia Suzana', x: 27, y: 14, raio: 4,
      cores: { pele: '#ffb784', cabelo: '#111111', cabeloLongo: true, camisa: '#0070c8', calca: '#a0692f' },
      conversas: [
        ['Bom estudo, {nome}!']
      ]
    },
    {
      // Professor José Moreira (inglês): anda pela frente das salas de aula.
      // Falas em dialogos/professores/jose.json (estas são a reserva).
      id: 'jose', nome: 'Prof. José Moreira', x: 38, y: 20, raio: 6,
      cores: { pele: '#a0643c', cabelo: '#3b2a20', camisa: '#9ccc3c', calca: '#1b1b1b' },
      conversas: [
        ['Good morning, {nome}! How are you?']
      ]
    }
  ]
});
