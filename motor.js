// CEPI JRM — motor do protótipo (Phaser 3).
//
// O mundo é dividido em BLOCOS (Bloco A, B e C), como as áreas do Stardew
// Valley: só o bloco onde o jogador está fica montado na tela. Os dados de
// cada bloco moram num arquivo próprio (blocos/<id>.js, ao lado deste arquivo) e só são
// baixados quando o jogador entra nele pela primeira vez — ver carregarBloco().
//
// Formato de um bloco (VilaPixel.registrarBloco):
//   id, nome, subtitulo
//   mapa:   lista de linhas de texto, 1 caractere = 1 tile (legenda abaixo)
//   inicio: { x, y }            onde o jogador nasce (só no bloco inicial)
//   saidas: [{ x, y, w, h, para, chegada: { x, y, dir } }]  em tiles
//   npcs:   [{ id, nome, cores, x, y, raio, conversas: [[fala, ...], ...] }]
//           opcionais: fixo (não passeia), alcance (px para conversar),
//           abre (id de um portão que ele abre ao conversar),
//           visitas ([{ x, y }, ...]: de tempos em tempos vai andando até um desses lugares
//           e passa a passear em volta dele, com o mesmo `raio`),
//           copias (quantas cópias a mais do mesmo NPC andam pela escola, para parecer
//           que tem mais gente; usam o mesmo PNG e as mesmas falas).
//   almoco: { inicio: 'HH:MM', fim: 'HH:MM', fila: { x, y }, direcao, olhar, intervalo }
//           no início, os NPCs (menos os fixos) fazem fila a partir de (x, y), indo
//           para `direcao`, olhando para `olhar`; a cada `intervalo` segundos o da ponta
//           vai se sentar numa cadeira das mesas de plástico (m) e os outros dão um passo.
//           Sentado, cada um come `comer` segundos e vai lavar o prato: `pias: [{ x, y }, ...]`
//           (um NPC em cada, olhando para cima, por `lavar` segundos) e volta a passear.
//           Esperando a pia, ficam numa fila em pé: `filaPia: { x, y, direcao }`.
//           `fim` é o limite: quem ainda não terminou volta a passear nessa hora.
//           Nas falas, {nome} vira o primeiro nome do aluno (?name= da URL).
//   portoes: [{ id, x, y }]  portão de grade de 2 tiles: folha esquerda fixa, a direita abre para fora; começa fechado
//
// Arte: tiles e quadros de 64x64. Os PNGs de sprites/ (feitos pelos alunos)
// são usados quando existem; o que falta vem do arte.js — ver carregarPng().
window.VilaPixel = (function () {
  const T = VilaArte.T;                        // 64
  const ZOOM_CAMERA = 1.25;                     // zoom leve na câmera (cada pixel da arte vira 5 pixels da tela)
  const LARGURA = 1536, ALTURA = 864;          // área de jogo de referência (24 x 13,5 tiles)
  const VEL_JOGADOR = 320, VEL_CORRENDO = 520, VEL_NPC = 112;   // px/s
  // TEMPORÁRIO: o jogador usa a arte de um aluno NPC até o PNG próprio
  // (sprites/personagens/jogador/jogador.png) ficar pronto. Para voltar, troque por 'jogador'.
  const SPRITE_JOGADOR = 'alunoNpc1';
  const DIST_CONVERSA = 88;                    // px entre os pés

  // Legenda do mapa → nome do tile (ver VilaArte.TILES).
  const LEGENDA = {
    '.': 'grama', ',': 'gramaAlta', '"': 'flores', '=': 'caminho', '#': 'arvore',
    '~': 'agua', 'F': 'cerca', 'r': 'pedra', 'R': 'telhado', 'W': 'parede',
    'w': 'janela', 'D': 'porta', 'p': 'piso', 'o': 'fonte', 'b': 'banco',
    'a': 'areia', 'x': 'ponte', 'M': 'muro', 'P': 'pilar', 'G': 'trilho',
    'c': 'calcada', 'e': 'asfalto', 'z': 'faixa', 'k': 'bicicletaVermelha', 'K': 'bicicletaAzul',
    'q': 'mesa', 'n': 'borracha', 'y': 'pneu', 'X': 'pneu', 'v': 'janelaVidro', 'B': 'bebedouro', 'L': 'portaLateral', 'J': 'telhadoPortaLateral', 'H': 'paredeLateral', 'h': 'telhadoLateral',
    'i': 'borrachaCorrimao', 'I': 'borrachaCorrimaoTopo', 'C': 'ceramica', 'm': 'mesaPlastico', 'E': 'ceramicaEscura', 'Q': 'bancada', 'Y': 'ipe', 't': 'pingPong', 'f': 'pebolim', 'g': 'cimentoGasto',
    'T': 'mesaMadeira', '*': 'canteiro', '_': 'bancoCimento', 'A': 'arvoreTerra', 'S': 'portaoCorrer', 'O': 'pneuTrator', 'U': 'lavatorio', 'Z': 'cimentoQueimado', 'V': 'tanquePreto', 'd': 'portaMetalAzul', 'u': 'canteiroRedondo', 'l': 'pneuCebolinha'
  };
  const SOLIDOS = ['pneuCebolinha', 'canteiroRedondo', 'portaMetalAzul', 'tanquePreto', 'lavatorioE', 'lavatorioD', 'mesaMadeira', 'canteiro', 'arvoreTerra', 'pneuTratorA', 'pneuTratorB', 'portaoCorrerE', 'portaoCorrerD', 'bebedouroEscuro', 'bancadaE', 'bancadaD', 'ipe', 'pingPongE', 'pingPongD', 'pebolimE', 'pebolimD', 'portaLateral', 'telhadoPortaLateral', 'paredeLateral', 'telhadoLateral', 'janelaVidro', 'bebedouro', 'arvore', 'agua', 'cerca', 'pedra', 'telhado', 'parede', 'janela', 'porta',
    'banco', 'fonteTL', 'fonteTR', 'fonteBL', 'fonteBR', 'muro', 'pilar',
    'bicicletaVermelha', 'bicicletaAzul', 'mesaTopoE', 'mesaTopoD', 'mesaMeioE', 'mesaMeioD', 'mesaBaseE', 'mesaBaseD',
    'pneuH1', 'pneuH2', 'pneuH3', 'pneuH4', 'pneuH5', 'pneuV1', 'pneuV2', 'pneuV3', 'pneuV4', 'pneuV5',
    'pneuHB1', 'pneuHB2', 'pneuHB3', 'pneuHB4', 'pneuHB5',
    'pneuVE1', 'pneuVE2', 'pneuVE3', 'pneuVE4', 'pneuVE5', 'pneuHBE1', 'pneuHBE2', 'pneuHBE3', 'pneuHBE4', 'pneuHBE5'];
  // os pneus sobre o cimento queimado (final C) também não deixam passar
  SOLIDOS.push(...SOLIDOS.filter(n => /^pneu(H|V|HB|VE|HBE)[1-5]$/.test(n)).map(n => n + 'C'));

  // Nome do estudante: digitado na tela inicial (ou ?name=... da URL, quando o portal abre o jogo).
  // O primeiro nome vira {nome} nas falas, para os NPCs chamarem o estudante por ele.
  const PARAMS = new URLSearchParams(location.search);
  const NOME_DA_URL = (PARAMS.get('name') || '').trim();
  const primeiroNome = s => (s || '').trim().split(/\s+/)[0];
  let nomeAluno = primeiroNome(NOME_DA_URL) || 'estudante';
  // ---------- relógio e dias do jogo ----------
  // O Dia 1 começa às 06:55, com o estudante do lado de fora. Das 07:00 às 14:00
  // passam DURACAO_AULAS minutos reais (o relógio anda no mesmo ritmo o dia todo).
  // Depois de entrar, só dá para sair a partir de FIM_AULAS. A partir do Dia 2, o
  // estudante já começa dentro da escola, às INICIO_DIA.
  // Tudo em minutos do dia (ex.: 7 * 60 = 07:00). Para na pausa (a cena fica parada).
  const INICIO_DIA1 = 6 * 60 + 55, INICIO_DIA = 7 * 60, FIM_AULAS = 14 * 60;
  const DURACAO_AULAS = 15;                                                  // minutos reais
  const MINUTOS_POR_SEGUNDO = (FIM_AULAS - INICIO_DIA) / (DURACAO_AULAS * 60);
  const relogio = { dia: 1, min: INICIO_DIA1, entrou: false, avisouSaida: false, vel: 1 };
  // Velocidades do relógio (tecla T ou menu de pausa): só o tempo acelera, não o movimento.
  const VELOCIDADES = [1, 2, 5, 10, 30];
  function mudarVelocidade() {
    relogio.vel = VELOCIDADES[(VELOCIDADES.indexOf(relogio.vel) + 1) % VELOCIDADES.length];
    mostrarRelogio();
  }
  const doisDigitos = n => String(n).padStart(2, '0');
  const hora = m => doisDigitos(Math.floor(m / 60) % 24) + ':' + doisDigitos(Math.floor(m % 60));
  const podeSair = () => relogio.min >= FIM_AULAS;

  // Variáveis que podem aparecer nas falas. Uma variável desconhecida fica como está na tela.
  // {aluno} continua valendo para as falas antigas.
  const VARIAVEIS = {
    nome: () => nomeAluno,
    estudante: () => nomeAluno,
    aluno: () => nomeAluno,
    horario: () => hora(relogio.min),     // hora do jogo
    dia: () => String(relogio.dia)
  };
  const preencher = fala => fala.replace(/\{(\w+)\}/g, (m, k) => VARIAVEIS[k] ? VARIAVEIS[k]() : m);

  // localStorage pode falhar (aba anônima, site bloqueado): o jogo segue sem lembrar.
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const lembrar = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  // Série do aluno (1, 2 ou 3): ?ano=2 na URL, ou escolhida na tela inicial.
  const serieValida = s => ['1', '2', '3'].includes(String(s)) ? String(s) : null;
  let serie = serieValida(PARAMS.get('ano') || PARAMS.get('serie'));
  const SERIE_DA_URL = !!serie;

  // Pasta onde este motor.js está: os blocos ficam em <pasta>/blocos/.
  // Assim funciona tanto com o jogo na raiz quanto dentro de vila-pixel/ no portal.
  const BASE = ((document.currentScript && document.currentScript.src) || '').replace(/[^/]*$/, '');

  const blocos = {};          // dados já carregados, por id
  const memoria = {};         // o que muda enquanto se joga (posição dos NPCs, conversas)
  const idx = nome => VilaArte.TILES.indexOf(nome);

  // NPC com `copias: k`: k cópias a mais (mesmo PNG e falas), espalhadas em volta dele.
  const LUGAR_COPIA = [[3, 1], [-3, 2], [2, -3], [-2, -2], [4, 3], [-4, -1]];
  function registrarBloco(dados) {
    const npcs = [];
    (dados.npcs || []).forEach(d => {
      npcs.push(d);
      for (let i = 0; i < (d.copias || 0); i++) {
        const [dx, dy] = LUGAR_COPIA[i % LUGAR_COPIA.length];
        npcs.push({ ...d, id: d.id + '-' + (i + 2), sprite: d.sprite || d.id, x: d.x + dx, y: d.y + dy, copias: 0, direcao: undefined });
      }
    });
    blocos[dados.id] = { ...dados, npcs };
  }

  // ---------- PNGs de sprites/ ----------
  // Cada PNG é procurado uma vez; o que não existe (ou está no tamanho errado)
  // fica de fora e o jogo usa a arte do arte.js. Erros 404 no console para os
  // PNGs que ainda não foram feitos são normais.
  const pngs = { tiles: {}, personagens: {} };
  let avisouArquivo = false;
  function carregarPng(caminho, larg, alt) {
    return new Promise(ok => {
      const img = new Image();
      img.onerror = () => ok(null);
      img.onload = () => {
        if (img.width !== larg || img.height !== alt) {
          console.warn('[VilaPixel] ' + caminho + ' tem ' + img.width + 'x' + img.height + ', mas precisa ter ' + larg + 'x' + alt +
            ' — passe pelo ferramentas/verificar-tiles.js. Usando a arte padrão.');
          return ok(null);
        }
        // Aberto direto do arquivo (file://), o navegador não deixa o jogo usar o PNG.
        try { const c = document.createElement('canvas').getContext('2d'); c.drawImage(img, 0, 0); c.getImageData(0, 0, 1, 1); }
        catch (e) {
          if (!avisouArquivo) console.warn('[VilaPixel] Para usar os PNGs de sprites/, abra o jogo por um servidor (npx serve .), não direto do arquivo.');
          avisouArquivo = true;
          return ok(null);
        }
        console.log('[VilaPixel] usando ' + caminho);
        ok(img);
      };
      img.src = BASE + caminho;
    });
  }
  function carregarTiles() {
    return Promise.all(VilaArte.PNG_TILES.map(nome =>
      carregarPng('sprites/tiles/' + nome + '/' + nome + '.png', T, T).then(img => { if (img) pngs.tiles[nome] = img; })));
  }
  function carregarPersonagens(ids) {
    return Promise.all(ids.filter(id => !(id in pngs.personagens)).map(id => {
      pngs.personagens[id] = null;
      return carregarPng('sprites/personagens/' + id + '/' + id + '.png', T * VilaArte.QUADROS_PNG, T).then(img => { pngs.personagens[id] = img; });
    }));
  }

  // ---------- falas de dialogos/<id>.json ----------
  // Se o arquivo existe e está certo, as falas dele substituem as `conversas`
  // do bloco (e o "nome" dele, se não estiver vazio). Senão, valem as do bloco.
  const dialogos = {};
  const conversaValida = c => Array.isArray(c) && c.length && c.every(f => typeof f === 'string' && f.trim());
  // As falas ficam em subpastas por grupo (ver INSTRUCOES.md): o jogo procura o
  // <id>.json em cada uma, nesta ordem, e usa o primeiro que achar.
  const PASTAS_DIALOGOS = ['coordenacao/', 'professores/', 'alunos/', ''];
  function buscarDialogo(id, i = 0) {
    if (i >= PASTAS_DIALOGOS.length) return Promise.resolve(null);
    const caminho = 'dialogos/' + PASTAS_DIALOGOS[i] + id + '.json';
    return fetch(BASE + caminho)
      .then(r => r.ok ? r.json().then(d => ({ d, caminho })) : buscarDialogo(id, i + 1))
      .catch(e => { console.warn('[VilaPixel] ' + caminho + ': ' + e.message); return buscarDialogo(id, i + 1); });
  }
  function carregarDialogos(ids) {
    return Promise.all(ids.filter(id => !(id in dialogos)).map(id => {
      dialogos[id] = null;
      return buscarDialogo(id).then(achado => {
        if (!achado) return;
        const { d, caminho } = achado;
        const conversas = Array.isArray(d.conversas) ? d.conversas.filter(conversaValida) : [];
        if (!conversas.length) return console.warn('[VilaPixel] ' + caminho + ' não tem conversas válidas — usando as falas do bloco.');
        dialogos[id] = { nome: typeof d.nome === 'string' && d.nome.trim() ? d.nome.trim() : null, conversas };
        console.log('[VilaPixel] usando ' + caminho);
      });
    }));
  }
  const falasDe = d => (dialogos[d.sprite || d.id] && dialogos[d.sprite || d.id].conversas) || d.conversas;
  const nomeDe = d => (dialogos[d.sprite || d.id] && dialogos[d.sprite || d.id].nome) || d.nome;

  // ---------- conteúdos das aulas (conteudo/conteudos_<n>ano/) ----------
  const conteudos = {}, conteudoPronto = {};   // Promises / dados já baixados, por série
  function carregarConteudo(s) {
    if (!s) return Promise.resolve(null);
    if (!(s in conteudos)) {
      conteudos[s] = fetch(BASE + 'conteudo/conteudos_' + s + 'ano/' + s + '-ano-completo.json')
        .then(r => r.ok ? r.json() : null)
        .then(d => (conteudoPronto[s] = d && Array.isArray(d.materias) ? d : null))
        .catch(e => { console.warn('[VilaPixel] conteúdos do ' + s + 'º ano: ' + e.message); return null; });
    }
    return conteudos[s];
  }
  const nomeSerie = s => s ? s + 'º ano' : 'não escolhida';

  // ---------- sons ----------
  // Quando chegar a cópia .ogg, ponha ela antes da .mp3 na lista.
  // Ordem = ordem de download: os pequenos primeiro, para os passos não esperarem as músicas.
  const SONS = {
    // trecho: [início, fim] em segundos — só essa parte toca. Vários arquivos têm silêncio no
    // começo ou no fim, então usamos só a parte com som.
    passos: { arquivos: ['sons/efeitos/passos/passos.mp3'], volume: 0.5, loop: true, trecho: [0.56, 3.84] },        // andando no piso
    grama:  { arquivos: ['sons/efeitos/passos/andargrama.mp3'], volume: 0.9, loop: true, trecho: [1, 30] },         // andando na grama
    correr: { arquivos: ['sons/efeitos/passos/passos3.mp3'], volume: 0.5, loop: true, trecho: [0, 0.95] },          // correndo (SHIFT)
    dialogo: { arquivos: ['sons/efeitos/dialogos/somdialogo.mp3'], volume: 0.3, loop: true, trecho: [0, 4.3] },    // enquanto as letras aparecem
    porta:  { arquivos: ['sons/efeitos/portas/abrirporta.mp3'], volume: 0.5, loop: false, trecho: [0, 1.3] },       // porta de sala abrindo
    portao: { arquivos: ['sons/efeitos/portas/abrirportao.mp3'], volume: 0.5, loop: false },                        // portão da escola
    errou:  { arquivos: ['sons/musicas/musicaerrouenigma.mp3'], volume: 0.5, loop: false },  // errou a pergunta
    menu:   { arquivos: ['sons/musicas/menu.mp3'], volume: 0.45, loop: true },              // tela inicial e pausa
    missao: { arquivos: ['sons/musicas/musicamissao.mp3'], volume: 0.35, loop: true }       // aulas do Mestre Bit
  };
  let jogo = null;
  let mudo = lembrar('vilaPixelMudo') === '1';
  const som = {
    sons: {}, querMusica: {}, passo: null,
    item(k) {
      if (!jogo || !jogo.cache.audio.exists(k)) return null;
      if (this.sons[k]) return this.sons[k];
      const c = SONS[k], s = this.sons[k] = jogo.sound.add(k, { loop: c.loop, volume: c.volume });
      if (c.trecho) s.addMarker({ name: 'trecho', start: c.trecho[0], duration: c.trecho[1] - c.trecho[0],
        config: { loop: c.loop, volume: c.volume } });
      return s;
    },
    // começa do início (ou do trecho, se o som tiver um)
    iniciar(k, s) { return SONS[k].trecho ? s.play('trecho') : s.play(); },
    // música em loop (menu, missao): liga/desliga; se ainda não baixou, toca quando chegar
    musica(ligar, k = 'menu') {
      this.querMusica[k] = ligar;
      const s = this.item(k);
      if (!s) return;
      if (ligar) { if (!s.isPlaying && !s.isPaused) s.play(); else if (s.isPaused) s.resume(); }
      else if (s.isPlaying || s.isPaused) s.stop();
    },
    // som curto, uma vez (se ainda não baixou, simplesmente não toca)
    tocar(k) { const s = this.item(k); if (s) this.iniciar(k, s); },
    parar(k) { const s = this.sons[k]; if (s && s.isPlaying) s.stop(); },
    // som em loop que liga e desliga (ex.: o som de diálogo enquanto as letras aparecem)
    laco(k, ligar) {
      const s = this.item(k);
      if (!s) return;
      if (ligar) { if (!s.isPlaying) this.iniciar(k, s); } else if (s.isPlaying) s.stop();
    },
    // pausa/retoma uma música sem voltar ao começo
    segurar(k, sim) {
      const s = this.sons[k];
      if (!s) return;
      if (sim && s.isPlaying) s.pause(); else if (!sim && s.isPaused && this.querMusica[k]) s.resume();
    },
    // tipo: 'passos' (andando no piso), 'grama' (andando na grama), 'correr' (com SHIFT) ou null (parado).
    // Ao parar, o som só pausa: na volta continua de onde estava, sem recomeçar o ritmo.
    passos(tipo) {
      if (tipo === this.passo) return;
      this.passo = tipo;
      ['passos', 'grama', 'correr'].forEach(k => {
        const s = this.item(k);
        if (!s) return;
        if (k === tipo) { if (s.isPaused) s.resume(); else if (!s.isPlaying) this.iniciar(k, s); }
        else if (s.isPlaying) s.pause();
      });
    },
    // chamado quando os arquivos terminam de baixar
    carregou() {
      Object.keys(this.querMusica).forEach(k => { if (this.querMusica[k]) this.musica(true, k); });
      const p = this.passo; this.passo = null; this.passos(p);
    }
  };
  function alternarSom() {
    mudo = !mudo;
    guardar('vilaPixelMudo', mudo ? '1' : '0');
    if (jogo) jogo.sound.mute = mudo;
    ui.hudSom.textContent = mudo ? '🔇' : '🔊';
    ui.hudSom.title = mudo ? 'Ligar o som (M)' : 'Desligar o som (M)';
  }

  // ---------- grade numerada (tecla G) ----------
  // Mostra "coluna,linha" em cada quadrado do chão — os mesmos números do mapa
  // em blocos/<bloco>.js (coluna = posição na linha de texto, linha = qual linha,
  // os dois começando do 0). Serve para combinar exatamente onde mudar o mapa.
  // Também pode ligar pelo endereço: index.html?grade=1
  // ---------- efeitos visuais (Phaser) ----------
  // Camadas por cima da arte, para ela não ficar "chapada": sombras projetadas pelos
  // prédios/muros/árvores, sombra embaixo dos personagens, luz do dia que muda com o
  // relógio, sombras de nuvens passando, pétalas caindo do ipê e um acabamento de
  // câmera (cantos escurecidos e cores mais vivas). Liga/desliga no menu de pausa
  // (para computadores mais fracos); a escolha fica lembrada.
  let efeitosVisuais = lembrar('vilaPixelEfeitos') !== '0';
  function alternarEfeitos() {
    efeitosVisuais = !efeitosVisuais;
    guardar('vilaPixelEfeitos', efeitosVisuais ? '1' : '0');
    const m = jogo && jogo.scene.getScene('Mundo');
    if (m && m.efeitos) m.ligarEfeitos(efeitosVisuais);
  }
  // Tiles "altos", que projetam sombra no chão (o sol vem do alto, à esquerda).
  const PROJETAM_SOMBRA = ['telhado', 'parede', 'janela', 'porta', 'portaMetalAzul', 'muro', 'pilar', 'arvore', 'arvoreTerra', 'portaLateral',
    'telhadoPortaLateral', 'paredeLateral', 'telhadoLateral', 'janelaVidro', 'bancadaE', 'bancadaD', 'lavatorioE', 'lavatorioD'];
  // Cor da luz ao longo do dia: [minuto do dia, cor, intensidade]. Entre dois pontos a
  // cor vai mudando aos poucos. Manhã alaranjada, meio do dia neutro, tarde dourada.
  const LUZ_DO_DIA = [
    [6 * 60 + 55, [255, 176, 112], 0.30], [8 * 60, [255, 224, 176], 0.14], [10 * 60, [255, 255, 255], 0],
    [12 * 60 + 30, [255, 255, 255], 0], [13 * 60 + 30, [255, 216, 144], 0.16], [14 * 60 + 30, [255, 168, 96], 0.30]
  ];
  function luzDoMomento(min) {
    const L = LUZ_DO_DIA;
    if (min <= L[0][0]) return { cor: L[0][1], forca: L[0][2] };
    for (let i = 1; i < L.length; i++) if (min <= L[i][0]) {
      const [m0, c0, a0] = L[i - 1], [m1, c1, a1] = L[i], k = (min - m0) / (m1 - m0);
      return { cor: c0.map((v, j) => Math.round(v + (c1[j] - v) * k)), forca: a0 + (a1 - a0) * k };
    }
    const u = L[L.length - 1];
    return { cor: u[1], forca: u[2] };
  }

  let mostrarGrade = PARAMS.get('grade') === '1' || lembrar('vilaPixelGrade') === '1';
  function alternarGrade() {
    mostrarGrade = !mostrarGrade;
    guardar('vilaPixelGrade', mostrarGrade ? '1' : '0');
    const m = jogo && jogo.scene.getScene('Mundo');
    if (m && m.grade) { m.grade.setVisible(mostrarGrade); m.mostrarOndeEsta(true); }
  }
  // Desenha (uma vez por bloco) a grade com os números num canvas do tamanho do mapa.
  function texturaDaGrade(cena, b, larg, alt) {
    const chave = 'grade-' + b.id;
    if (cena.textures.exists(chave)) return chave;
    const cv = document.createElement('canvas'); cv.width = larg * T; cv.height = alt * T;
    const c = cv.getContext('2d');
    c.strokeStyle = 'rgba(255, 255, 255, 0.45)'; c.lineWidth = 1;
    for (let x = 0; x <= larg; x++) { c.beginPath(); c.moveTo(x * T + 0.5, 0); c.lineTo(x * T + 0.5, alt * T); c.stroke(); }
    for (let y = 0; y <= alt; y++) { c.beginPath(); c.moveTo(0, y * T + 0.5); c.lineTo(larg * T, y * T + 0.5); c.stroke(); }
    c.font = 'bold 14px monospace'; c.textBaseline = 'top'; c.lineWidth = 3;
    c.strokeStyle = '#000'; c.fillStyle = '#fff';
    for (let y = 0; y < alt; y++) for (let x = 0; x < larg; x++) {
      const t = x + ',' + y;
      c.strokeText(t, x * T + 4, y * T + 4); c.fillText(t, x * T + 4, y * T + 4);
    }
    cena.textures.addCanvas(chave, cv);
    return chave;
  }

  // Cena sem imagem que fica rodando o jogo inteiro só para baixar os sons,
  // sem atrasar o começo (a música tem uns 5 MB).
  class Som extends Phaser.Scene {
    constructor() { super('Som'); }
    preload() {
      this.load.setPath(BASE);
      Object.keys(SONS).forEach(k => this.load.audio(k, SONS[k].arquivos));
      this.load.on('loaderror', f => console.warn('[VilaPixel] não deu para carregar o som ' + f.key + ' (abra o jogo por um servidor: npx serve .)'));
      // cada som passa a valer assim que termina de baixar
      this.load.on('filecomplete', () => som.carregou());
      this.sound.mute = mudo;
    }
    create() { this.sound.mute = mudo; som.carregou(); }
  }

  function carregarBloco(id) {
    if (blocos[id]) return Promise.resolve(blocos[id]);
    console.log('[VilaPixel] carregando dados do ' + id + '...');
    return new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = BASE + 'blocos/' + id + '.js';
      s.onload = () => blocos[id] ? ok(blocos[id]) : falha(new Error('O arquivo de ' + id + ' não registrou o bloco.'));
      s.onerror = () => falha(new Error('Não deu para carregar ' + s.src));
      document.head.appendChild(s);
    });
  }

  // Converte o mapa de texto em índices do tileset.
  function montarDados(mapa) {
    const alt = mapa.length, larg = Math.max(...mapa.map(l => l.length));
    const ch = (x, y) => (mapa[y] || '')[x] || '.';
    const dados = [];
    for (let y = 0; y < alt; y++) {
      const linha = [];
      for (let x = 0; x < larg; x++) {
        let nome = LEGENDA[ch(x, y)] || 'grama';
        if (nome === 'grama') nome = 'grama' + (1 + ((x * 7 + y * 13 + x * y) % 3));
        if (nome === 'fonte') nome = 'fonte' + (ch(x, y - 1) === 'o' ? 'B' : 'T') + (ch(x - 1, y) === 'o' ? 'R' : 'L');
        // mesa de cimento: 2 tiles de largura (metade E e D) e o comprimento que tiver
        // no mapa (Topo, Meio... e Base, onde aparece a espessura do tampo e o pé)
        // pneus do cercado: 2 pneuzinhos por quadrado, em fila — na horizontal se o
        // vizinho do lado também é pneu, senão na vertical. A cor muda de pneu em pneu.
        // X = os mesmos pneus, mas sobre o cimento queimado (Z)
        if (nome === 'pneu') {
          const ehPneu = k => k === 'y' || k === 'X';
          const horiz = ehPneu(ch(x - 1, y)) || ehPneu(ch(x + 1, y));
          const desce = horiz && ehPneu(ch(x, y + 1));   // canto: a fila vira para baixo
          const grama = k => '.,"Z'.includes(ch(k, y));
          // espelhado: fila vertical com a grama à direita (encosta no que está à esquerda,
          // ex.: um caminho) ou canto em que a fila horizontal segue para a direita
          const espelho = horiz ? desce && ehPneu(ch(x + 1, y)) && !ehPneu(ch(x - 1, y))
            : grama(x + 1) && !grama(x - 1);
          nome = 'pneu' + (horiz ? (desce ? 'HB' : 'H') : 'V') + (espelho ? 'E' : '') + (1 + (2 * (horiz ? x : y)) % 5) + (ch(x, y) === 'X' ? 'C' : '');
        }
        // corredor de cimento gasto: alterna 3 desenhos de rachaduras
        if (nome === 'cimentoGasto') nome += 1 + (x * 2 + y) % 3;
        // bebedouro junto do pátio (piso escuro ou mesas do lado): no piso escuro
        if (nome === 'bebedouro' && [ch(x - 1, y), ch(x + 1, y), ch(x, y - 1), ch(x, y + 1)].some(k => 'Em'.includes(k))) nome = 'bebedouroEscuro';
        // ping-pong, pebolim e bancada: 2 quadrados de largura (metade E e D)
        if (nome === 'pingPong' || nome === 'pebolim' || nome === 'bancada' || nome === 'portaoCorrer' || nome === 'lavatorio') {
          const c0 = ch(x, y);
          nome += ch(x - 1, y) === c0 && ch(x - 2, y) !== c0 ? 'D' : 'E';
        }
        // banco de cimento fino: pontas (E, D) e meio (M), conforme os vizinhos na linha
        // horta de pneus de trator: alterna dois desenhos (as cebolas mudam de lugar)
        if (nome === 'pneuTrator') nome += (x + y) % 2 ? 'B' : 'A';
        if (nome === 'bancoCimento') nome += ch(x - 1, y) !== '_' ? 'E' : ch(x + 1, y) !== '_' ? 'D' : 'M';
        if (nome === 'mesa') {
          const lado = ch(x - 1, y) === 'q' && ch(x - 2, y) !== 'q' ? 'D' : 'E';
          const parte = ch(x, y - 1) !== 'q' ? 'Topo' : ch(x, y + 1) !== 'q' ? 'Base' : 'Meio';
          nome = 'mesa' + parte + lado;
        }
        linha.push(idx(nome));
      }
      dados.push(linha);
    }
    return dados;
  }

  // ---------- telas HTML por cima do jogo (diálogo, nome do bloco) ----------
  const ui = {};
  function prepararUI() {
    ['dialogo', 'dialogoNome', 'dialogoTexto', 'dialogoSeta',
      'faixaBloco', 'faixaNome', 'faixaSub', 'hudBloco', 'carregando', 'carregandoTitulo',
      'carregandoFrase', 'carregandoDica', 'menu', 'menuTitulo', 'menuTexto', 'menuOpcoes',
      'hudSom', 'hudRelogio'].forEach(id => ui[id] = document.getElementById(id));
    ui.hudSom.onclick = e => { alternarSom(); e.currentTarget.blur(); };
    mudo = !mudo; alternarSom();   // só para mostrar o ícone certo
  }

  // ---------- menu (tela inicial, pausa e aulas) ----------
  // Mostra opções e devolve (Promise) o número da escolhida, ou `cancelar`
  // se o aluno apertar ESC (cancelar: null = ESC não fecha).
  // Setas/W/S escolhem; Enter, Espaço ou E confirmam; 1–9 escolhem direto; dá para clicar.
  // As teclas apertadas no menu não chegam ao jogo.
  let menuAberto = false;
  function mostrarMenu({ titulo = '', texto = '', opcoes, cancelar = -1 }) {
    return new Promise(ok => {
      menuAberto = true;
      ui.menuTitulo.textContent = titulo; ui.menuTitulo.hidden = !titulo;
      ui.menuTexto.textContent = texto; ui.menuTexto.hidden = !texto;
      ui.menuOpcoes.innerHTML = '';
      let sel = 0;
      const marcar = i => {
        sel = i;
        botoes.forEach((b, k) => b.classList.toggle('sel', k === i));
        botoes[i].scrollIntoView({ block: 'nearest' });
      };
      const fim = i => {
        document.removeEventListener('keydown', tecla, true);
        ui.menu.hidden = true;
        menuAberto = false;
        ok(i);
      };
      const botoes = opcoes.map((o, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = o;
        b.onclick = () => fim(i);
        b.onmouseenter = () => marcar(i);
        ui.menuOpcoes.appendChild(b);
        return b;
      });
      const tecla = e => {
        const k = e.key;
        if (k === 'ArrowDown' || k === 's' || k === 'S') marcar((sel + 1) % botoes.length);
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') marcar((sel - 1 + botoes.length) % botoes.length);
        else if (k === 'Enter' || k === ' ' || k === 'e' || k === 'E') { if (!e.repeat) fim(sel); }
        else if (k === 'Escape') { if (cancelar !== null) fim(cancelar); }
        else if (/^[1-9]$/.test(k) && +k <= botoes.length) fim(+k - 1);
        else if (k === 'm' || k === 'M') alternarSom();
        else return;
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      document.addEventListener('keydown', tecla, true);
      ui.menu.hidden = false;
      marcar(0);
    });
  }

  async function escolherSerie(obrigatorio) {
    const i = await mostrarMenu({
      titulo: 'Qual é a sua série?',
      texto: 'As aulas do jogo são da série que você escolher.',
      opcoes: ['1º ano', '2º ano', '3º ano'],
      cancelar: obrigatorio ? null : -1
    });
    if (i < 0) return;
    serie = String(i + 1);
    guardar('vilaPixelSerie', serie);
    await carregarConteudo(serie);
  }

  // tela inicial: espera um clique/tecla (o navegador só deixa tocar som depois disso)
  // Tela inicial: o estudante digita o nome e escolhe a série. Os dois ficam
  // lembrados no navegador e já vêm preenchidos na próxima vez. Se o portal abriu
  // o jogo com ?name= e ?ano=, só pede um clique (o navegador só toca som depois dele).
  async function telaInicial() {
    ui.carregando.hidden = true;
    som.musica(true);
    if (NOME_DA_URL && SERIE_DA_URL) {
      await mostrarMenu({ titulo: 'CEPI JRM', texto: 'CEPI João Roberto Moreira', opcoes: ['▶ Jogar'], cancelar: null });
    } else {
      const r = await telaCadastro();
      nomeAluno = primeiroNome(r.nome);
      guardar('vilaPixelNome', r.nome);
      serie = r.serie;
      guardar('vilaPixelSerie', serie);
    }
    await carregarConteudo(serie);
    som.musica(false);
  }

  // Formulário da tela inicial (#cadastro no index.html). Devolve { nome, serie }.
  function telaCadastro() {
    return new Promise(ok => {
      const el = id => document.getElementById(id);
      const tela = el('cadastro'), form = el('cadastroCaixa'), campo = el('cadastroNome'), erro = el('cadastroErro');
      const botoes = [...document.querySelectorAll('#cadastroSeries button')];
      let escolhida = null;
      const marcar = s => {
        escolhida = s;
        botoes.forEach(b => b.setAttribute('aria-checked', String(b.dataset.serie === s)));
      };
      campo.value = NOME_DA_URL || lembrar('vilaPixelNome') || '';
      marcar(serie);
      botoes.forEach(b => { b.onclick = () => { marcar(b.dataset.serie); erro.hidden = true; }; });
      campo.oninput = () => { erro.hidden = true; };
      form.onsubmit = e => {
        e.preventDefault();
        const nome = campo.value.trim().replace(/\s+/g, ' ');
        const falta = !nome ? 'Digite o seu nome.' : !escolhida ? 'Escolha a sua série.' : '';
        if (falta) { erro.textContent = falta; erro.hidden = false; (nome ? botoes[0] : campo).focus(); return; }
        tela.hidden = true;
        menuAberto = false;
        ok({ nome, serie: escolhida });
      };
      menuAberto = true;   // as teclas digitadas (M, T, P...) não mexem no jogo
      tela.hidden = false;
      campo.focus();
      campo.select();
    });
  }

  // pausa (ESC ou P): o mundo para e toca a música do menu
  async function pausar() {
    const cena = jogo && jogo.scene.getScene('Mundo');
    if (!cena || !cena.scene.isActive() || cena.trocando) return;
    cena.scene.pause();
    som.passos(null);
    som.musica(true);
    for (;;) {
      const opcoes = ['Continuar', 'Som: ' + (mudo ? 'desligado' : 'ligado'),
        'Velocidade do tempo: ' + relogio.vel + 'x  (tecla T)',
        'Grade com números: ' + (mostrarGrade ? 'ligada' : 'desligada') + '  (tecla G)',
        'Efeitos visuais: ' + (efeitosVisuais ? 'ligados' : 'desligados')];
      if (!SERIE_DA_URL) opcoes.push('Série: ' + nomeSerie(serie));
      const i = await mostrarMenu({ titulo: 'Pausado', texto: 'Dia ' + relogio.dia + ' · ' + hora(relogio.min), opcoes });
      if (i === 1) { alternarSom(); continue; }
      if (i === 2) { mudarVelocidade(); continue; }
      if (i === 3) { alternarGrade(); continue; }
      if (i === 4) { alternarEfeitos(); continue; }
      if (i === 5) { await escolherSerie(false); continue; }
      break;
    }
    som.musica(false);
    cena.input.keyboard.resetKeys();   // teclas soltas durante a pausa não ficam "presas"
    cena.scene.resume();
  }
  // Mini jogo aberto (mesa ou quadra): ESC (ou o botão de pausa do toque, ou Start/B do
  // controle, que mandam um ESC) sai dele na hora, sem depender das teclas do Phaser.
  const MINI_JOGOS = ['PingPong', 'Pebolim', 'Futsal', 'Basquete'];
  function sairDoMiniJogo() {
    const chave = jogo && MINI_JOGOS.find(k => jogo.scene.isActive(k));
    if (!chave) return false;
    jogo.scene.getScene(chave).sair();
    return true;
  }
  addEventListener('keydown', e => {
    if (menuAberto || e.repeat) return;
    if (e.key === 'Escape' && sairDoMiniJogo()) { e.preventDefault(); return; }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') pausar();
    else if ((e.key === 'm' || e.key === 'M') && ui.hudSom) alternarSom();
    else if ((e.key === 't' || e.key === 'T') && ui.hudRelogio) mudarVelocidade();
    else if (e.key === 'g' || e.key === 'G') alternarGrade();
  });
  function mostrarFaixa(bloco) {
    ui.hudBloco.textContent = bloco.nome;
    mostrarAviso(bloco.nome, 'Dia ' + relogio.dia + (bloco.subtitulo ? ' · ' + bloco.subtitulo : ''));
  }
  // faixa grande no alto da tela, que some sozinha (nome do bloco, hora da saída...)
  function mostrarAviso(titulo, sub) {
    ui.faixaNome.textContent = titulo;
    ui.faixaSub.textContent = sub || '';
    ui.faixaBloco.classList.remove('ativa'); void ui.faixaBloco.offsetWidth; ui.faixaBloco.classList.add('ativa');
  }
  function mostrarRelogio() {
    const t = 'Dia ' + relogio.dia + ' · ' + hora(relogio.min) + (relogio.vel > 1 ? ' · ⏩ ' + relogio.vel + 'x' : '');
    if (ui.hudRelogio.textContent !== t) ui.hudRelogio.textContent = t;
  }

  // ---------- tela de carregamento com "Você sabia?" ----------
  // Fica pelo menos TEMPO_CURIOSIDADE na tela, para dar tempo de ler a frase
  // (lista em curiosidades.js), e espera o bloco terminar de baixar.
  const TEMPO_CURIOSIDADE = 2500;
  let ultimaFrase = -1;
  // Além das frases de curiosidades.js, entram as aulas da série escolhida.
  let fonteCuriosidades = null, frasesDasAulas = [];
  function frasesDoConteudo() {
    const d = (serie && conteudoPronto[serie]) || null;
    if (fonteCuriosidades !== d) {
      fonteCuriosidades = d;
      frasesDasAulas = [];
      (d ? d.materias : []).forEach(m => (m.conteudos || []).forEach(c => {
        if (c && typeof c.aula === 'string' && c.aula.length <= 260) frasesDasAulas.push(m.nome + ' — ' + c.aula);
      }));
    }
    return frasesDasAulas;
  }
  function sortearCuriosidade() {
    const lista = (window.VILA_CURIOSIDADES || []).concat(frasesDoConteudo());
    if (!lista.length) return '';
    let i = Math.floor(Math.random() * lista.length);
    if (lista.length > 1 && i === ultimaFrase) i = (i + 1) % lista.length;
    ultimaFrase = i;
    return lista[i];
  }
  function telaCarregando(id) {
    const frase = sortearCuriosidade();
    ui.carregandoTitulo.textContent = 'Carregando ' + id.replace(/^bloco-(\w+)$/, (m, l) => 'Bloco ' + l.toUpperCase()) + '...';
    ui.carregandoFrase.textContent = frase;
    ui.carregandoDica.hidden = !frase;
    ui.carregando.hidden = false;
    const dados = carregarBloco(id).then(b => {
      const ids = [...new Set((b.npcs || []).map(n => n.sprite || n.id))];
      return Promise.all([carregarPersonagens(ids), carregarDialogos(ids)]).then(() => b);
    });
    return Promise.all([dados, new Promise(r => setTimeout(r, TEMPO_CURIOSIDADE))])
      .then(([b]) => { ui.carregando.hidden = true; return b; });
  }

  // ---------- cena inicial: carrega os PNGs, gera a arte e carrega o Bloco A ----------
  class Inicio extends Phaser.Scene {
    constructor() { super('Inicio'); }
    create() {
      const primeiro = window.VILA_BLOCO_INICIAL || 'bloco-a';
      if (!serie && !SERIE_DA_URL) serie = serieValida(lembrar('vilaPixelSerie'));
      this.scene.launch('Som');
      Promise.all([carregarTiles(), carregarPersonagens([SPRITE_JOGADOR])])
        .then(() => {
          this.textures.addCanvas('tiles', VilaArte.gerarTileset(pngs.tiles));
          this.textures.addCanvas('balao', VilaArte.gerarBalao());
          this.textures.addCanvas('porta-aberta', VilaArte.gerarPortaAberta());
          this.textures.addCanvas('porta-aberta-lateral', VilaArte.gerarPortaLateralAberta());
          this.textures.addCanvas('seta', VilaArte.gerarSeta());
          ['esquerda', 'direita'].forEach(lado => {   // as duas folhas do portão, em quadros
            const tex = this.textures.addCanvas('portao-' + lado, VilaArte.gerarFolhaPortao(lado));
            for (let q = 0; q < VilaArte.QUADROS_PORTAO; q++) tex.add(q, 0, q * T, 0, T, 2 * T);
          });
          return telaInicial();
        })
        .then(() => telaCarregando(primeiro))
        .then(b => this.scene.start('Mundo', { bloco: b.id, chegada: b.inicio }))
        .catch(err => { ui.carregandoTitulo.textContent = '⚠ ' + err.message; console.error(err); });
    }
  }

  // Cria (uma vez) a textura e as animações de um personagem:
  // o PNG sprites/personagens/<id>.png se existir, senão a arte do arte.js.
  function prepararPersonagem(cena, chave, id, cores) {
    if (cena.textures.exists(chave)) return;
    const png = pngs.personagens[id];
    const tex = cena.textures.addCanvas(chave, png ? VilaArte.montarPersonagem(png) : VilaArte.gerarPersonagem(cores));
    for (let i = 0; i < 12; i++) tex.add(i, 0, (i % 3) * T, Math.floor(i / 3) * T, T, T);
    VilaArte.DIRECOES.forEach((dir, linha) => {
      const b = linha * 3;
      cena.anims.create({ key: chave + '-andar-' + dir, frameRate: 8, repeat: -1,
        frames: [b + 1, b, b + 2, b].map(f => ({ key: chave, frame: f })) });
    });
  }
  const quadroParado = dir => VilaArte.DIRECOES.indexOf(dir) * 3;

  function corpoNosPes(sprite) {
    sprite.body.setSize(40, 24).setOffset(12, 36);
    sprite.body.setCollideWorldBounds(true);
  }
  const pes = s => ({ x: s.x, y: s.y + T / 4 });
  function direcaoPara(dx, dy) {
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'esquerda' : 'direita') : (dy < 0 ? 'cima' : 'baixo');
  }
  const VETOR = { baixo: [0, 1], cima: [0, -1], esquerda: [-1, 0], direita: [1, 0] };
  const VETOR_OPOSTO = { baixo: 'cima', cima: 'baixo', esquerda: 'direita', direita: 'esquerda' };
  const FILA_PIA_MAX = 8;   // quantos esperam em pé na fila das pias (os outros esperam sentados)

  // ---------- cena do mundo: monta UM bloco por vez ----------
  class Mundo extends Phaser.Scene {
    constructor() { super('Mundo'); }

    init(dados) {
      this.bloco = blocos[dados.bloco];
      this.chegada = dados.chegada || this.bloco.inicio || { x: 2, y: 2 };
      this.trocando = false;
      this.conversa = null;
      this.ocupado = false;     // true enquanto o portão abre (ninguém se mexe)
    }

    create() {
      const b = this.bloco;
      const dados = montarDados(b.mapa);
      // onde estão as copas das árvores (de onde caem as folhas, ver criarEfeitos)
      const arvorezinhas = [idx('arvore'), idx('arvoreTerra')];
      this.copas = [];
      dados.forEach((linha, y) => linha.forEach((t, x) => {
        if (arvorezinhas.includes(t)) this.copas.push({ cx: x * T + T / 2, cy: y * T + T * 0.45, area: [-22, -16, 44, 26], prof: y * T + T });
      }));
      const mapa = this.make.tilemap({ data: dados, tileWidth: T, tileHeight: T });
      const tileset = mapa.addTilesetImage('tiles', 'tiles', T, T, 0, 0);
      this.camada = mapa.createLayer(0, tileset, 0, 0);
      this.camada.setCollision(SOLIDOS.map(idx));
      // barreiras finas de alguns tiles (em this.corrimaos):
      // corrimão (atravessa o quadrado pelo meio, na horizontal): uma barreira fina na
      // linha dele — dá para andar ao longo, mas não atravessar de cima para baixo
      this.corrimaos = [];
      this.camada.forEachTile(t => {
        // mesa de plástico: só o tampo bloqueia (dá para passar entre as mesas)
        if (t.index === idx('mesaPlastico')) {
          // estreita (0,3 do quadrado) para sobrar espaço para o estudante passar entre duas mesas
          const z = this.add.zone(t.pixelX + T / 2, t.pixelY + T * 0.55, T * 0.3, T * 0.3);
          this.physics.add.existing(z, true);
          this.corrimaos.push(z);
          return;
        }
        // banco de cimento fino: só a laje bloqueia (dá para andar na frente e atrás dele)
        if (['bancoCimentoE', 'bancoCimentoM', 'bancoCimentoD'].map(idx).includes(t.index)) {
          const z = this.add.zone(t.pixelX + T / 2, t.pixelY + T * 0.6, T, 16);
          this.physics.add.existing(z, true);
          this.corrimaos.push(z);
          return;
        }
        const topo = t.index === idx('borrachaCorrimaoTopo');
        if (t.index !== idx('borrachaCorrimao') && !topo) return;
        const z = this.add.zone(t.pixelX + T / 2, t.pixelY + (topo ? T * 0.2 : T * 0.62), T, 12);
        this.physics.add.existing(z, true);
        this.corrimaos.push(z);
      });
      // Obstáculos que não são tiles sólidos (para os caminhos dos NPCs desviarem deles):
      // { x, y, w, h } = retângulo pelo centro; custo Infinity = não passa, número = evita.
      // Mesas de plástico só "custam" mais: dá para passar entre elas, como o estudante.
      this.obstaculosCaminho = this.corrimaos.map(z => ({ x: z.x, y: z.y, w: z.width, h: z.height,
        custo: this.camada.getTileAtWorldXY(z.x, z.y).index === idx('mesaPlastico') ? 6 : Infinity }));
      (b.arvores || []).forEach(a => this.obstaculosCaminho.push({ x: (a.x + 0.5) * T, y: (a.y + 0.85) * T - 6, w: 24, h: 14, custo: Infinity }));
      (b.tendas || []).forEach(td => [[td.x1, td.y1], [td.x2, td.y1], [td.x1, td.y2], [td.x2, td.y2]].forEach(([cx, cy]) =>
        this.obstaculosCaminho.push({ x: (cx + 0.5) * T, y: (cy + 0.85) * T - 6, w: 16, h: 12, custo: Infinity })));
      (b.placas || []).forEach(pl => this.obstaculosCaminho.push({ x: pl.x * T, y: (pl.y + 0.85) * T - 6, w: T, h: 12, custo: Infinity }));
      const largPx = mapa.widthInPixels, altPx = mapa.heightInPixels;
      this.physics.world.setBounds(0, 0, largPx, altPx);

      // jogador
      prepararPersonagem(this, 'jogador', SPRITE_JOGADOR, { pele: '#f2c19b', cabelo: '#4a2c1a', camisa: '#3b82c4', calca: '#2c3e6b' });
      const c = this.chegada;
      this.jogador = this.physics.add.sprite(c.x * T + T / 2, c.y * T + T / 4, 'jogador', quadroParado(c.dir || 'baixo'));
      this.jogador.direcao = c.dir || 'baixo';
      corpoNosPes(this.jogador);
      this.physics.add.collider(this.jogador, this.camada);

      // NPCs (voltam onde estavam se o jogador já passou por este bloco)
      const mem = memoria[b.id] = memoria[b.id] || { npcs: {} };
      this.npcs = this.physics.add.group();
      // mesas de pingue-pongue (centro de cada mesa, que tem 2 quadrados de largura)
      this.mesasPingPong = [];
      this.camada.forEachTile(t => {
        if (t.index === VilaArte.TILES.indexOf('pingPongE')) this.mesasPingPong.push({ x: t.pixelX + T, y: t.pixelY + T / 2, jogo: 'PingPong', nome: 'Pingue-pongue' });
        if (t.index === VilaArte.TILES.indexOf('pebolimE')) this.mesasPingPong.push({ x: t.pixelX + T, y: t.pixelY + T / 2, jogo: 'Pebolim', nome: 'Pebolim' });
      });
      // quadras (em px): dentro delas, E abre o menu de Futsal e Basquete
      this.quadrasJogo = (b.quadras || []).map(q => ({ x1: q.x1 * T, y1: q.y1 * T, x2: (q.x2 + 1) * T, y2: (q.y2 + 1) * T }));
      this.casasPorSprite = {};   // onde mora cada NPC, por desenho (para as cópias ficarem longe umas das outras)
      (b.npcs || []).forEach(d => {
        prepararPersonagem(this, 'npc-' + d.id, d.sprite || d.id, d.cores);
        const salvo = mem.npcs[d.id];
        const [cx, cy] = d.sprite ? this.casaLongeDosIguais(d) : this.quadradoLivre(d.x, d.y);   // cópia: longe das iguais
        const n = this.npcs.create(salvo ? salvo.x : cx * T + T / 2, salvo ? salvo.y : cy * T + T / 4, 'npc-' + d.id, quadroParado('baixo'));
        n.dados = d;
        n.casa = { x: cx * T + T / 2, y: cy * T + T / 4 };
        (this.casasPorSprite[d.sprite || d.id] = this.casasPorSprite[d.sprite || d.id] || []).push([cx, cy]);
        n.direcao = salvo ? salvo.direcao : (d.direcao || 'baixo');   // `direcao`: para onde olha ao começar
        n.ia = { estado: 'parado', ate: this.time.now + Phaser.Math.Between(300, 2000) };
        // NPC com `porta: { x, y }`: de vez em quando entra por ela e depois sai
        if (d.porta) n.proximaPorta = this.time.now + Phaser.Math.Between(8000, 20000);
        corpoNosPes(n);
        n.body.pushable = false;
        n.setFrame(quadroParado(n.direcao));
      });
      this.physics.add.collider(this.npcs, this.camada);
      this.physics.add.collider(this.npcs, this.npcs);
      this.physics.add.collider(this.jogador, this.npcs);
      this.physics.add.collider(this.jogador, this.corrimaos);
      this.physics.add.collider(this.npcs, this.corrimaos);

      // portões de grade com duas folhas presas nos pilares. A da esquerda é
      // fixa (fica sempre fechada); a da direita abre para fora (para a rua).
      // Fechado: barreiras invisíveis tapam o vão. Aberto: a metade esquerda
      // continua tapada e a folha da direita, para fora junto do pilar, bloqueia.
      // Um portão aberto continua aberto.
      mem.portoes = mem.portoes || {};
      this.portoes = {};
      const ultimoQuadro = VilaArte.QUADROS_PORTAO - 1;
      const barreira = (x, y, w, h) => {
        const z = this.add.zone(x, y, w, h);
        this.physics.add.existing(z, true);
        this.physics.add.collider(this.jogador, z);
        this.physics.add.collider(this.npcs, z);
        return z;
      };
      (b.portoes || []).forEach(p => {
        const aberto = !!mem.portoes[p.id];
        const x0 = p.x * T, y0 = p.y * T, q = aberto ? ultimoQuadro : 0;
        const fixa = this.add.image(x0, y0, 'portao-esquerda', 0).setOrigin(0, 0).setDepth(y0 + T * 3 / 4);
        const movel = this.add.image(x0 + T, y0, 'portao-direita', q).setOrigin(0, 0);
        barreira(x0 + T / 2, y0 + T / 2, T, T);                              // folha fixa: sempre tapada
        const trava = barreira(x0 + T + T / 2, y0 + T / 2, T, T);            // folha da direita, enquanto fechada
        const aberta = barreira(x0 + 2 * T - 10, y0 + T + T / 2, 20, T);     // folha da direita, aberta para fora
        // quem cuida do portão (NPC com `abre: '<id>'`): abre e, depois que o estudante entra, fecha
        const porteiro = this.npcs.getChildren().find(n => n.dados.abre === p.id) || null;
        const portao = { dados: p, movel, trava, aberta, aberto, porteiro };
        this.ajustarPortao(portao);
        this.portoes[p.id] = portao;
      });

      // portões grandes de correr (S no mapa, 2 quadrados): ficam fechados até a
      // hora da saída (FIM_AULAS) e então abrem sozinhos, correndo para a esquerda
      // por cima do muro. Aberto, o estudante sai por ele sem falar com o porteiro.
      // Os NPCs não passam (barreira só para eles).
      this.portoesCorrer = [];
      dados.forEach((linha, y) => linha.forEach((t, x) => {
        if (t !== idx('portaoCorrerE')) return;
        const npcs = this.add.zone(x * T + T, y * T + T / 2, 2 * T, T);
        this.physics.add.existing(npcs, true);
        this.physics.add.collider(this.npcs, npcs);
        this.portoesCorrer.push({ x, y, aberto: false });
      }));
      this.portoesCorrer.forEach(p => { if (podeSair()) this.abrirPortaoCorrer(p, true); });

      // letreiros pintados no muro (ex.: o nome da escola).
      // x = centro (em tiles), y = linha do tile de muro onde fica a pintura.
      (b.letreiros || []).forEach((l, i) => {
        const chave = 'letreiro-' + b.id + '-' + i;
        if (!this.textures.exists(chave)) this.textures.addCanvas(chave, VilaArte.gerarLetreiro(l.texto, l.cor || '#1f4f8f'));
        const larg = this.textures.get(chave).getSourceImage().width;
        this.add.image(Math.round(l.x * T - larg / 2), l.y * T + 4, chave).setOrigin(0, 0).setDepth(l.y * T + T - 4);
      });

      // barreira pequena (para o pé de árvores, postes de placa...)
      const obstaculo = (x, y, w, h) => {
        const z = this.add.zone(x, y, w, h);
        this.physics.add.existing(z, true);
        this.physics.add.collider(this.jogador, z);
        this.physics.add.collider(this.npcs, z);
      };

      // árvores grandes, maiores que um quadrado:
      // `arvores: [{ x, y, tipo: 'ipe' | 'grande' | 'manga' | 'mangaPequena' }]`.
      // (x, y) é o quadrado onde fica o pé do tronco. A copa fica por cima de quem passa
      // atrás da árvore; só o pé do tronco bloqueia. Sombra e flores caídas ficam no chão.
      (b.arvores || []).forEach(a => {
        // ipê-amarelo, árvore grande verde (com o tronco à mostra) ou pé de manga (grande ou menor)
        const [chave, gerar, peArte] = {
          grande: ['arvoreGrande', VilaArte.gerarArvoreGrande, VilaArte.PE_ARVORE_GRANDE],
          manga: ['mangueira', () => VilaArte.gerarMangueira(true)],
          mangaPequena: ['mangueiraPequena', () => VilaArte.gerarMangueira(false)]
        }[a.tipo] || ['ipe', VilaArte.gerarIpe, VilaArte.PE_IPE];
        if (!this.textures.exists(chave)) {
          const d = gerar();
          this.textures.addCanvas(chave, d.arvore);
          this.textures.addCanvas(chave + '-chao', d.chao);
          this.textures.get(chave).customData.arte = { pe: d.pe ?? peArte, meio: d.meio ?? 20 };
        }
        const arte = this.textures.get(chave).customData.arte;
        const e = VilaArte.ESCALA, pe = { x: (a.x + 0.5) * T, y: (a.y + 0.85) * T };
        const canto = { x: pe.x - arte.meio * e, y: pe.y - arte.pe * e };   // o tronco fica no x `meio` da arte
        this.add.image(canto.x, canto.y, chave + '-chao').setOrigin(0, 0).setDepth(1);
        this.add.image(canto.x, canto.y, chave).setOrigin(0, 0).setDepth(pe.y);
        this.copas.push({ tipo: a.tipo, cx: pe.x, cy: canto.y + 16 * e, area: [-60, -40, 120, 60], prof: pe.y });
        obstaculo(pe.x, pe.y - 6, 24, 14);
      });

      // plaquinhas em pé: `placas: [{ x, y, texto, cor? }]` — x = centro (em quadrados),
      // y = quadrado onde ficam os pés dos postes. Os postes bloqueiam.
      (b.placas || []).forEach((pl, i) => {
        const chave = 'placa-' + b.id + '-' + i;
        if (!this.textures.exists(chave)) this.textures.addCanvas(chave, VilaArte.gerarPlaca(pl.texto, pl.cor || '#1f4f8f'));
        const pe = { x: pl.x * T, y: (pl.y + 0.85) * T };
        const img = this.add.image(pe.x, pe.y, chave).setOrigin(0.5, 1).setDepth(pe.y);
        obstaculo(pe.x, pe.y - 6, img.width - 8, 12);
      });

      // corredores de cimento por cima do chão (podem ser na diagonal):
      // `corredores: [{ pontos: [[x, y], ...], largura }]` — em quadrados. Dá para andar neles.
      (b.corredores || []).forEach((cr, i) => {
        const chave = 'corredor-' + b.id + '-' + i, d = VilaArte.gerarCorredor(cr.pontos, cr.largura || 0.7);
        if (!this.textures.exists(chave)) this.textures.addCanvas(chave, d.img);
        this.add.image(d.x * T, d.y * T, chave).setOrigin(0, 0).setDepth(1);
      });
      // quadras esportivas no chão: `quadras: [{ x1, y1, x2, y2 }]` (quadrados de canto a canto)
      (b.quadras || []).forEach((q, i) => {
        const chave = 'quadra-' + b.id + '-' + i;
        if (!this.textures.exists(chave)) this.textures.addCanvas(chave, VilaArte.gerarQuadra(q.x2 - q.x1 + 1, q.y2 - q.y1 + 1));
        this.add.image(q.x1 * T, q.y1 * T, chave).setOrigin(0, 0).setDepth(1.1);
      });

      // tendas (pergolado com folhas): postes nos quadrados (x1,y1), (x2,y1), (x1,y2) e (x2,y2).
      // A cobertura fica por cima de todo mundo (quem passa embaixo fica na sombra das
      // folhas) e a sombra manchada fica no chão, por baixo dos personagens.
      (b.tendas || []).forEach((td, i) => {
        const chave = 'tenda-' + b.id + '-' + i;
        if (!this.textures.exists(chave + '-telhado')) {
          const a = VilaArte.gerarTenda(td.x2 - td.x1, td.y2 - td.y1, 7 + i);
          this.textures.addCanvas(chave + '-telhado', a.telhado);
          this.textures.addCanvas(chave + '-sombra', a.sombra);
          this.textures.addCanvas(chave + '-poste', a.poste);
        }
        const e = VilaArte.ESCALA, beiral = VilaArte.BEIRAL_TENDA * e, altura = VilaArte.ALTURA_TENDA * e;
        const pe = (cx, cy) => ({ x: (cx + 0.5) * T, y: (cy + 0.85) * T });   // pé do poste no quadrado
        const canto = pe(td.x1, td.y1);
        this.add.image(canto.x - beiral, canto.y - beiral, chave + '-sombra').setOrigin(0, 0).setDepth(1);
        this.add.image(canto.x - beiral, canto.y - beiral - altura, chave + '-telhado').setOrigin(0, 0).setDepth(5000).setAlpha(0.88);
        [[td.x1, td.y1], [td.x2, td.y1], [td.x1, td.y2], [td.x2, td.y2]].forEach(([cx, cy]) => {
          const p = pe(cx, cy);
          this.add.image(p.x, p.y, chave + '-poste').setOrigin(0.5, 1).setDepth(p.y);
          const z = this.add.zone(p.x, p.y - 6, 16, 12);   // só o pé do poste bloqueia
          this.physics.add.existing(z, true);
          this.physics.add.collider(this.jogador, z);
          this.physics.add.collider(this.npcs, z);
        });
      });

      // tetos (telha de zinco, ou `tipo: 'telha'` vermelha) de (x1,y1) a (x2,y2), em quadrados: ficam por cima de todo
      // mundo; quando o estudante passa embaixo, o teto fica quase transparente
      // (`transparente`: a opacidade nessa hora, de 0 a 1 — 0.1 = 90% transparente).
      this.tetos = (b.tetos || []).map((tt, i) => {
        const chave = 'teto-' + b.id + '-' + i, w = tt.x2 - tt.x1 + 1, h = tt.y2 - tt.y1 + 1;
        if (!this.textures.exists(chave)) this.textures.addCanvas(chave, VilaArte.gerarTeto(w, h, tt.tipo));
        this.add.rectangle(tt.x1 * T, tt.y1 * T, w * T, h * T, 0x000000, 0.18).setOrigin(0, 0).setDepth(1);   // sombra no chão
        const img = this.add.image(tt.x1 * T, tt.y1 * T, chave).setOrigin(0, 0).setDepth(5000);
        return { img, x1: tt.x1 * T, y1: tt.y1 * T, x2: (tt.x2 + 1) * T, y2: (tt.y2 + 1) * T, transparente: tt.transparente ?? 0.1 };
      });

      // setas nas saídas
      (b.saidas || []).forEach(s => {
        const leste = s.x * T >= largPx / 2;
        const seta = this.add.image((s.x + s.w / 2) * T + (leste ? -40 : 40), (s.y + s.h / 2) * T, 'seta').setFlipX(!leste).setDepth(9999);
        this.tweens.add({ targets: seta, x: seta.x + (leste ? 12 : -12), duration: 450, yoyo: true, repeat: -1 });
      });

      this.balao = this.add.image(0, 0, 'balao').setOrigin(0.5, 1).setDepth(10000).setVisible(false);
      this.tweens.add({ targets: this.balao, scaleY: 0.85, duration: 380, yoyo: true, repeat: -1 });

      const cam = this.cameras.main;
      cam.setBounds(0, 0, largPx, altPx);
      // Sem "atraso suave" (lerp): com lerp a câmera para entre um pixel e
      // outro e o cenário treme em relação ao personagem.
      cam.startFollow(this.jogador, true, 1, 1);
      cam.setZoom(ZOOM_CAMERA);
      cam.setRoundPixels(true);
      cam.fadeIn(250, 0, 0, 0);

      this.teclas = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,SPACE,ENTER');
      this.input.keyboard.on('keydown-E', () => this.apertouE());
      this.input.keyboard.on('keydown-SPACE', () => { if (this.conversa) this.apertouE(); });
      this.input.keyboard.on('keydown-ENTER', () => { if (this.conversa) this.apertouE(); });
      ui.dialogo.onclick = () => { if (this.conversa) this.apertouE(); };
      this.events.once('shutdown', () => { ui.dialogo.onclick = null; som.passos(null); this.fecharDialogo(); });

      // grade numerada por cima de tudo (tecla G)
      this.grade = this.add.image(0, 0, texturaDaGrade(this, b, mapa.width, mapa.height))
        .setOrigin(0, 0).setDepth(20000).setVisible(mostrarGrade);

      this.criarEfeitos(b, mapa, dados);

      mostrarFaixa(b);
      mostrarRelogio();
      this.mostrarOndeEsta(true);
    }

    // ---------- efeitos visuais ----------
    // Monta as camadas de efeito do bloco (ver `efeitosVisuais`). dados = índices dos tiles.
    criarEfeitos(b, mapa, dados) {
      const ef = this.efeitos = { objetos: [], sombras: [], nuvens: [], emissores: [], fx: [] };
      const larg = mapa.width, alt = mapa.height, W = larg * T, H = alt * T;
      const alto = new Set(PROJETAM_SOMBRA.map(idx));

      // 1) sombras projetadas: cada tile alto joga uma sombra para baixo e para a direita;
      //    a borda é borrada (sombra macia) e nada fica sombreado em cima dos próprios prédios
      const chave = 'sombras-' + b.id;
      if (!this.textures.exists(chave)) {
        const bruto = document.createElement('canvas'); bruto.width = W; bruto.height = H;
        const cb = bruto.getContext('2d'); cb.fillStyle = '#000';
        const final = document.createElement('canvas'); final.width = W; final.height = H;
        const cf = final.getContext('2d');
        dados.forEach((linha, y) => linha.forEach((t, x) => { if (alto.has(t)) cb.fillRect(x * T + T * 0.3, y * T + T * 0.3, T, T); }));
        cf.filter = 'blur(10px)'; cf.globalAlpha = 0.3; cf.drawImage(bruto, 0, 0);
        cf.filter = 'none'; cf.globalAlpha = 1; cf.globalCompositeOperation = 'destination-out';
        dados.forEach((linha, y) => linha.forEach((t, x) => { if (alto.has(t)) cf.fillRect(x * T, y * T, T, T); }));
        this.textures.addCanvas(chave, final);
      }
      ef.objetos.push(this.add.image(0, 0, chave).setOrigin(0, 0).setDepth(1.5));

      // 2) sombra embaixo de cada personagem (segue os pés)
      [this.jogador, ...this.npcs.getChildren()].forEach(s => {
        const e = this.add.ellipse(s.x, s.y + 24, 36, 12, 0x000000, 0.28).setDepth(2);
        ef.sombras.push({ s, e });
      });

      // 3) sombras de nuvens passando devagar por cima de tudo
      if (!this.textures.exists('nuvem')) {
        const cv = document.createElement('canvas'); cv.width = 480; cv.height = 300;
        const c = cv.getContext('2d');
        [[170, 150, 140], [290, 140, 120], [230, 110, 110], [330, 180, 90], [120, 180, 90]].forEach(([x, y, r]) => {
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g; c.fillRect(0, 0, 480, 300);
        });
        this.textures.addCanvas('nuvem', cv);
      }
      for (let i = 0; i < 3; i++) {
        const n = this.add.image(Phaser.Math.Between(0, W), Phaser.Math.Between(0, H), 'nuvem')
          .setScale(1.2 + Math.random() * 0.8).setAlpha(0.18).setDepth(8000);
        n.velocidade = 8 + Math.random() * 8;   // px por segundo
        ef.nuvens.push(n);
      }

      // 4) pétalas amarelas caindo do ipê (partículas do Phaser)
      if (!this.textures.exists('petala')) {
        const cv = document.createElement('canvas'); cv.width = 6; cv.height = 4;
        const c = cv.getContext('2d'); c.fillStyle = '#f6c628'; c.fillRect(0, 0, 6, 4); c.fillStyle = '#fff07a'; c.fillRect(0, 0, 3, 2);
        this.textures.addCanvas('petala', cv);
      }
      (b.arvores || []).filter(a => a.tipo === 'ipe').forEach(a => {
        const pe = { x: (a.x + 0.5) * T, y: (a.y + 0.85) * T };
        const em = this.add.particles(pe.x, pe.y - 140, 'petala', {
          emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-70, -50, 140, 70) },
          lifespan: { min: 4000, max: 7000 }, speedX: { min: -18, max: 6 }, speedY: { min: 10, max: 24 },
          rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0 }, frequency: 450, quantity: 1
        }).setDepth(pe.y + 2);
        ef.emissores.push(em);
      });

      // 5) folhas caindo das árvores (verdes e, de vez em quando, uma seca). O ipê já solta pétalas.
      ['folha', 'folha-seca'].forEach((k, i) => { if (!this.textures.exists(k)) this.textures.addCanvas(k, VilaArte.gerarFolha(i === 1)); });
      (this.copas || []).filter(cp => cp.tipo !== 'ipe').forEach(cp => {
        const grande = !!cp.tipo, [ax, ay, aw, ah] = cp.area;
        const em = this.add.particles(cp.cx, cp.cy, Math.random() < 0.25 ? 'folha-seca' : 'folha', {
          emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(ax, ay, aw, ah) },
          lifespan: grande ? { min: 3500, max: 6000 } : { min: 1800, max: 3000 },
          speedX: { min: -22, max: 6 }, speedY: { min: 14, max: 28 },
          rotate: { start: 0, end: Phaser.Math.Between(-360, 360) }, alpha: { start: 1, end: 0 },
          frequency: grande ? 900 : Phaser.Math.Between(3500, 8000), quantity: 1
        }).setDepth(cp.prof + 1);
        ef.emissores.push(em);
      });

      // 6) luz do dia: uma película colorida por cima de tudo, multiplicando as cores
      ef.luz = this.add.rectangle(0, 0, 4000, 3000, 0xffffff, 0).setOrigin(0, 0)
        .setScrollFactor(0).setDepth(9000).setBlendMode(Phaser.BlendModes.MULTIPLY);

      this.ligarEfeitos(efeitosVisuais);
    }

    // Liga ou desliga todos os efeitos (menu de pausa).
    ligarEfeitos(ligado) {
      const ef = this.efeitos;
      [...ef.objetos, ...ef.nuvens, ef.luz, ...ef.sombras.map(o => o.e)].forEach(o => o.setVisible(ligado));
      ef.emissores.forEach(em => { em.setVisible(ligado); if (ligado) em.start(); else em.stop(); });
      // acabamento de câmera (só no WebGL): cantos escurecidos e cores um pouco mais vivas
      const cam = this.cameras.main;
      if (cam.postFX) {
        cam.postFX.clear();
        if (ligado && this.game.renderer.type === Phaser.WEBGL) {
          cam.postFX.addVignette(0.5, 0.5, 0.9, 0.18);
          cam.postFX.addColorMatrix().saturate(0.18);
        }
      }
      if (ligado) this.atualizarEfeitos(0);
    }

    // A cada quadro: sombras seguem os personagens, nuvens andam, a luz acompanha a hora.
    atualizarEfeitos(delta) {
      const ef = this.efeitos;
      ef.sombras.forEach(({ s, e }) => {
        e.setPosition(s.x, s.y + 24);
        e.setVisible(s.visible);
        e.setAlpha(s.alpha);
      });
      const W = this.physics.world.bounds.width;
      ef.nuvens.forEach(n => {
        n.x += n.velocidade * delta / 1000;
        if (n.x - n.displayWidth / 2 > W) n.x = -n.displayWidth / 2;
      });
      const { cor, forca } = luzDoMomento(relogio.min);
      // multiplicar por branco não muda nada; a força mistura a cor da luz com o branco
      const mistura = cor.map(v => Math.round(255 - (255 - v) * forca));
      ef.luz.setFillStyle(Phaser.Display.Color.GetColor(...mistura.map(v => Math.max(0, Math.min(255, v)))), forca > 0 ? 1 : 0);
    }

    // Com a grade ligada, o canto mostra em que quadrado (coluna,linha) estão os pés do estudante.
    mostrarOndeEsta(forcar) {
      const p = pes(this.jogador), onde = Math.floor(p.x / T) + ',' + Math.floor(p.y / T);
      const t = this.bloco.nome + (mostrarGrade ? ' · você está em ' + onde : '');
      if (forcar || ui.hudBloco.textContent !== t) ui.hudBloco.textContent = t;
    }

    update(tempo, delta) {
      if (this.trocando) return;
      this.passarHora(delta);
      if (mostrarGrade) this.mostrarOndeEsta();
      this.moverJogador();
      this.conferirChegada();
      this.conferirAlmoco();
      this.npcs.getChildren().forEach(n => this.moverNpc(n, tempo));
      [this.jogador, ...this.npcs.getChildren()].forEach(s => s.setDepth(s.y));
      this.atualizarBalao();
      this.posicionarFala();
      this.conferirSaidas();
      this.conferirPortoes(tempo);
      this.atualizarTetos(delta);
      if (efeitosVisuais) this.atualizarEfeitos(delta);
    }

    // Avança o relógio do jogo e avisa quando chega a hora da saída.
    passarHora(delta) {
      relogio.min += Math.min(delta, 100) / 1000 * MINUTOS_POR_SEGUNDO * relogio.vel;   // trava saltos (aba escondida)
      if (!relogio.avisouSaida && podeSair()) {
        relogio.avisouSaida = true;
        if (relogio.entrou) mostrarAviso(hora(FIM_AULAS) + ' · Hora da saída!', this.portoesCorrer.length ? 'O portão dos fundos está aberto: é só sair por ele.' : 'Fale com o porteiro para sair.');
      }
      mostrarRelogio();
    }

    // Portões: marca quando o estudante entra, não deixa voltar antes da saída,
    // fecha o portão depois que ele entra e termina o dia quando ele sai depois da saída.
    conferirPortoes(tempo) {
      const ESPERA_FECHAR = 1500;
      // portões de correr: abrem na hora da saída; quem entra no vão aberto vai embora
      this.portoesCorrer.forEach(p => {
        if (!podeSair()) return;
        this.abrirPortaoCorrer(p);
        const pe = pes(this.jogador), tx = pe.x / T;
        if (relogio.entrou && tx >= p.x && tx < p.x + 2 && pe.y < (p.y + 0.6) * T) this.fimDoDia();
      });
      Object.values(this.portoes).forEach(p => {
        const pe = pes(this.jogador), y0 = p.dados.y * T;
        const passouDoMuro = pe.y < y0 - T / 2, naCalcada = pe.y > y0 + T * 3 / 4;
        if (passouDoMuro) relogio.entrou = true;
        // saiu depois do horário: acabou o dia
        if (relogio.entrou && podeSair() && naCalcada) return this.fimDoDia();
        // já entrou e ainda não é hora: o vão fica tapado mesmo com a folha aberta
        if (relogio.entrou && !podeSair() && passouDoMuro) p.trava.body.enable = true;

        // porteiro fecha o portão depois que o estudante entra (não na hora da saída)
        const n = p.porteiro;
        if (!p.aberto || p.fechando || !n || n.animando || this.ocupado || podeSair()) return;
        if (this.conversa && this.conversa.npc === n) return;
        const dentro = passouDoMuro && Math.hypot(pe.x - (p.dados.x + 1) * T, pe.y - y0) > 1.5 * T;
        if (!dentro) { p.dentroDesde = null; return; }
        p.dentroDesde = p.dentroDesde || tempo;
        if (tempo - p.dentroDesde >= ESPERA_FECHAR) this.fecharPortao(p);
      });
    }

    // O estudante saiu depois do horário: tela de "fim do dia" e o dia seguinte
    // começa já dentro da escola (bloco.inicioDentro), às INICIO_DIA.
    fimDoDia() {
      if (this.trocando) return;
      this.trocando = true;
      som.passos(null);
      this.fecharDialogo();
      this.jogador.setVelocity(0, 0);
      const b = this.bloco, cam = this.cameras.main;
      cam.fadeOut(500, 0, 0, 0);
      cam.once('camerafadeoutcomplete', () => {
        ui.carregandoTitulo.textContent = 'Fim do Dia ' + relogio.dia + ' — até amanhã, ' + nomeAluno + '!';
        ui.carregandoDica.hidden = true;
        ui.carregando.hidden = false;
        relogio.dia++;
        relogio.min = INICIO_DIA;
        relogio.entrou = true;
        relogio.avisouSaida = false;
        // NPCs voltam aos lugares de origem e os portões começam fechados
        const mem = memoria[b.id];
        if (mem) { mem.npcs = {}; mem.portoes = {}; }
        setTimeout(() => {
          ui.carregando.hidden = true;
          this.scene.restart({ bloco: b.id, chegada: b.inicioDentro || b.inicio });
        }, 3000);
      });
    }

    // O estudante está com os pés na grama? (para o som dos passos)
    pisandoNaGrama() {
      const p = pes(this.jogador), t = this.camada.getTileAtWorldXY(p.x, p.y);
      const nome = t ? VilaArte.TILES[t.index] : '';
      return /^grama|^flores$/.test(nome);
    }

    moverJogador() {
      const j = this.jogador, k = this.teclas;
      let vx = 0, vy = 0;
      const ex = entradaExtra();   // controle (gamepad) e analógico de toque
      if (!this.conversa && !this.ocupado) {
        if (k.A.isDown || k.LEFT.isDown || ex.dx < -ZONA_MORTA) vx -= 1;
        if (k.D.isDown || k.RIGHT.isDown || ex.dx > ZONA_MORTA) vx += 1;
        if (k.W.isDown || k.UP.isDown || ex.dy < -ZONA_MORTA) vy -= 1;
        if (k.S.isDown || k.DOWN.isDown || ex.dy > ZONA_MORTA) vy += 1;
      }
      const correndo = k.SHIFT.isDown || ex.correr;
      const vel = correndo ? VEL_CORRENDO : VEL_JOGADOR;
      const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(vel);
      j.setVelocity(v.x, v.y);
      som.passos(vx || vy ? (correndo ? 'correr' : this.pisandoNaGrama() ? 'grama' : 'passos') : null);
      if (vx || vy) {
        j.direcao = vx ? (vx < 0 ? 'esquerda' : 'direita') : (vy < 0 ? 'cima' : 'baixo');
        j.anims.play('jogador-andar-' + j.direcao, true);
        j.anims.timeScale = vel / VEL_JOGADOR;
      } else {
        j.anims.stop();
        j.setFrame(quadroParado(j.direcao));
      }
    }

    // NPC: fica parado um tempo, escolhe uma direção, anda um pouco, para de novo.
    // Se já se afastou demais de casa (raio, em tiles), tende a voltar.
    moverNpc(n, tempo) {
      const ia = n.ia;
      if (n.animando) return;   // está numa cena (ex.: abrindo o portão)
      if (n.dados.porta && tempo > n.proximaPorta && n !== (this.conversa && this.conversa.npc) && n !== this.npcDaAula) {
        if (this.entrarNaPorta(n)) return;
      }
      // NPC com `visitas`: de tempos em tempos vai até outro desses lugares
      if (n.dados.visitas && n !== (this.conversa && this.conversa.npc) && n !== this.npcDaAula) {
        if (n.proximaVisita === undefined) n.proximaVisita = tempo + Phaser.Math.Between(4000, 10000);
        if (tempo > n.proximaVisita) return this.irVisitar(n);
      }
      // NPC "fixo" (ex.: o porteiro) fica no posto; só se vira para conversar.
      if (n.dados.fixo || n === (this.conversa && this.conversa.npc) || n === this.npcDaAula) {
        n.setVelocity(0, 0); n.anims.stop(); n.setFrame(quadroParado(n.direcao));
        return;
      }
      const bloqueado = n.body.blocked.left || n.body.blocked.right || n.body.blocked.up || n.body.blocked.down ||
        n.body.touching.left || n.body.touching.right || n.body.touching.up || n.body.touching.down;
      if (ia.estado === 'andando' && (tempo > ia.ate || bloqueado)) {
        ia.estado = 'parado';
        ia.ate = tempo + Phaser.Math.Between(800, 2800);
      } else if (ia.estado === 'parado' && tempo > ia.ate) {
        const raio = (n.dados.raio || 6) * T;
        const dx = n.casa.x - n.x, dy = n.casa.y - n.y;
        const igual = this.igualPerto(n, 4 * T);
        n.direcao = igual && Math.random() < 0.85
          ? direcaoPara(n.x - igual.x, n.y - igual.y)                 // se afasta do NPC igual a ele
          : Math.hypot(dx, dy) > raio && Math.random() < 0.8
            ? direcaoPara(dx, dy)
            : Phaser.Utils.Array.GetRandom(['baixo', 'cima', 'esquerda', 'direita']);
        ia.estado = 'andando';
        ia.ate = tempo + Phaser.Math.Between(400, 1500);
      }
      if (ia.estado === 'andando') {
        const [x, y] = VETOR[n.direcao];
        n.setVelocity(x * VEL_NPC, y * VEL_NPC);
        n.anims.play('npc-' + n.dados.id + '-andar-' + n.direcao, true);
        n.anims.timeScale = 0.7;
      } else {
        n.setVelocity(0, 0);
        n.anims.stop();
        n.setFrame(quadroParado(n.direcao));
      }
    }

    // ---------- caminhos pelo mapa (quadrado a quadrado, desviando do que bloqueia) ----------
    livre(x, y) {
      const t = this.camada.getTileAt(x, y);
      return !!t && !t.collides;
    }
    // livre e sem nada em cima (mesa, poste, tronco...): bom para um NPC ficar parado
    livreDeVerdade(x, y) {
      return this.livre(x, y) && this.custoPasso((x + 0.5) * T, (y + 0.5) * T, (x + 0.5) * T, (y + 0.5) * T, 22) === 0;
    }
    // Quanto "custa" andar em linha reta de (ax, ay) até (bx, by) (pés, em pixels): soma dos
    // obstáculos que o corpo (meia largura `r`) encosta no trajeto; Infinity = bloqueado.
    custoPasso(ax, ay, bx, by, r = 12) {
      const x0 = Math.min(ax, bx) - r, x1 = Math.max(ax, bx) + r, y0 = Math.min(ay, by) - r, y1 = Math.max(ay, by) + r;
      let custo = 0;
      for (const o of this.obstaculosCaminho || []) {
        if (o.x + o.w / 2 <= x0 || o.x - o.w / 2 >= x1 || o.y + o.h / 2 <= y0 || o.y - o.h / 2 >= y1) continue;
        custo += o.custo;
      }
      return custo;
    }
    // O quadrado livre mais perto de (x, y) (ele mesmo, se já for livre).
    quadradoLivre(x, y) {
      const w = this.camada.layer.width, h = this.camada.layer.height;
      x = Phaser.Math.Clamp(Math.round(x), 0, w - 1); y = Phaser.Math.Clamp(Math.round(y), 0, h - 1);
      if (this.livreDeVerdade(x, y)) return [x, y];
      const visto = new Set([x + ',' + y]), fila = [[x, y]];
      while (fila.length) {
        const [a, b] = fila.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = a + dx, ny = b + dy, k = nx + ',' + ny;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || visto.has(k)) continue;
          if (this.livreDeVerdade(nx, ny)) return [nx, ny];
          visto.add(k); fila.push([nx, ny]);
        }
      }
      return [x, y];
    }
    // NPCs com o mesmo desenho (o original e as cópias)
    static desenho(n) { return n.dados.sprite || n.dados.id; }
    igualPerto(n, dist) {
      let achou = null, menor = dist;
      this.npcs.getChildren().forEach(o => {
        if (o === n || Mundo.desenho(o) !== Mundo.desenho(n) || !o.visible) return;
        const d = Math.hypot(o.x - n.x, o.y - n.y);
        if (d < menor) { menor = d; achou = o; }
      });
      return achou;
    }
    // Casa de uma cópia: um quadrado livre, alcançável a partir de onde o original mora,
    // o mais longe possível das casas dos NPCs com o mesmo desenho.
    casaLongeDosIguais(d) {
      const iguais = this.casasPorSprite[d.sprite] || [];
      const [x0, y0] = this.quadradoLivre(d.x, d.y);
      const w = this.camada.layer.width, h = this.camada.layer.height;
      const visto = new Set([x0 + ',' + y0]), fila = [[x0, y0]], livres = [];
      (this.bloco.portoes || []).forEach(p => { visto.add(p.x + ',' + p.y); visto.add((p.x + 1) + ',' + p.y); });   // não sai pelo portão
      while (fila.length) {
        const [a, b] = fila.shift();
        livres.push([a, b]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = a + dx, ny = b + dy, k = nx + ',' + ny;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || visto.has(k) || !this.livre(nx, ny)) continue;
          visto.add(k); fila.push([nx, ny]);
        }
      }
      // sorteia entre os lugares a 10+ quadrados dos iguais e a 4+ de qualquer outro NPC;
      // se não houver, fica com o mais longe dos iguais
      const todas = Object.values(this.casasPorSprite).flat();
      const dist = (lista, a, b) => Math.min(...lista.map(([c, e]) => Math.hypot(a - c, b - e)), 99);
      const bons = livres.filter(([a, b]) => this.livreDeVerdade(a, b) && dist(iguais, a, b) >= 10 && dist(todas, a, b) >= 4);
      if (bons.length) return Phaser.Utils.Array.GetRandom(bons);
      let melhor = [x0, y0], maior = -1;
      livres.forEach(([a, b]) => { const p = dist(iguais, a, b); if (p > maior) { maior = p; melhor = [a, b]; } });
      return melhor;
    }

    // Melhor caminho (lista de quadrados) de (x0, y0) até (x1, y1): só por quadrados livres,
    // sem atravessar obstáculos (troncos, postes, corrimão, bancos) e evitando as mesas.
    caminho(x0, y0, x1, y1) {
      const w = this.camada.layer.width, h = this.camada.layer.height, fim = x1 + ',' + y1;
      const dist = { [x0 + ',' + y0]: 0 }, de = { [x0 + ',' + y0]: null }, aberto = [[0, x0, y0]], feito = new Set();
      const centro = (x, y) => [(x + 0.5) * T, (y + 0.5) * T];
      while (aberto.length) {
        let m = 0;
        for (let i = 1; i < aberto.length; i++) if (aberto[i][0] < aberto[m][0]) m = i;
        const [d, a, b] = aberto.splice(m, 1)[0], k0 = a + ',' + b;
        if (feito.has(k0)) continue;
        feito.add(k0);
        if (k0 === fim) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = a + dx, ny = b + dy, k = nx + ',' + ny;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || feito.has(k)) continue;
          if (!this.livre(nx, ny) && k !== fim) continue;
          const extra = this.custoPasso(...centro(a, b), ...centro(nx, ny));
          if (extra === Infinity && k !== fim) continue;
          const nd = d + 1 + (extra === Infinity ? 50 : extra);
          if (nd < (dist[k] ?? Infinity)) { dist[k] = nd; de[k] = k0; aberto.push([nd, nx, ny]); }
        }
      }
      if (!(fim in de)) return null;
      const lista = [];
      for (let k = fim; k; k = de[k]) lista.unshift(k.split(',').map(Number));
      return lista;
    }
    // Leva o NPC andando (animação de passos, sem física) até (x, y) em pixels, pelo caminho.
    andarPeloCaminho(n, x, y, pronto, rapidez = 1) {
      this.tweens.killTweensOf(n);
      const p = pes(n), alvoPe = { x, y: y + T / 4 };
      const lista = this.caminho(Math.floor(p.x / T), Math.floor(p.y / T), Math.floor(alvoPe.x / T), Math.floor(alvoPe.y / T));
      const pontos = (lista || []).slice(1, -1).map(([a, b]) => ({ x: (a + 0.5) * T, y: b * T + T / 4 }));
      // tira os pontos do meio das retas (anda em linha até a próxima curva)
      const retos = pontos.filter((q, i) => {
        const a = i ? pontos[i - 1] : n, b = pontos[i + 1] || { x, y };
        return !((a.x === q.x && q.x === b.x) || (a.y === q.y && q.y === b.y));
      });
      retos.push({ x, y });
      n.movendo = true;
      const proximo = () => {
        const q = retos.shift();
        if (!q) { n.movendo = false; n.anims.stop(); n.setFrame(quadroParado(n.direcao)); return pronto && pronto(); }
        const dx = q.x - n.x, dy = q.y - n.y, d = Math.hypot(dx, dy);
        if (d < 1) return proximo();
        n.direcao = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'esquerda' : 'direita') : (dy < 0 ? 'cima' : 'baixo');
        n.anims.play('npc-' + n.dados.id + '-andar-' + n.direcao, true);
        n.anims.timeScale = 0.8;
        this.tweens.add({ targets: n, x: q.x, y: q.y, duration: d / 160 * 1000 / rapidez, onComplete: proximo });
      };
      proximo();
    }

    // Vai andando (pelo caminho) até o próximo lugar de `visitas` e passa a passear lá.
    irVisitar(n) {
      const lista = n.dados.visitas;
      n.visita = ((n.visita ?? -1) + 1) % lista.length;
      const v = lista[n.visita], alvo = { x: (v.x + 0.5) * T, y: v.y * T + T / 4 };
      n.animando = true; n.visitando = true; n.setVelocity(0, 0); n.body.enable = false;
      this.andarPeloCaminho(n, alvo.x, alvo.y, () => {
        n.visitando = false;
        n.casa = alvo;
        n.body.enable = true; n.body.reset(n.x, n.y);
        n.animando = false;
        n.ia.estado = 'parado'; n.ia.ate = this.time.now + 1500;
        n.proximaVisita = this.time.now + Phaser.Math.Between(15000, 30000);
        if (n.dados.porta) n.proximaPorta = this.time.now + Phaser.Math.Between(1500, 5000);   // chegou perto da porta: logo entra
      });
    }

    // ---------- almoço: fila no balcão, mesas do refeitório e pias (bloco.almoco) ----------
    // Os tempos (intervalo da fila, comer, lavar) são em segundos com o relógio em 1x; com
    // o tempo acelerado (tecla T) tudo fica mais rápido junto, para caber no mesmo horário.
    segundosAlmoco(s) { return s * 1000 / (relogio.vel || 1); }
    conferirAlmoco() {
      const A = this.bloco.almoco;
      if (!A) return;
      const min = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
      const ini = min(A.inicio), fim = min(A.fim);
      if (!this.almoco) {
        if (relogio.min >= ini && relogio.min < fim && relogio.almocoDia !== relogio.dia) this.iniciarAlmoco();
        return;
      }
      if (relogio.min >= fim) return this.encerrarAlmoco();   // passou do horário: todo mundo volta a passear
      // quem estava ocupado no começo (ex.: dentro de uma sala) entra no fim da fila quando ficar livre
      // (até 15 minutos antes do fim, para dar tempo de comer e lavar o prato)
      if (relogio.min < fim - 15) this.npcs.getChildren().forEach(n => {
        if (this.almoco.todos.includes(n) || n.dados.fixo || n.dados.abre || n.animando || !n.visible) return;
        if (this.conversa && this.conversa.npc === n) return;
        this.almoco.todos.push(n); this.almoco.fila.push(n);
        this.irParaFila(n);
      });
    }
    andarNoAlmoco(n, x, y, pronto) { this.andarPeloCaminho(n, x, y, pronto, relogio.vel || 1); }
    irParaFila(n) {
      if (n.visitando) { this.tweens.killTweensOf(n); n.visitando = false; n.proximaVisita = this.time.now + 20000; }   // estava indo para outro lugar
      n.animando = true; n.setVelocity(0, 0); n.body.enable = false; n.estadoAlmoco = 'indo';
      const alvo = this.lugarNaFila(this.almoco.fila.indexOf(n));
      this.andarNoAlmoco(n, alvo.x, alvo.y, () => { n.estadoAlmoco = 'fila'; this.acertarNaFila(n); });
    }
    lugarNaFila(i) {
      const A = this.bloco.almoco, [dx, dy] = VETOR[A.direcao || 'direita'], passo = 0.8;
      return { x: (A.fila.x + 0.5 + dx * i * passo) * T, y: (A.fila.y + dy * i * passo) * T + T / 4 };
    }
    iniciarAlmoco() {
      const A = this.bloco.almoco;
      relogio.almocoDia = relogio.dia;
      if (this.conversa) this.fecharDialogo();
      const cabeca = this.lugarNaFila(0);
      const perto = this.npcs.getChildren()
        .filter(n => !n.dados.fixo && !n.dados.abre && (!n.animando || n.visitando) && n.visible)
        .sort((a, b) => Math.hypot(a.x - cabeca.x, a.y - cabeca.y) - Math.hypot(b.x - cabeca.x, b.y - cabeca.y));
      // embaralha o mínimo para dois NPCs iguais não ficarem um atrás do outro na fila
      const fila = [];
      while (perto.length) {
        const ant = fila[fila.length - 1];
        let i = perto.findIndex(n => !ant || Mundo.desenho(n) !== Mundo.desenho(ant));
        if (i < 0) i = 0;
        fila.push(perto.splice(i, 1)[0]);
      }
      // cadeiras: duas por mesa de plástico (uma de cada lado do tampo), as mais perto da fila primeiro
      const assentos = [];
      this.camada.forEachTile(t => {
        if (t.index !== VilaArte.TILES.indexOf('mesaPlastico')) return;
        assentos.push({ x: t.pixelX + 12, y: t.pixelY + 24, olhar: 'direita' }, { x: t.pixelX + T - 12, y: t.pixelY + 24, olhar: 'esquerda' });
      });
      assentos.sort((a, b) => Math.hypot(a.x - cabeca.x, a.y - cabeca.y) - Math.hypot(b.x - cabeca.x, b.y - cabeca.y));
      const pias = (A.pias || []).map(p => ({ x: (p.x + 0.5) * T, y: p.y * T + T / 4, quem: null }));
      this.almoco = { fila, assentos, todos: [...fila], espera: [], pias, timers: [] };
      fila.forEach(n => this.irParaFila(n));
      this.agendarFila();
    }
    // a cada "intervalo" segundos, o da ponta da fila vai se sentar
    agendarFila() {
      const al = this.almoco;
      if (!al) return;
      al.timerFila = this.time.delayedCall(this.segundosAlmoco(this.bloco.almoco.intervalo || 3), () => {
        if (this.almoco !== al) return;
        this.proximoDaFila();
        this.agendarFila();
      });
    }
    // anda até o lugar dele na fila (se a fila andou) e olha para o balcão
    acertarNaFila(n) {
      const alvo = this.lugarNaFila(this.almoco.fila.indexOf(n));
      this.andarNoAlmoco(n, alvo.x, alvo.y, () => { n.direcao = this.bloco.almoco.olhar || 'esquerda'; n.setFrame(quadroParado(n.direcao)); });
    }
    proximoDaFila() {
      const al = this.almoco, n = al.fila[0];
      if (!n) return;   // fila vazia (alguém ainda pode chegar)
      if (n.estadoAlmoco !== 'fila' || n.movendo) return;   // ainda chegando na ponta
      al.fila.shift();
      const a = al.assentos.shift();
      n.estadoAlmoco = 'sentando';
      const comer = () => {
        // come um tempo e depois vai lavar o prato
        al.timers.push(this.time.delayedCall(this.segundosAlmoco(this.bloco.almoco.comer || 20), () => {
          if (this.almoco !== al) return;
          n.estadoAlmoco = 'esperandoPia';
          al.espera.push(n);
          this.chamarParaPia();
        }));
      };
      if (a) this.andarNoAlmoco(n, a.x, a.y, () => {
        n.direcao = a.olhar; n.setFrame(quadroParado(a.olhar));
        n.setCrop(0, 0, T, T * 0.75);   // as pernas ficam escondidas: parece sentado na cadeira
        n.estadoAlmoco = 'sentado';
        comer();
      });
      else comer();   // sem cadeira livre: come em pé, onde está
      al.fila.forEach(o => { if (o.estadoAlmoco === 'fila') this.acertarNaFila(o); });   // um passo à frente
    }
    // Quem terminou de comer entra numa fila em pé ao lado das pias ("filaPia", até
    // FILA_PIA_MAX pessoas; o resto espera sentado). Pia livre: vai o primeiro da fila
    // (2 iguais não lavam juntos), fica "lavar" segundos olhando para cima e volta a passear.
    chamarParaPia() {
      const al = this.almoco, A = this.bloco.almoco;
      if (!al) return;
      if (!al.pias.length) { al.espera.splice(0).forEach(n => this.liberarDoAlmoco(n)); return this.verSeAcabou(); }
      al.linha = al.linha || [];
      // 1) pias livres: vai alguém da fila de espera em pé (ou, se ela estiver vazia, quem terminou de comer)
      al.pias.forEach(p => {
        if (p.quem) return;
        const outros = al.pias.filter(q => q.quem).map(q => Mundo.desenho(q.quem));
        const de = al.linha.length ? al.linha : al.espera;
        if (!de.length) return;
        let i = de.findIndex(o => !outros.includes(Mundo.desenho(o)));
        if (i < 0) i = 0;
        const n = de.splice(i, 1)[0];
        p.quem = n;
        n.setCrop();                                           // (se estava sentado) levanta
        n.estadoAlmoco = 'lavando';
        this.andarNoAlmoco(n, p.x, p.y, () => {
          n.direcao = 'cima'; n.setFrame(quadroParado('cima'));   // de frente para a pia
          al.timers.push(this.time.delayedCall(this.segundosAlmoco(A.lavar || 5), () => {
            if (this.almoco !== al) return;
            p.quem = null;
            this.liberarDoAlmoco(n);
            this.chamarParaPia();
          }));
        });
      });
      // 2) quem terminou de comer vai para a fila em pé, enquanto couber
      while (al.linha.length < FILA_PIA_MAX && al.espera.length) {
        const n = al.espera.shift();
        n.setCrop();
        n.estadoAlmoco = 'naFilaDaPia';
        al.linha.push(n);
      }
      // 3) a fila em pé anda (cada um vai para o seu lugar e olha para as pias)
      const F = A.filaPia || { x: al.pias[0].x / T - 1.5, y: al.pias[0].y / T, direcao: 'esquerda' };
      const [dx, dy] = VETOR[F.direcao || 'esquerda'];
      al.linha.forEach((n, i) => {
        const x = (F.x + 0.5 + dx * i * 0.8) * T, y = (F.y + dy * i * 0.8) * T + T / 4;
        if (n.alvoLinha === x + ',' + y) return;
        n.alvoLinha = x + ',' + y;
        this.andarNoAlmoco(n, x, y, () => { n.direcao = VETOR_OPOSTO[F.direcao || 'esquerda']; n.setFrame(quadroParado(n.direcao)); });
      });
      this.verSeAcabou();
    }
    // todo mundo comeu e lavou: acabou o almoço
    verSeAcabou() {
      const al = this.almoco;
      if (al && !al.fila.length && !al.espera.length && !(al.linha && al.linha.length) && al.pias.every(p => !p.quem) && al.todos.every(n => !n.estadoAlmoco)) this.encerrarAlmoco();
    }
    encerrarAlmoco() {
      const al = this.almoco;
      if (!al) return;
      this.almoco = null;
      if (al.timerFila) al.timerFila.remove();
      al.timers.forEach(t => t.remove());
      al.todos.forEach(n => { if (n.estadoAlmoco) this.liberarDoAlmoco(n); });
    }
    // volta a passear pela escola
    liberarDoAlmoco(n) {
      this.tweens.killTweensOf(n);
      n.setCrop(); n.movendo = false; n.estadoAlmoco = null; n.alvoLinha = null;
      n.body.enable = true; n.body.reset(n.x, n.y);
      n.animando = false;
      n.ia.estado = 'parado'; n.ia.ate = this.time.now + Phaser.Math.Between(300, 2500);
    }

    // NPC com `aoChegar: [fala, ...]`: fala sozinho quando o estudante chega perto.
    // Só fala de novo depois que o estudante se afasta e volta.
    conferirChegada() {
      const p = pes(this.jogador);
      this.npcs.getChildren().forEach(n => {
        if (!n.dados.aoChegar) return;
        const q = pes(n), d = Math.hypot(q.x - p.x, q.y - p.y), alcance = n.dados.alcance || DIST_CONVERSA;
        if (d > alcance * 1.5) n.avisou = false;
        else if (d < alcance && !n.avisou && !n.animando && !this.conversa && !this.ocupado && !this.trocando) {
          n.avisou = true;
          this.abrirDialogo(n, n.dados.aoChegar);
        }
      });
    }

    // Teto fica quase transparente enquanto qualquer parte do estudante está embaixo dele.
    atualizarTetos(delta) {
      const j = this.jogador.getBounds();
      this.tetos.forEach(t => {
        const embaixo = j.right > t.x1 && j.left < t.x2 && j.bottom > t.y1 && j.top < t.y2;
        const alvo = embaixo ? t.transparente : 1, passo = Math.min(1, delta / 150);
        t.img.setAlpha(t.img.alpha + (alvo - t.img.alpha) * passo);
      });
    }

    npcPerto() {
      const p = pes(this.jogador);
      // `alcance` (px) deixa falar de mais longe — o porteiro fala por trás do portão.
      let melhor = null, menor = Infinity;
      this.npcs.getChildren().forEach(n => {
        if (n.animando) return;   // ocupado numa cena (ex.: fechando o portão)
        const q = pes(n), d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < (n.dados.alcance || DIST_CONVERSA) && d < menor) { menor = d; melhor = n; }
      });
      return melhor;
    }

    atualizarBalao() {
      const n = this.conversa || this.ocupado ? null : this.npcPerto();
      const mesa = !n && !this.conversa && !this.ocupado ? this.mesaPerto() : null;
      this.balao.setVisible(!!(n || mesa));
      if (n) this.balao.setPosition(n.x, n.y - 36);
      else if (mesa) this.balao.setPosition(mesa.x, mesa.y - 20);
    }
    mesaPerto() {
      const p = pes(this.jogador);
      const perto = (this.mesasPingPong || []).filter(m => Math.abs(p.x - m.x) < T * 1.6 && Math.abs(p.y - m.y) < T * 1.1);
      const mesa = perto.sort((a, b) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y))[0];
      if (mesa) return mesa;
      // dentro da quadra: o balão fica em cima do estudante
      const q = (this.quadrasJogo || []).find(q => p.x > q.x1 && p.x < q.x2 && p.y > q.y1 && p.y < q.y2);
      return q ? { quadra: true, x: this.jogador.x, y: this.jogador.y - 16 } : null;
    }
    // Na quadra: escolhe o jogo e joga contra um aluno NPC (como nas mesas).
    async escolherJogoQuadra(lugar) {
      this.ocupado = true;
      this.jogador.setVelocity(0, 0); this.jogador.anims.stop();
      som.passos(null);
      const i = await mostrarMenu({ titulo: 'Quadra', texto: 'Bora jogar? Escolha o jogo.', opcoes: ['⚽ Futsal', '🏀 Basquete', 'Agora não'], cancelar: 2 });
      this.input.keyboard.resetKeys();
      this.ocupado = false;
      if (i === 0) this.jogarPingPong({ ...lugar, jogo: 'Futsal', nome: 'Futsal' });
      else if (i === 1) this.jogarPingPong({ ...lugar, jogo: 'Basquete', nome: 'Basquete' });
    }
    // Começa o mini jogo da mesa (pingue-pongue ou pebolim) contra um aluno NPC
    // (o mais perto que estiver livre).
    jogarPingPong(mesa) {
      const livres = this.npcs.getChildren().filter(n => /^alunoNpc/.test(n.dados.sprite || n.dados.id) && n.visible && !n.animando);
      livres.sort((a, b) => Math.hypot(a.x - mesa.x, a.y - mesa.y) - Math.hypot(b.x - mesa.x, b.y - mesa.y));
      const op = livres[0] || this.npcs.getChildren().find(n => !n.dados.fixo) || this.npcs.getChildren()[0];
      const oponente = { textura: op.texture.key, nome: nomeDe(op.dados) };
      this.ocupado = true;
      this.jogador.setVelocity(0, 0); this.jogador.anims.stop();
      som.passos(null);
      this.scene.pause();
      this.scene.launch(mesa.jogo || 'PingPong', { oponente, aoFim: r => {
        this.scene.resume();
        this.input.keyboard.resetKeys();
        this.ocupado = false;
        if (r.eu || r.ele) mostrarAviso((mesa.nome || 'Pingue-pongue') + ': você ' + r.eu + ' x ' + r.ele + ' ' + oponente.nome,
          r.terminou ? (r.eu > r.ele ? 'Mandou bem!' : r.eu === r.ele ? 'Empatou!' : 'Na próxima você ganha!') : 'Partida interrompida');
      } });
    }

    // ---------- diálogo ----------
    apertouE() {
      if (this.trocando || this.ocupado) return;
      if (this.conversa) return this.avancarDialogo();
      const n = this.npcPerto();
      if (!n) {
        const mesa = this.mesaPerto();
        if (mesa && mesa.quadra) this.escolherJogoQuadra(mesa);
        else if (mesa) this.jogarPingPong(mesa);
        return;
      }
      // Quem cuida de um portão fechado: fala `antesDeAbrir`, vai até o
      // portão, abre com as mãos e, de volta ao posto, fala `depoisDeAbrir`.
      // De dentro da escola, só abre a partir da hora da saída (com `antesDeSair`
      // e `depoisDeSair`); antes disso, conversa normalmente.
      const portao = n.dados.abre && this.portoes[n.dados.abre];
      const dentro = portao && pes(this.jogador).y < portao.dados.y * T;
      if (portao && !portao.aberto && !portao.fechando && (!dentro || podeSair())) {
        const antes = dentro ? n.dados.antesDeSair : n.dados.antesDeAbrir;
        const depois = dentro ? n.dados.depoisDeSair : n.dados.depoisDeAbrir;
        this.abrirDialogo(n, antes || [], () =>
          this.abrirPortao(portao, n, () => this.abrirDialogo(n, depois || [])));
      } else this.abrirDialogo(n, null, n.dados.aulas ? () => this.abrirAulas(n) : undefined);
    }

    // ---------- aulas e perguntas (NPC com `aulas: true`) ----------
    // Usa conteudo/conteudos_<série>ano/<série>-ano-completo.json:
    // escolhe a matéria, lê as aulas e responde às questões.
    async abrirAulas(n) {
      if (this.trocando) return;
      this.ocupado = true;
      this.npcDaAula = n;
      this.jogador.setVelocity(0, 0);
      som.passos(null);
      const mem = memoria.aulas = memoria.aulas || {};
      const quem = nomeDe(n.dados);
      try {
        if (!serie) await escolherSerie(false);
        const dados = await carregarConteudo(serie);
        if (!dados) {
          await mostrarMenu({ titulo: quem, opcoes: ['OK'],
            texto: serie ? 'Não consegui abrir as aulas do ' + nomeSerie(serie) + '. Abra o jogo por um servidor (npx serve .).'
              : 'Escolha a sua série (ESC → Série) para estudar comigo.' });
          return;
        }
        let quer = await mostrarMenu({ titulo: quem, texto: 'Quer estudar uma matéria do ' + nomeSerie(serie) + ' comigo?', opcoes: ['Quero!', 'Agora não'] });
        if (quer === 0) som.musica(true, 'missao');   // música de missão durante as aulas
        while (quer === 0 && !this.trocando) {
          const materias = dados.materias.filter(m => (m.conteudos || []).length || (m.questoes || []).length);
          const opcoes = materias.map(m => {
            const p = mem[serie + '|' + m.nome];
            return m.nome + (p ? '  ✔ ' + p.acertos + '/' + p.total : '');
          });
          const i = await mostrarMenu({ titulo: 'Aulas do ' + nomeSerie(serie), texto: 'Escolha a matéria:', opcoes: [...opcoes, 'Sair'] });
          if (i < 0 || i === materias.length) break;
          const fim = await this.estudar(materias[i], mem);
          if (fim !== 0) break;
        }
      } finally {
        som.parar('errou');
        som.musica(false, 'missao');
        this.npcDaAula = null;
        this.ocupado = false;
        n.ia.estado = 'parado';
        n.ia.ate = this.time.now + 1500;
      }
    }

    // Uma matéria: as aulas, uma por tela, e depois as perguntas.
    // Devolve 0 para voltar à lista de matérias, outro número para sair.
    async estudar(m, mem) {
      const aulas = (m.conteudos || []).filter(c => c && c.aula);
      for (let k = 0; k < aulas.length; k++) {
        const ultima = k === aulas.length - 1;
        const r = await mostrarMenu({ titulo: m.nome + ' · ' + (aulas[k].titulo || 'Aula ' + (k + 1)), texto: aulas[k].aula,
          opcoes: [ultima ? 'Ir para as perguntas ▶' : 'Próximo ▶'] });
        if (r < 0) return 0;
      }
      const questoes = (m.questoes || []).filter(q => q && q.pergunta && Array.isArray(q.alternativas) && q.alternativas.length);
      if (!questoes.length) return 0;
      let acertos = 0;
      for (let k = 0; k < questoes.length; k++) {
        const q = questoes[k];
        const r = await mostrarMenu({ titulo: m.nome + ' · Pergunta ' + (k + 1) + ' de ' + questoes.length, texto: q.pergunta,
          opcoes: q.alternativas.map(a => a.id + ') ' + a.texto) });
        if (r < 0) return 0;
        const certa = q.alternativas.find(a => a.id === q.resposta_correta);
        const acertou = q.alternativas[r].id === q.resposta_correta;
        if (acertou) acertos++;
        else { som.segurar('missao', true); som.tocar('errou'); }   // a música para e toca a vinheta de erro
        await mostrarMenu({
          titulo: acertou ? '✔ Certo!' : '✘ Não foi dessa vez',
          texto: (acertou || !certa ? '' : 'A resposta é ' + certa.id + ') ' + certa.texto + '.\n\n') + (q.explicacao || ''),
          opcoes: ['Continuar']
        });
        if (!acertou) { som.parar('errou'); som.segurar('missao', false); }
      }
      const chave = serie + '|' + m.nome, antes = mem[chave];
      if (!antes || acertos > antes.acertos) mem[chave] = { acertos, total: questoes.length };
      return mostrarMenu({
        titulo: m.nome + ': ' + acertos + ' de ' + questoes.length,
        texto: acertos === questoes.length ? 'Gabaritou, ' + nomeAluno + '! Mandou muito bem.'
          : acertos ? 'Bom trabalho! Dá para tentar de novo quando quiser.' : 'Releia as aulas e tente outra vez. Errar faz parte!',
        opcoes: ['Escolher outra matéria', 'Sair']
      });
    }

    // Anda até (x, y) em linha reta: primeiro na vertical, depois na horizontal.
    andarAte(n, x, y, pronto) {
      const passos = [];
      if (Math.round(n.y) !== Math.round(y)) passos.push({ y, dir: y < n.y ? 'cima' : 'baixo', d: Math.abs(y - n.y) });
      if (Math.round(n.x) !== Math.round(x)) passos.push({ x, dir: x < n.x ? 'esquerda' : 'direita', d: Math.abs(x - n.x) });
      const proximo = () => {
        const p = passos.shift();
        if (!p) { n.anims.stop(); n.setFrame(quadroParado(n.direcao)); return pronto(); }
        n.direcao = p.dir;
        n.anims.play('npc-' + n.dados.id + '-andar-' + p.dir, true);
        n.anims.timeScale = 0.8;
        const alvo = p.x !== undefined ? { x: p.x } : { y: p.y };
        this.tweens.add({ targets: n, ...alvo, duration: p.d / 160 * 1000, onComplete: proximo });
      };
      proximo();
    }

    // Liga/desliga as barreiras e acerta a profundidade da folha da direita conforme o portão.
    ajustarPortao(portao) {
      const y0 = portao.dados.y * T;
      portao.trava.body.enable = !portao.aberto;
      portao.aberta.body.enable = portao.aberto;
      // fechada fica na linha do muro; aberta avança pela calçada
      portao.movel.setDepth(portao.aberto ? y0 + 2 * T : y0 + T * 3 / 4);
    }

    // O porteiro vai até o meio do portão (por dentro), destrava e empurra a
    // folha da direita, que gira para fora; depois volta ao posto.
    // Portão de correr: a folha (os 2 quadrados) desliza para a esquerda por cima
    // do muro e o vão vira chão (trilho). `ja` = já aberto, sem animação.
    abrirPortaoCorrer(p, ja) {
      if (p.aberto) return;
      p.aberto = true;
      const tex = this.textures.get('tiles');
      ['E', 'D'].forEach(l => { if (!tex.has('portaoCorrer' + l)) tex.add('portaoCorrer' + l, 0, idx('portaoCorrer' + l) * T, 0, T, T); });
      const x0 = p.x * T, y0 = p.y * T;
      const folha = this.add.container(x0, y0, [
        this.add.image(0, 0, 'tiles', 'portaoCorrerE').setOrigin(0, 0),
        this.add.image(T, 0, 'tiles', 'portaoCorrerD').setOrigin(0, 0)
      ]).setDepth(y0 + T * 3 / 4);
      this.camada.putTileAt(idx('trilho'), p.x, p.y);
      this.camada.putTileAt(idx('trilho'), p.x + 1, p.y);
      if (ja) { folha.x = x0 - 2 * T; return; }
      if (Math.hypot(this.jogador.x - x0 - T, this.jogador.y - y0) < 12 * T) som.tocar('portao');
      this.tweens.add({ targets: folha, x: x0 - 2 * T, duration: 2500, ease: 'Sine.easeInOut' });
    }

    abrirPortao(portao, n, pronto) {
      this.ocupado = true;
      this.jogador.setVelocity(0, 0);
      n.animando = true;
      n.setVelocity(0, 0);
      n.body.enable = false;
      const posto = { x: n.x, y: n.y };
      const meio = { x: (portao.dados.x + 1) * T, y: portao.dados.y * T - T / 4 };   // logo atrás do trinco
      this.andarAte(n, meio.x, meio.y, () => {
        n.direcao = 'baixo'; n.setFrame(quadroParado('baixo'));
        this.time.delayedCall(350, () => {           // destrava...
          this.cameras.main.shake(80, 0.0015);
          n.anims.play('npc-' + n.dados.id + '-andar-baixo', true);
          n.anims.timeScale = 0.5;
          // ...e empurra: o porteiro dá um passo para a frente e a folha da direita gira para fora
          this.tweens.add({ targets: n, y: '+=' + T / 4, duration: 500, yoyo: true, hold: 500, ease: 'Sine.easeInOut' });
          portao.movel.setDepth(portao.dados.y * T + T);
          som.tocar('portao');
          const giro = { q: 0 };
          this.tweens.add({ targets: giro, q: VilaArte.QUADROS_PORTAO - 1, duration: 1200, ease: 'Sine.easeOut',
            onUpdate: () => portao.movel.setFrame(Math.round(giro.q)),
            onComplete: () => {
              portao.aberto = true;
              memoria[this.bloco.id].portoes[portao.dados.id] = true;
              this.ajustarPortao(portao);
              n.anims.stop(); n.setFrame(quadroParado('baixo'));
              this.time.delayedCall(500, () => this.andarAte(n, posto.x, posto.y, () => {
                n.body.reset(n.x, n.y);
                n.body.enable = true;
                n.animando = false;
                this.ocupado = false;
                pronto();
              }));
            } });
        });
      });
    }

    // Depois que o estudante entra: o porteiro vai até o meio do portão, puxa a
    // folha da direita de volta, tranca e volta ao posto. O estudante continua
    // andando enquanto isso (só o porteiro fica ocupado).
    fecharPortao(portao) {
      const n = portao.porteiro;
      portao.fechando = true;
      n.animando = true;
      n.setVelocity(0, 0);
      n.body.enable = false;
      if (this.conversa && this.conversa.npc === n) this.fecharDialogo();
      const posto = { x: n.x, y: n.y };
      const meio = { x: (portao.dados.x + 1) * T, y: portao.dados.y * T - T / 4 };
      this.andarAte(n, meio.x, meio.y, () => {
        n.direcao = 'baixo'; n.setFrame(quadroParado('baixo'));
        this.time.delayedCall(250, () => {
          // estica o braço para a frente e puxa de volta: a folha gira para dentro do vão
          this.tweens.add({ targets: n, y: '+=' + T / 4, duration: 400, yoyo: true, hold: 600, ease: 'Sine.easeInOut' });
          portao.movel.setDepth(portao.dados.y * T + T);
          som.tocar('portao');
          const giro = { q: VilaArte.QUADROS_PORTAO - 1 };
          this.tweens.add({ targets: giro, q: 0, delay: 300, duration: 1200, ease: 'Sine.easeIn',
            onUpdate: () => portao.movel.setFrame(Math.round(giro.q)),
            onComplete: () => {
              this.cameras.main.shake(80, 0.0015);   // bate e tranca
              portao.aberto = false;
              portao.dentroDesde = null;
              memoria[this.bloco.id].portoes[portao.dados.id] = false;
              this.ajustarPortao(portao);
              this.time.delayedCall(400, () => this.andarAte(n, posto.x, posto.y, () => {
                n.body.reset(n.x, n.y);
                n.body.enable = true;
                n.animando = false;
                portao.fechando = false;
              }));
            } });
        });
      });
    }

    // Onde parar diante de uma porta, para que lado olhar e como entrar.
    // Porta comum (na parede da frente): para embaixo dela, olha para cima e entra subindo.
    // Porta lateral (`lado: 'direita'`, na parede do lado direito do prédio): para à
    // direita dela, olha para a esquerda e entra andando para a esquerda.
    comoEntrar(pt) {
      if (pt.lado === 'direita') return {
        frente: { x: (pt.x + 1) * T + T * 0.4, y: pt.y * T + T / 4 }, olhar: 'esquerda', sair: 'direita',
        passo: { x: -T * 0.6, y: 0 }, textura: 'porta-aberta-lateral', profundidade: (pt.y + 1) * T - 1 };
      return {
        frente: { x: (pt.x + 0.5) * T, y: (pt.y + 1) * T + T / 4 }, olhar: 'cima', sair: 'baixo',
        passo: { x: 0, y: -T * 0.55 }, textura: 'porta-aberta', profundidade: (pt.y + 1) * T - 1 };
    }

    // Toca um som só se o estudante estiver perto de onde ele acontece.
    somPerto(k, x, y, alcance = 8 * T) {
      if (Math.hypot(this.jogador.x - x, this.jogador.y - y) <= alcance) som.tocar(k);
    }

    // NPC com `porta` (uma porta { x, y, lado? } ou uma lista delas): sorteia uma porta
    // perto, anda até a frente dela, a porta abre, ele dá um passo para dentro sumindo
    // aos poucos e a porta fecha. Depois de um tempo a porta abre de novo e ele sai.
    // Devolve false se nenhuma porta estiver perto (tenta de novo daqui a pouco).
    entrarNaPorta(n) {
      const PERTO = 8 * T;
      const opcoes = [].concat(n.dados.porta).map(pt => ({ pt, ...this.comoEntrar(pt) }))
        .filter(o => Math.hypot(n.x - o.frente.x, n.y - o.frente.y) <= PERTO);
      if (!opcoes.length) { n.proximaPorta = this.time.now + 3000; return false; }
      const { pt, frente, olhar, sair, passo, textura, profundidade } = Phaser.Utils.Array.GetRandom(opcoes);
      // porta aberta por cima do tile da porta; quem entra passa por trás dela
      const aberta = this.add.image(pt.x * T, pt.y * T, textura).setOrigin(0, 0).setDepth(profundidade).setVisible(false);
      const id = n.dados.id;
      n.animando = true;
      n.setVelocity(0, 0);
      n.body.enable = false;
      this.andarPeloCaminho(n, frente.x, frente.y, () => {
        n.direcao = olhar; n.setFrame(quadroParado(olhar));
        aberta.setVisible(true);                                   // abre a porta
        this.somPerto('porta', frente.x, frente.y);
        this.time.delayedCall(300, () => {
          n.anims.play('npc-' + id + '-andar-' + olhar, true);
          this.tweens.add({ targets: n, x: frente.x + passo.x, y: frente.y + passo.y, alpha: 0, duration: 700,   // entra e some
            onComplete: () => {
              n.anims.stop();
              n.setVisible(false);
              this.time.delayedCall(300, () => aberta.setVisible(false));              // fecha a porta
              this.time.delayedCall(Phaser.Math.Between(10000, 25000), () => {        // fica lá dentro
                aberta.setVisible(true);                                               // abre de novo
                this.somPerto('porta', frente.x, frente.y);
                n.setVisible(true);
                n.direcao = sair;
                n.anims.play('npc-' + id + '-andar-' + sair, true);
                this.tweens.add({ targets: n, x: frente.x, y: frente.y, alpha: 1, duration: 700, delay: 300,   // sai
                  onComplete: () => {
                    n.anims.stop(); n.setFrame(quadroParado(sair));
                    this.time.delayedCall(300, () => aberta.destroy());                // fecha
                    n.body.reset(n.x, n.y);
                    n.body.enable = true;
                    n.animando = false;
                    n.ia.estado = 'parado'; n.ia.ate = this.time.now + 1500;
                    n.proximaPorta = this.time.now + Phaser.Math.Between(20000, 45000);
                  } });
              });
            } });
        });
      });
      return true;
    }

    // falas/aoFim são opcionais: sem elas, usa a próxima lista de `conversas`.
    // `falasPerto: [{ x, y, raio, falas: [...] }]`: se o NPC estiver a até `raio`
    // quadrados de (x, y) quando o estudante falar com ele, diz essas falas.
    abrirDialogo(n, falas, aoFim) {
      if (!falas && n.dados.falasPerto) {
        const q = pes(n);
        const lugar = n.dados.falasPerto.find(l =>
          Math.hypot(q.x - (l.x + 0.5) * T, q.y - (l.y + 0.5) * T) <= (l.raio || 1.5) * T);
        if (lugar) falas = lugar.falas;
      }
      if (!falas) {
        const mem = memoria[this.bloco.id];
        mem.conversas = mem.conversas || {};
        const vez = mem.conversas[n.dados.id] || 0;
        mem.conversas[n.dados.id] = vez + 1;
        const lista = falasDe(n.dados);
        falas = lista[vez % lista.length];
      }
      if (!falas.length) return aoFim && aoFim();
      this.conversa = { npc: n, falas, i: 0, aoFim };

      // o NPC para e olha para o jogador; o jogador olha para o NPC
      n.direcao = direcaoPara(this.jogador.x - n.x, this.jogador.y - n.y);
      this.jogador.direcao = direcaoPara(n.x - this.jogador.x, n.y - this.jogador.y);

      ui.dialogoNome.textContent = nomeDe(n.dados);
      ui.dialogo.hidden = false;
      this.escreverFala();
    }

    // Põe o balão de fala em cima da cabeça de quem está falando (sem sair da
    // tela). Se não couber em cima (NPC no alto da tela), vai para baixo dos pés.
    posicionarFala() {
      if (!this.conversa) return;
      const n = this.conversa.npc, el = ui.dialogo, view = this.cameras.main.worldView;
      const tela = this.game.canvas.getBoundingClientRect(), esc = tela.width / this.scale.width * this.cameras.main.zoom;
      const x = tela.left + (n.x - view.x) * esc;
      const cabeca = tela.top + (n.y - T / 2 + 4 - view.y) * esc, pe = tela.top + (n.y + T / 2 - view.y) * esc;
      const w = el.offsetWidth, h = el.offsetHeight, MARGEM = 8, CAUDA = 14, TOPO_LIVRE = 48;   // HUD em cima
      const left = Math.max(MARGEM, Math.min(innerWidth - w - MARGEM, x - w / 2));
      let top = cabeca - h - CAUDA;
      const embaixo = top < TOPO_LIVRE;
      if (embaixo) top = pe + CAUDA;
      el.style.left = Math.round(left) + 'px';
      el.style.top = Math.round(top) + 'px';
      el.style.setProperty('--cauda', Math.round(Math.max(16, Math.min(w - 16, x - left))) + 'px');
      el.classList.toggle('embaixo', embaixo);
    }

    escreverFala() {
      const conv = this.conversa, texto = preencher(conv.falas[conv.i]);
      let n = 0;
      conv.escrevendo = true;
      ui.dialogoSeta.hidden = true;
      // fixa largura e altura do balão pela fala inteira, para ele não ficar
      // mudando de tamanho enquanto as letras aparecem
      ui.dialogo.style.width = '';
      ui.dialogoTexto.style.minHeight = '';
      ui.dialogoTexto.textContent = texto;
      ui.dialogo.style.width = Math.ceil(ui.dialogo.getBoundingClientRect().width) + 'px';
      ui.dialogoTexto.style.minHeight = ui.dialogoTexto.offsetHeight + 'px';
      ui.dialogoTexto.textContent = '';
      this.posicionarFala();
      som.laco('dialogo', true);   // som de diálogo enquanto as letras aparecem
      if (this.maquina) this.maquina.remove();
      this.maquina = this.time.addEvent({
        delay: 28, repeat: texto.length - 1, callback: () => {
          n++;
          ui.dialogoTexto.textContent = texto.slice(0, n);
          if (n >= texto.length) this.terminouFala();
        }
      });
    }
    terminouFala() {
      if (this.maquina) this.maquina.remove();
      som.laco('dialogo', false);
      this.conversa.escrevendo = false;
      ui.dialogoTexto.textContent = preencher(this.conversa.falas[this.conversa.i]);
      ui.dialogoSeta.hidden = false;
    }
    avancarDialogo() {
      const conv = this.conversa;
      if (conv.escrevendo) return this.terminouFala();
      conv.i++;
      if (conv.i >= conv.falas.length) return this.fecharDialogo();
      this.escreverFala();
    }
    fecharDialogo() {
      if (this.maquina) this.maquina.remove();
      som.laco('dialogo', false);
      const conv = this.conversa;
      if (conv) {
        conv.npc.ia.estado = 'parado';
        conv.npc.ia.ate = this.time.now + 1500;   // fica um pouquinho parado antes de voltar a andar
        if (conv.npc.dados.fixo && conv.npc.dados.direcao) conv.npc.direcao = conv.npc.dados.direcao;   // volta a olhar para onde estava
      }
      this.conversa = null;
      ui.dialogo.hidden = true;
      // aoFim só quando a conversa termina de verdade (não na troca de bloco)
      if (conv && conv.aoFim && !this.trocando) conv.aoFim();
    }

    // ---------- troca de bloco ----------
    conferirSaidas() {
      const p = pes(this.jogador), tx = p.x / T, ty = p.y / T;
      const s = (this.bloco.saidas || []).find(s => tx >= s.x && tx < s.x + s.w && ty >= s.y && ty < s.y + s.h);
      if (s) this.irPara(s);
    }

    irPara(saida) {
      this.trocando = true;
      som.passos(null);
      this.fecharDialogo();
      this.jogador.setVelocity(0, 0);
      this.npcs.getChildren().forEach(n => n.setVelocity(0, 0));
      // guarda onde cada NPC estava, para ele continuar lá na volta
      const mem = memoria[this.bloco.id];
      this.npcs.getChildren().forEach(n => { mem.npcs[n.dados.id] = { x: n.x, y: n.y, direcao: n.direcao }; });

      const cam = this.cameras.main;
      cam.fadeOut(250, 0, 0, 0);
      cam.once('camerafadeoutcomplete', () => {
        telaCarregando(saida.para)
          .then(() => this.scene.restart({ bloco: saida.para, chegada: saida.chegada }))
          .catch(err => { ui.carregandoTitulo.textContent = '⚠ ' + err.message; console.error(err); });
      });
    }
  }

  // ---------- mini jogo: pingue-pongue ----------
  // Abre por cima do mundo (que fica pausado) quando o estudante aperta E perto de uma
  // mesa de pingue-pongue. Mesa vista de cima: o estudante embaixo, um aluno NPC em cima.
  // ← → (ou A/D, mouse, toque, controle) mexem a raquete; ESPAÇO/E saca; ESC sai.
  // Ganha quem fizer PONTOS_PINGPONG primeiro.
  const PONTOS_PINGPONG = 5;
  // "toc" da bolinha, feito na hora (não precisa de arquivo de som)
  function tocPingPong(freq, dur = 0.05, vol = 0.25) {
    const ctx = jogo && jogo.sound && jogo.sound.context;
    if (mudo || !ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  class PingPong extends Phaser.Scene {
    constructor() { super('PingPong'); }
    init(dados) { this.dados = dados; }
    create() {
      const W = this.scale.width, H = this.scale.height;
      const th = Math.min(H * 0.72, 640), tw = th * 0.56, cx = W / 2, cy = H / 2 + 8;
      const m = this.mesa = { th, tw, cx, cy, esq: cx - tw / 2, dir: cx + tw / 2, topo: cy - th / 2, base: cy + th / 2 };
      this.esc = th / 560;                                         // tudo proporcional ao tamanho da mesa
      this.add.rectangle(0, 0, W, H, 0x0b1020, 0.92).setOrigin(0, 0);
      // mesa: sombra, tampo verde, bordas e linha do meio brancas, rede
      this.add.rectangle(cx + 10, cy + 14, tw, th, 0x000000, 0.35);
      this.add.rectangle(cx, cy, tw, th, 0x2e7d4f).setStrokeStyle(6, 0xffffff);
      this.add.rectangle(cx, cy, 3, th - 6, 0xffffff, 0.7);
      this.add.rectangle(cx, cy + 5, tw + 36, 8, 0x000000, 0.3);
      this.add.rectangle(cx, cy, tw + 36, 8, 0xe6e6e6).setStrokeStyle(2, 0x3a3f46);
      this.add.rectangle(m.esq - 18, cy, 8, 16, 0x3a3f46); this.add.rectangle(m.dir + 18, cy, 8, 16, 0x3a3f46);
      // jogadores (personagens) e raquetes
      const pw = 78 * this.esc;
      this.raq = {
        eu: { x: cx, y: m.base + 18, w: pw, cor: 0xd63c3c, pontos: 0 },
        ele: { x: cx, y: m.topo - 18, w: pw, cor: 0x2b6cb0, pontos: 0 }
      };
      const escPers = 1.5 * this.esc;
      this.raq.eu.pers = this.add.image(cx, this.raq.eu.y + 44 * this.esc, 'jogador', quadroParado('cima')).setScale(escPers);
      this.raq.ele.pers = this.add.image(cx, this.raq.ele.y - 40 * this.esc, this.dados.oponente.textura, quadroParado('baixo')).setScale(escPers);
      for (const r of [this.raq.eu, this.raq.ele]) {
        r.cabo = this.add.rectangle(r.x, r.y, 8 * this.esc, 18 * this.esc, 0x8b5a2b);
        r.img = this.add.ellipse(r.x, r.y, r.w, 18 * this.esc, r.cor).setStrokeStyle(3, 0x1b1b1b);
      }
      // bolinha (com sombra, para parecer que pula)
      this.sombra = this.add.ellipse(cx, cy, 14 * this.esc, 8 * this.esc, 0x000000, 0.35);
      this.bola = this.add.circle(cx, cy, 7 * this.esc, 0xffffff).setStrokeStyle(2, 0xf2a33a);
      this.b = { x: cx, y: cy, vx: 0, vy: 0 };
      // textos
      const fonte = { fontFamily: 'monospace', color: '#ffffff', stroke: '#000000', strokeThickness: 5 };
      // placar ao lado da mesa, do lado de cada um (o relógio fica no alto da tela)
      this.placarEle = this.add.text(m.esq - 28, m.topo + 20, '', { ...fonte, fontSize: '24px', align: 'right' }).setOrigin(1, 0);
      this.placarEu = this.add.text(m.esq - 28, m.base - 20, '', { ...fonte, fontSize: '24px', align: 'right' }).setOrigin(1, 1);
      this.msg = this.add.text(cx, cy - 60, '', { ...fonte, fontSize: '22px', align: 'center', wordWrap: { width: Math.max(tw + 80, 320) } }).setOrigin(0.5);
      this.add.text(cx, H - 10, '← → ou mouse: raquete · ESPAÇO: sacar · ESC: sair', { ...fonte, fontSize: '14px', strokeThickness: 4 }).setOrigin(0.5, 1);
      // controles
      this.teclas = this.input.keyboard.addKeys('A,D,LEFT,RIGHT');
      botaoSairMini(this);   // ESC é tratado em sairDoMiniJogo()
      this.input.keyboard.on('keydown-SPACE', () => this.apertou());
      this.input.keyboard.on('keydown-E', () => this.apertou());
      this.input.keyboard.on('keydown-ENTER', () => this.apertou());
      this.input.on('pointermove', p => { this.alvoMouse = p.x; });
      this.input.on('pointerdown', p => { this.alvoMouse = p.x; this.apertou(); });
      this.saca = 'eu'; this.estado = 'saque'; this.toques = 0; this.erroIA = 0;
      this.prepararSaque();
    }
    nomeDele() { return this.dados.oponente.nome; }
    atualizarPlacar() {
      this.placarEle.setText(this.nomeDele() + '\n' + this.raq.ele.pontos);
      this.placarEu.setText(this.raq.eu.pontos + '\nVocê');
    }
    prepararSaque() {
      this.atualizarPlacar();
      this.estado = 'saque';
      const r = this.raq[this.saca];
      this.b.vx = this.b.vy = 0;
      if (this.saca === 'eu') this.msg.setText('Seu saque!\nAperte ESPAÇO');
      else {
        this.msg.setText(this.nomeDele() + ' vai sacar...');
        this.time.delayedCall(1000, () => { if (this.estado === 'saque' && this.saca === 'ele') this.sacar(); });
      }
      this.seguirSaque = r;
    }
    apertou() {
      if (this.estado === 'fim') { this.reiniciar(); return; }
      if (this.estado === 'saque' && this.saca === 'eu') this.sacar();
    }
    sacar() {
      const r = this.raq[this.saca], para = this.saca === 'eu' ? -1 : 1;
      this.msg.setText('');
      this.estado = 'jogando'; this.toques = 0;
      this.vel = 300 * this.esc;
      this.b.x = r.x; this.b.y = r.y + para * 16 * this.esc;
      this.b.vx = Phaser.Math.FloatBetween(-0.35, 0.35) * this.vel; this.b.vy = para * this.vel;
      this.saiuDe = this.b.y; this.quicou = false;
      this.erroIA = Phaser.Math.FloatBetween(-0.45, 0.45) * r.w;
      tocPingPong(880);
    }
    ponto(quem) {
      this.raq[quem].pontos++;
      this.estado = 'ponto';
      tocPingPong(quem === 'eu' ? 660 : 330, 0.18, 0.2);
      this.atualizarPlacar();
      const eu = this.raq.eu.pontos, ele = this.raq.ele.pontos;
      if (eu >= PONTOS_PINGPONG || ele >= PONTOS_PINGPONG) {
        this.estado = 'fim';
        this.venceu = eu > ele;
        this.msg.setText((this.venceu ? 'Você venceu! 🏓' : this.nomeDele() + ' venceu!') + '\n\nESPAÇO: jogar de novo · ESC: sair');
        return;
      }
      this.msg.setText(quem === 'eu' ? 'Ponto seu!' : 'Ponto de ' + this.nomeDele() + '!');
      if ((eu + ele) % 2 === 0) this.saca = this.saca === 'eu' ? 'ele' : 'eu';   // troca o saque a cada 2 pontos
      this.time.delayedCall(900, () => this.prepararSaque());
    }
    reiniciar() {
      this.raq.eu.pontos = this.raq.ele.pontos = 0;
      this.saca = this.venceu ? 'ele' : 'eu';
      this.prepararSaque();
    }
    sair() {
      const r = { eu: this.raq.eu.pontos, ele: this.raq.ele.pontos, terminou: this.estado === 'fim' };
      this.scene.stop();
      this.dados.aoFim(r);
    }
    rebater(r, sentido) {
      const off = Phaser.Math.Clamp((this.b.x - r.x) / (r.w / 2), -1, 1);
      this.toques++;
      this.vel = Math.min(this.vel * 1.05, 720 * this.esc);
      this.b.vy = sentido * this.vel;
      this.b.vx = off * this.vel * 0.75;
      this.saiuDe = this.b.y; this.quicou = false;
      tocPingPong(sentido < 0 ? 760 : 620);
      if (sentido > 0) return;
      // o NPC erra de vez em quando: quanto mais longo o rali, maior o erro
      this.erroIA = Phaser.Math.FloatBetween(-1, 1) * r.w * (0.25 + Math.min(this.toques, 16) * 0.035);
    }
    update(_, dt) {
      dt = Math.min(dt, 40) / 1000;
      const m = this.mesa, eu = this.raq.eu, ele = this.raq.ele, b = this.b;
      const ex = entradaExtra();
      // minha raquete: teclado/controle, ou segue o mouse/dedo
      let dx = 0;
      if (this.teclas.A.isDown || this.teclas.LEFT.isDown || ex.dx < -ZONA_MORTA) dx -= 1;
      if (this.teclas.D.isDown || this.teclas.RIGHT.isDown || ex.dx > ZONA_MORTA) dx += 1;
      if (dx) { this.alvoMouse = null; eu.x += dx * 520 * this.esc * dt; }
      else if (this.alvoMouse != null) eu.x += Phaser.Math.Clamp(this.alvoMouse - eu.x, -900 * this.esc * dt, 900 * this.esc * dt);
      eu.x = Phaser.Math.Clamp(eu.x, m.esq - 20, m.dir + 20);
      // raquete do NPC: vai para onde a bola vai chegar (com um errinho), senão volta ao meio
      const alvo = this.estado === 'jogando' && b.vy < 0 ? b.x + this.erroIA : m.cx;
      const velIA = (330 + Math.min(this.toques, 12) * 12) * this.esc;
      ele.x += Phaser.Math.Clamp(alvo - ele.x, -velIA * dt, velIA * dt);
      ele.x = Phaser.Math.Clamp(ele.x, m.esq - 20, m.dir + 20);
      // bolinha
      let altura = 0;
      if (this.estado === 'saque') { const r = this.raq[this.saca]; b.x = r.x; b.y = r.y + (this.saca === 'eu' ? -16 : 16) * this.esc; }
      else if (this.estado === 'jogando') {
        b.x += b.vx * dt; b.y += b.vy * dt;
        const r = 7 * this.esc;
        if (b.x < m.esq + r) { b.x = m.esq + r; b.vx = Math.abs(b.vx); tocPingPong(1200, 0.03, 0.12); }
        if (b.x > m.dir - r) { b.x = m.dir - r; b.vx = -Math.abs(b.vx); tocPingPong(1200, 0.03, 0.12); }
        // quica uma vez no lado de quem vai receber
        const quique = b.vy > 0 ? m.cy + m.th / 4 : m.cy - m.th / 4;
        if (!this.quicou && (b.vy > 0 ? b.y >= quique : b.y <= quique)) { this.quicou = true; tocPingPong(1000, 0.04, 0.18); }
        // altura (só para o desenho): arco até o quique, arco menor depois
        const f1 = (b.y - this.saiuDe) / (quique - this.saiuDe);
        altura = !this.quicou ? Math.sin(Math.PI * Phaser.Math.Clamp(f1, 0, 1)) : Math.min(1, Math.abs(b.y - quique) / (m.th / 4)) * 0.45;
        // raquetes
        const alcanceY = 14 * this.esc;
        if (b.vy > 0 && b.y >= eu.y - alcanceY && b.y <= eu.y + alcanceY && Math.abs(b.x - eu.x) <= eu.w / 2 + r) this.rebater(eu, -1);
        else if (b.vy < 0 && b.y <= ele.y + alcanceY && b.y >= ele.y - alcanceY && Math.abs(b.x - ele.x) <= ele.w / 2 + r) this.rebater(ele, 1);
        // passou da raquete: ponto do outro
        if (b.y > eu.y + 60 * this.esc) this.ponto('ele');
        else if (b.y < ele.y - 60 * this.esc) this.ponto('eu');
      }
      // desenha
      for (const r of [eu, ele]) {
        r.img.setPosition(r.x, r.y);
        r.cabo.setPosition(r.x + (r === eu ? 1 : -1) * r.w * 0.45, r.y + (r === eu ? 10 : -10) * this.esc);
        r.pers.x = r.x + (r === eu ? 1 : -1) * r.w * 0.55;
      }
      this.bola.setPosition(b.x, b.y - altura * 22 * this.esc).setScale(1 + altura * 0.35);
      this.sombra.setPosition(b.x + altura * 6, b.y + 4).setVisible(this.estado !== 'ponto' && this.estado !== 'fim');
      this.bola.setVisible(this.estado !== 'fim');
    }
  }

  // ---------- mini jogo: pebolim ----------
  // Abre quando o estudante aperta E perto da mesa de pebolim. Campo visto de cima: o
  // estudante joga com o time vermelho (ataca para a direita), o NPC com o azul.
  // ↑ ↓ (ou W/S, mouse, toque, controle) mexem todas as varetas vermelhas juntas;
  // ESPAÇO/E chuta (os bonecos giram); ESC sai. Ganha quem fizer GOLS_PEBOLIM primeiro.
  const GOLS_PEBOLIM = 5;
  // varetas: posição no campo (0 = gol vermelho, 1 = gol azul), time e quantos bonecos
  const VARETAS = [[0.06, 'eu', 1], [0.19, 'eu', 2], [0.31, 'ele', 3], [0.44, 'eu', 4],
    [0.56, 'ele', 4], [0.69, 'eu', 3], [0.81, 'ele', 2], [0.94, 'ele', 1]];
  class Pebolim extends Phaser.Scene {
    constructor() { super('Pebolim'); }
    init(dados) { this.dados = dados; }
    create() {
      const W = this.scale.width, H = this.scale.height;
      const fw = Math.min(W * 0.78, (H * 0.62) / 0.56, 980), fh = fw * 0.56, cx = W / 2, cy = H / 2 + 10;
      const c = this.campo = { fw, fh, cx, cy, esq: cx - fw / 2, dir: cx + fw / 2, topo: cy - fh / 2, base: cy + fh / 2, gol: fh * 0.36 };
      this.esc = fw / 900;
      this.add.rectangle(0, 0, W, H, 0x0b1020, 0.92).setOrigin(0, 0);
      // caixa de madeira, campo, linhas e gols
      this.add.rectangle(cx + 12, cy + 16, fw + 60, fh + 60, 0x000000, 0.35);
      this.add.rectangle(cx, cy, fw + 60, fh + 60, 0x8b5a2b).setStrokeStyle(6, 0x5f3820);
      this.add.rectangle(cx, cy, fw, fh, 0x3f9a3f);
      for (let i = 0; i < 8; i++) if (i % 2) this.add.rectangle(c.esq + fw * (i + 0.5) / 8, cy, fw / 8, fh, 0x47a847);   // faixas da grama
      this.add.rectangle(cx, cy, fw, fh).setStrokeStyle(3, 0xffffff, 0.8);
      this.add.rectangle(cx, cy, 3, fh, 0xffffff, 0.8);
      this.add.circle(cx, cy, fh * 0.16).setStrokeStyle(3, 0xffffff, 0.8);
      this.add.rectangle(c.esq + fw * 0.07, cy, fw * 0.14, fh * 0.5).setStrokeStyle(3, 0xffffff, 0.8);
      this.add.rectangle(c.dir - fw * 0.07, cy, fw * 0.14, fh * 0.5).setStrokeStyle(3, 0xffffff, 0.8);
      this.add.rectangle(c.esq - 14, cy, 28, c.gol, 0x1b1b1b).setStrokeStyle(3, 0xd63c3c);
      this.add.rectangle(c.dir + 14, cy, 28, c.gol, 0x1b1b1b).setStrokeStyle(3, 0x2b6cb0);
      // varetas e bonecos
      this.varetas = VARETAS.map(([fx, time, qtd]) => {
        const x = c.esq + fw * fx, passo = fh / (qtd + 1), curso = qtd === 1 ? c.gol * 0.45 : passo * 0.85;
        this.add.rectangle(x, cy, 6 * this.esc, fh + 80, 0xc9ced5);
        this.add.rectangle(x, time === 'eu' ? c.base + 52 : c.topo - 52, 18 * this.esc, 26, time === 'eu' ? 0xd63c3c : 0x2b6cb0).setStrokeStyle(2, 0x1b1b1b);   // manopla
        const v = { x, time, qtd, passo, curso, pos: 0, alvo: 0, chute: 0, bonecos: [] };
        for (let i = 0; i < qtd; i++) {
          const b = this.add.container(x, 0);
          b.add(this.add.rectangle(0, 0, 16 * this.esc, 30 * this.esc, time === 'eu' ? 0xd63c3c : 0x2b6cb0).setStrokeStyle(2, 0x1b1b1b));
          b.add(this.add.circle(0, 0, 7 * this.esc, time === 'eu' ? 0xf2c19b : 0xe8b98a).setStrokeStyle(2, 0x1b1b1b));
          v.bonecos.push(b);
        }
        return v;
      });
      // bola
      this.sombra = this.add.circle(cx + 3, cy + 4, 8 * this.esc, 0x000000, 0.3);
      this.bola = this.add.circle(cx, cy, 8 * this.esc, 0xffffff).setStrokeStyle(2, 0x1b1b1b);
      this.b = { x: cx, y: cy, vx: 0, vy: 0, parada: 0 };
      // jogadores ao lado da mesa (o estudante embaixo, o NPC em cima)
      const escP = 1.5 * this.esc;
      this.add.image(cx - fw * 0.2, c.base + 92 * this.esc, 'jogador', quadroParado('cima')).setScale(escP);
      this.add.image(cx + fw * 0.2, c.topo - 88 * this.esc, this.dados.oponente.textura, quadroParado('baixo')).setScale(escP);
      // textos
      const fonte = { fontFamily: 'monospace', color: '#ffffff', stroke: '#000000', strokeThickness: 5 };
      this.placarEu = this.add.text(c.esq - 50, c.base, '', { ...fonte, fontSize: '24px', align: 'right' }).setOrigin(1, 1);
      this.placarEle = this.add.text(c.dir + 50, c.topo, '', { ...fonte, fontSize: '24px' }).setOrigin(0, 0);
      this.msg = this.add.text(cx, cy, '', { ...fonte, fontSize: '24px', align: 'center' }).setOrigin(0.5).setDepth(10);
      this.add.text(cx, H - 10, '↑ ↓ ou mouse: varetas · ESPAÇO: chutar · ESC: sair', { ...fonte, fontSize: '14px', strokeThickness: 4 }).setOrigin(0.5, 1);
      // controles
      this.teclas = this.input.keyboard.addKeys('W,S,UP,DOWN');
      botaoSairMini(this);   // ESC é tratado em sairDoMiniJogo()
      this.input.keyboard.on('keydown-SPACE', () => this.apertou());
      this.input.keyboard.on('keydown-E', () => this.apertou());
      this.input.keyboard.on('keydown-ENTER', () => this.apertou());
      this.input.on('pointermove', p => { this.alvoMouse = p.y; });
      this.input.on('pointerdown', p => { this.alvoMouse = p.y; this.apertou(); });
      this.gols = { eu: 0, ele: 0 };
      this.meu = 0;   // posição das varetas vermelhas (-1 a 1)
      this.atualizarPlacar();
      this.recomecar(Math.random() < 0.5 ? 1 : -1);
    }
    nomeDele() { return this.dados.oponente.nome; }
    atualizarPlacar() {
      this.placarEu.setText('Você\n' + this.gols.eu);
      this.placarEle.setText(this.nomeDele() + '\n' + this.gols.ele);
    }
    // bola no meio, rolando devagar para um dos lados
    recomecar(lado) {
      const c = this.campo;
      this.estado = 'jogando';
      this.msg.setText('');
      Object.assign(this.b, { x: c.cx, y: c.cy + Phaser.Math.FloatBetween(-0.2, 0.2) * c.fh, vx: lado * 120 * this.esc, vy: Phaser.Math.FloatBetween(-80, 80) * this.esc, parada: 0 });
    }
    apertou() {
      if (this.estado === 'fim') { this.gols.eu = this.gols.ele = 0; this.atualizarPlacar(); this.recomecar(1); return; }
      if (this.estado === 'jogando') { this.varetas.forEach(v => { if (v.time === 'eu') v.chute = 0.18; }); tocPingPong(300, 0.06, 0.15); }
    }
    gol(quem) {
      this.gols[quem]++;
      this.atualizarPlacar();
      tocPingPong(quem === 'eu' ? 660 : 330, 0.25, 0.25);
      if (this.gols[quem] >= GOLS_PEBOLIM) {
        this.estado = 'fim';
        this.msg.setText((quem === 'eu' ? 'Você venceu! ⚽' : this.nomeDele() + ' venceu!') + '\n\nESPAÇO: jogar de novo · ESC: sair');
        return;
      }
      this.estado = 'gol';
      this.msg.setText(quem === 'eu' ? 'GOOOL! ⚽' : 'Gol de ' + this.nomeDele() + '!');
      this.time.delayedCall(1200, () => this.recomecar(quem === 'eu' ? -1 : 1));   // quem levou o gol recebe a bola
    }
    sair() {
      const r = { eu: this.gols.eu, ele: this.gols.ele, terminou: this.estado === 'fim' };
      this.scene.stop();
      this.dados.aoFim(r);
    }
    update(_, dt) {
      dt = Math.min(dt, 40) / 1000;
      const c = this.campo, b = this.b, R = 8 * this.esc;
      // varetas vermelhas: teclado/controle ou seguem o mouse (todas juntas)
      const ex = entradaExtra();
      let dy = 0;
      if (this.teclas.W.isDown || this.teclas.UP.isDown || ex.dy < -ZONA_MORTA) dy -= 1;
      if (this.teclas.S.isDown || this.teclas.DOWN.isDown || ex.dy > ZONA_MORTA) dy += 1;
      if (dy) { this.alvoMouse = null; this.meu += dy * 2.6 * dt; }
      else if (this.alvoMouse != null) this.meu += Phaser.Math.Clamp((this.alvoMouse - c.cy) / (c.fh * 0.45) - this.meu, -5 * dt, 5 * dt);
      this.meu = Phaser.Math.Clamp(this.meu, -1, 1);
      // cada vareta: a vermelha segue o estudante; a azul procura a bola (com atraso e um errinho)
      this.varetas.forEach(v => {
        const antes = v.pos;
        if (v.time === 'eu') v.pos = this.meu * v.curso;
        else {
          // boneco mais perto da altura da bola
          let melhor = 0, dist = Infinity;
          for (let i = 0; i < v.qtd; i++) { const y0 = c.topo + (i + 1) * v.passo; const d = Math.abs(b.y - y0); if (d < dist) { dist = d; melhor = y0; } }
          v.erro = v.erro ?? 0;
          if (Math.random() < dt * 1.5) v.erro = Phaser.Math.FloatBetween(-24, 24) * this.esc;
          const alvo = Phaser.Math.Clamp(b.y - melhor + v.erro, -v.curso, v.curso);
          const vel = 230 * this.esc * dt;
          v.pos += Phaser.Math.Clamp(alvo - v.pos, -vel, vel);
          // chuta quando a bola está bem na frente de um boneco azul (para a esquerda)
          v.espera = Math.max(0, (v.espera || 0) - dt);
          if (!v.espera && b.x < v.x && v.x - b.x < 36 * this.esc && Math.abs(b.y - (melhor + v.pos)) < 24 * this.esc) { v.chute = 0.18; v.espera = 0.5; }
        }
        v.vel = (v.pos - antes) / Math.max(dt, 0.001);
        v.chute = Math.max(0, v.chute - dt);
      });
      if (this.estado === 'jogando') {
        b.x += b.vx * dt; b.y += b.vy * dt;
        const atrito = Math.pow(0.7, dt);
        b.vx *= atrito; b.vy *= atrito;
        // paredes de cima e de baixo
        if (b.y < c.topo + R) { b.y = c.topo + R; b.vy = Math.abs(b.vy); }
        if (b.y > c.base - R) { b.y = c.base - R; b.vy = -Math.abs(b.vy); }
        // fundos: gol (no vão) ou tabela
        const noVao = Math.abs(b.y - c.cy) < c.gol / 2 - R * 0.5;
        if (b.x < c.esq + R) { if (noVao) return this.gol('ele'); b.x = c.esq + R; b.vx = Math.abs(b.vx); }
        if (b.x > c.dir - R) { if (noVao) return this.gol('eu'); b.x = c.dir - R; b.vx = -Math.abs(b.vx); }
        // bonecos
        this.varetas.forEach(v => {
          const frente = v.time === 'eu' ? 1 : -1;
          for (let i = 0; i < v.qtd; i++) {
            const by = c.topo + (i + 1) * v.passo + v.pos, hw = 9 * this.esc, hh = 16 * this.esc;
            const px = Phaser.Math.Clamp(b.x, v.x - hw, v.x + hw), py = Phaser.Math.Clamp(b.y, by - hh, by + hh);
            const ddx = b.x - px, ddy = b.y - py, d = Math.hypot(ddx, ddy);
            if (d >= R) continue;
            const nx = d ? ddx / d : (b.x < v.x ? -1 : 1), ny = d ? ddy / d : 0;
            b.x = px + nx * R; b.y = py + ny * R;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; }
            b.vy += v.vel * 0.5;                                        // a vareta mexendo arrasta a bola
            if (v.chute > 0) {                                          // chute: bola forte para a frente
              b.vx = frente * Phaser.Math.FloatBetween(720, 920) * this.esc;
              b.vy = (b.y - by) * 6 + (c.cy - b.y) * 0.8 + Phaser.Math.FloatBetween(-60, 60) * this.esc;   // tende a ir para o meio (o gol)
              v.chute = 0;
              tocPingPong(520, 0.05, 0.25);
            } else tocPingPong(900, 0.03, 0.1);
          }
        });
        // limite de velocidade e bola parada (fora do alcance) volta a rolar
        const sp = Math.hypot(b.vx, b.vy), max = 950 * this.esc;
        if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
        b.parada = sp < 25 * this.esc ? b.parada + dt : 0;
        if (b.parada > 1.5) { b.vx = Phaser.Math.FloatBetween(-1, 1) * 160 * this.esc; b.vy = Phaser.Math.FloatBetween(-1, 1) * 160 * this.esc; b.parada = 0; }
      }
      // desenha
      this.varetas.forEach(v => v.bonecos.forEach((bn, i) => {
        bn.y = c.topo + (i + 1) * v.passo + v.pos;
        bn.x = v.x + (v.chute > 0 ? (v.time === 'eu' ? 1 : -1) * 8 * this.esc : 0);   // gira um pouco ao chutar
      }));
      this.bola.setPosition(b.x, b.y).setVisible(this.estado !== 'fim');
      this.sombra.setPosition(b.x + 3, b.y + 4).setVisible(this.estado !== 'fim');
    }
  }

  // ---------- mini jogos da quadra ----------
  // Dentro da quadra, o balão E aparece; apertando E o estudante escolhe Futsal ou
  // Basquete e joga contra um aluno NPC (o mais perto que estiver livre), como nas mesas.

  // Personagem andando ou parado, virado para `dir` (usa as animações do mundo).
  function poseMini(spr, textura, dir, andando) {
    const chave = textura + '-andar-' + dir;
    if (andando && spr.scene.anims.exists(chave)) spr.anims.play(chave, true);
    else { spr.anims.stop(); spr.setFrame(quadroParado(dir)); }
  }
  const FONTE_MINI = { fontFamily: 'monospace', color: '#ffffff', stroke: '#000000', strokeThickness: 5 };
  // Botão "✕ Sair" no canto de cima de todo mini jogo (mouse e toque; o ESC também sai).
  function botaoSairMini(cena) {
    const b = cena.add.text(cena.scale.width - 16, 56, '✕ Sair (ESC)', { ...FONTE_MINI, fontSize: '18px', strokeThickness: 4,
      backgroundColor: '#1b1b1bcc', padding: { x: 10, y: 6 } }).setOrigin(1, 0).setDepth(6000).setInteractive({ useHandCursor: true });
    b.on('pointerover', () => b.setColor('#ffd34d'));
    b.on('pointerout', () => b.setColor('#ffffff'));
    b.on('pointerdown', (p, x, y, ev) => { ev.stopPropagation(); cena.sair(); });
  }

  // ---------- mini jogo: futsal ----------
  // Quadra vista de cima: o estudante (vermelho) ataca para a direita, o NPC (azul) para
  // a esquerda, e cada gol tem um goleiro automático. Setas/WASD (ou controle, toque)
  // correm; encostando na bola, ela vai junto (drible). ESPAÇO/E chuta para onde o
  // estudante está correndo (parado: para o gol). Com o mouse/dedo: segurar leva o
  // estudante até o ponto, e o clique perto da bola chuta para lá. ESC sai.
  // Ganha quem fizer GOLS_FUTSAL primeiro.
  const GOLS_FUTSAL = 3;
  class Futsal extends Phaser.Scene {
    constructor() { super('Futsal'); }
    init(dados) { this.dados = dados; }
    create() {
      const W = this.scale.width, H = this.scale.height;
      const fw = Math.min(W * 0.8, (H * 0.68) / 0.56, 1300), fh = fw * 0.56, cx = W / 2, cy = H / 2 + 10;
      const c = this.campo = { fw, fh, cx, cy, esq: cx - fw / 2, dir: cx + fw / 2, topo: cy - fh / 2, base: cy + fh / 2, gol: fh * 0.3 };
      const e = this.esc = fw / 1000;
      this.RP = 20 * e; this.RB = 10 * e;
      this.add.rectangle(0, 0, W, H, 0x0b1020, 0.92).setOrigin(0, 0);
      // quadra: faixa vermelha, piso verde com faixas, linhas brancas, áreas e gols
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.35).fillRect(c.esq - 18, c.topo - 14, fw + 60, fh + 60);
      g.fillStyle(0xb5473a).fillRect(c.esq - 30, c.topo - 30, fw + 60, fh + 60);
      g.fillStyle(0x2e8b57).fillRect(c.esq, c.topo, fw, fh);
      g.fillStyle(0x33935e);
      for (let i = 1; i < 12; i += 2) g.fillRect(c.esq + fw * i / 12, c.topo, fw / 12, fh);
      g.lineStyle(3, 0xf4f4ef, 0.9).strokeRect(c.esq, c.topo, fw, fh);
      g.lineBetween(cx, c.topo, cx, c.base);
      g.strokeCircle(cx, cy, fh * 0.16);
      g.fillStyle(0xf4f4ef).fillCircle(cx, cy, 4 * e);
      g.beginPath(); g.arc(c.esq, cy, fh * 0.3, -Math.PI / 2, Math.PI / 2); g.strokePath();
      g.beginPath(); g.arc(c.dir, cy, fh * 0.3, Math.PI / 2, Math.PI * 1.5); g.strokePath();
      for (const [x, lado, cor] of [[c.esq, -1, 0xd63c3c], [c.dir, 1, 0x2b6cb0]]) {
        g.fillStyle(0x1b1b1b, 0.85).fillRect(lado < 0 ? x - 26 * e : x, cy - c.gol / 2, 26 * e, c.gol);   // fundo do gol (rede)
        g.lineStyle(1, 0xffffff, 0.35);
        for (let k = 1; k < 6; k++) g.lineBetween(lado < 0 ? x - 26 * e : x, cy - c.gol / 2 + c.gol * k / 6, lado < 0 ? x : x + 26 * e, cy - c.gol / 2 + c.gol * k / 6);
        g.lineStyle(5 * e, cor).strokeRect(lado < 0 ? x - 26 * e : x, cy - c.gol / 2, 26 * e, c.gol);   // trave
      }
      // jogadores
      const escP = 1.25 * e;
      const jogador = (textura, dir) => ({ x: 0, y: 0, vx: 0, vy: 0, mx: dir === 'direita' ? 1 : -1, my: 0, dir, textura, cd: 0,
        spr: this.add.sprite(0, 0, textura, quadroParado(dir)).setOrigin(0.5, 0.9).setScale(escP) });
      this.eu = jogador('jogador', 'direita');
      this.ele = jogador(this.dados.oponente.textura, 'esquerda');
      this.eu.marca = this.add.ellipse(0, 0, 34 * e, 12 * e).setStrokeStyle(3, 0xd63c3c);
      this.ele.marca = this.add.ellipse(0, 0, 34 * e, 12 * e).setStrokeStyle(3, 0x2b6cb0);
      // goleiros (bonequinhos como os do pebolim)
      const goleiro = (x, cor) => {
        const k = this.add.container(x, cy);
        k.add(this.add.rectangle(0, 0, 22 * e, 40 * e, cor).setStrokeStyle(2, 0x1b1b1b));
        k.add(this.add.circle(0, 0, 9 * e, 0xf2c19b).setStrokeStyle(2, 0x1b1b1b));
        k.add(this.add.circle(0, -22 * e, 6 * e, 0xffffff).setStrokeStyle(2, 0x1b1b1b));   // luvas
        k.add(this.add.circle(0, 22 * e, 6 * e, 0xffffff).setStrokeStyle(2, 0x1b1b1b));
        k.erro = 0; return k;
      };
      this.goleiros = [Object.assign(goleiro(c.esq + 22 * e, 0xd63c3c), { lado: 1 }), Object.assign(goleiro(c.dir - 22 * e, 0x2b6cb0), { lado: -1 })];
      // bola
      this.sombra = this.add.ellipse(0, 0, 20 * e, 9 * e, 0x000000, 0.35);
      this.bola = this.add.circle(0, 0, this.RB, 0xffffff).setStrokeStyle(2, 0x1b1b1b);
      this.b = { x: cx, y: cy, vx: 0, vy: 0 };
      // textos
      this.placarEu = this.add.text(c.esq - 40, c.base + 26, '', { ...FONTE_MINI, fontSize: '24px' }).setOrigin(0, 0);
      this.placarEle = this.add.text(c.dir + 40, c.base + 26, '', { ...FONTE_MINI, fontSize: '24px', align: 'right' }).setOrigin(1, 0);
      this.msg = this.add.text(cx, cy - fh * 0.25, '', { ...FONTE_MINI, fontSize: '26px', align: 'center' }).setOrigin(0.5).setDepth(5000);
      this.add.text(cx, c.topo - 44, 'Setas/WASD: correr · ESPAÇO: chutar · ESC: sair', { ...FONTE_MINI, fontSize: '14px', strokeThickness: 4 }).setOrigin(0.5, 1);
      // controles
      this.teclas = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
      botaoSairMini(this);   // ESC é tratado em sairDoMiniJogo()
      this.input.keyboard.on('keydown-SPACE', () => this.apertou());
      this.input.keyboard.on('keydown-E', () => this.apertou());
      this.input.keyboard.on('keydown-ENTER', () => this.apertou());
      this.input.on('pointerdown', p => { this.alvo = { x: p.x, y: p.y }; this.apertou(p); });
      this.input.on('pointermove', p => { if (p.isDown) this.alvo = { x: p.x, y: p.y }; });
      this.input.on('pointerup', () => { this.alvo = null; });
      this.gols = { eu: 0, ele: 0 };
      this.erroIA = 0;
      this.atualizarPlacar();
      this.recomecar('ele');
    }
    nomeDele() { return this.dados.oponente.nome; }
    atualizarPlacar() {
      this.placarEu.setText('Você ' + this.gols.eu);
      this.placarEle.setText(this.gols.ele + ' ' + this.nomeDele());
    }
    // cada um no seu campo, bola no meio; quem levou o gol começa mais perto dela
    recomecar(quemLevou) {
      const c = this.campo;
      Object.assign(this.eu, { x: c.cx - c.fw * (quemLevou === 'eu' ? 0.08 : 0.22), y: c.cy, vx: 0, vy: 0, dir: 'direita', mx: 1, my: 0, cd: 0.3 });
      Object.assign(this.ele, { x: c.cx + c.fw * (quemLevou === 'ele' ? 0.08 : 0.22), y: c.cy, vx: 0, vy: 0, dir: 'esquerda', mx: -1, my: 0, cd: 0.6 });
      Object.assign(this.b, { x: c.cx, y: c.cy, vx: 0, vy: 0 });
      this.goleiros.forEach(k => { k.y = c.cy; });
      this.estado = 'jogando';
      this.msg.setText('');
    }
    perto(p) { return Math.hypot(this.b.x - p.x, this.b.y - p.y) < this.RP + this.RB + 24 * this.esc; }
    chutar(p, ax, ay, forca = 1) {
      const d = Math.hypot(ax, ay) || 1, v = 900 * this.esc * forca;
      this.b.vx = ax / d * v; this.b.vy = ay / d * v;
      p.cd = 0.35;
      tocPingPong(520, 0.06, 0.25);
    }
    apertou(ponteiro) {
      if (this.estado === 'fim') { this.gols.eu = this.gols.ele = 0; this.atualizarPlacar(); this.recomecar('ele'); return; }
      if (this.estado !== 'jogando' || this.eu.cd > 0 || !this.perto(this.eu)) return;
      const c = this.campo, eu = this.eu;
      if (ponteiro) this.chutar(eu, ponteiro.x - eu.x, ponteiro.y - eu.y);
      else if (this.andando) this.chutar(eu, eu.mx, eu.my);
      else this.chutar(eu, c.dir - eu.x, c.cy - eu.y);
    }
    gol(quem) {
      this.gols[quem]++;
      this.atualizarPlacar();
      tocPingPong(quem === 'eu' ? 660 : 330, 0.3, 0.25);
      if (this.gols[quem] >= GOLS_FUTSAL) {
        this.estado = 'fim';
        this.msg.setText((quem === 'eu' ? 'Você venceu! ⚽' : this.nomeDele() + ' venceu!') + '\n\nESPAÇO: jogar de novo · ESC: sair');
        return;
      }
      this.estado = 'gol';
      this.msg.setText(quem === 'eu' ? 'GOOOL! ⚽' : 'Gol de ' + this.nomeDele() + '!');
      this.time.delayedCall(1400, () => this.recomecar(quem === 'eu' ? 'ele' : 'eu'));
    }
    sair() {
      const r = { eu: this.gols.eu, ele: this.gols.ele, terminou: this.estado === 'fim' };
      this.scene.stop();
      this.dados.aoFim(r);
    }
    mover(p, dx, dy, vel, dt) {
      const c = this.campo;
      p.vx = dx * vel; p.vy = dy * vel;
      p.x = Phaser.Math.Clamp(p.x + p.vx * dt, c.esq + this.RP, c.dir - this.RP);
      p.y = Phaser.Math.Clamp(p.y + p.vy * dt, c.topo + this.RP * 0.6, c.base - this.RP * 0.4);
      if (dx || dy) {
        p.mx = dx; p.my = dy;
        p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'direita' : 'esquerda') : (dy > 0 ? 'baixo' : 'cima');
      }
      p.cd = Math.max(0, p.cd - dt);
    }
    update(_, dt) {
      dt = Math.min(dt, 40) / 1000;
      const c = this.campo, b = this.b, e = this.esc, eu = this.eu, ele = this.ele;
      const jogando = this.estado === 'jogando';
      // estudante: teclado/controle/toque, ou vai até o ponto do mouse/dedo
      const ex = entradaExtra(), t = this.teclas;
      let dx = 0, dy = 0;
      if (t.A.isDown || t.LEFT.isDown) dx -= 1;
      if (t.D.isDown || t.RIGHT.isDown) dx += 1;
      if (t.W.isDown || t.UP.isDown) dy -= 1;
      if (t.S.isDown || t.DOWN.isDown) dy += 1;
      if (!dx && !dy && (Math.abs(ex.dx) > ZONA_MORTA || Math.abs(ex.dy) > ZONA_MORTA)) { dx = ex.dx; dy = ex.dy; }
      if (!dx && !dy && this.alvo) {
        const ax = this.alvo.x - eu.x, ay = this.alvo.y - eu.y;
        if (Math.hypot(ax, ay) > 10 * e) { dx = ax; dy = ay; }
      }
      const n = Math.hypot(dx, dy);
      if (n) { dx /= n; dy /= n; }
      if (!jogando) dx = dy = 0;
      this.andando = !!(dx || dy);
      this.mover(eu, dx, dy, 330 * e, dt);
      // NPC: chega por trás da bola (do lado do gol dele) e conduz para o gol do estudante
      let ix = 0, iy = 0;
      if (jogando) {
        if (Math.random() < dt * 0.8) this.erroIA = Phaser.Math.FloatBetween(-1, 1) * c.gol * 0.45;
        const golX = c.esq, golY = c.cy + this.erroIA;
        const gx = golX - b.x, gy = golY - b.y, gd = Math.hypot(gx, gy) || 1;
        const atras = ele.x > b.x + this.RB * 0.5;
        // ponto logo atrás da bola, na linha bola → gol
        const dist = this.RP + this.RB + 4 * e, px = b.x - gx / gd * dist, py = b.y - gy / gd * dist;
        const dBola = Math.hypot(b.x - ele.x, b.y - ele.y);
        const alinhado = atras && (Math.hypot(px - ele.x, py - ele.y) < this.RP * 0.9 || (dBola < dist + 6 * e && Math.abs(b.y - ele.y) < this.RP));
        const margem = (this.RP + this.RB) * 2;
        const noFundo = b.x > c.dir - margem || (b.x < c.esq + margem && Math.abs(b.y - c.cy) > c.gol / 2);
        let tx, ty;
        if (noFundo) {
          tx = b.x; ty = b.y;                                          // bola no fundo: vai nela e tira de lá
          if (this.perto(ele) && ele.cd <= 0) this.chutar(ele, c.cx - b.x, c.cy - b.y + Phaser.Math.FloatBetween(-0.2, 0.2) * c.fh, 0.7);
        } else if (alinhado) {
          tx = golX; ty = golY;
          // perto do gol (ou com o estudante em cima): chuta
          const pressao = Math.hypot(eu.x - ele.x, eu.y - ele.y) < this.RP * 3;
          if (ele.cd <= 0 && (b.x - c.esq < c.fw * 0.35 || (pressao && Math.random() < dt * 2)) && Math.random() < dt * 4)
            this.chutar(ele, gx, gy + Phaser.Math.FloatBetween(-0.3, 0.3) * c.gol, Phaser.Math.FloatBetween(0.8, 1));
        } else if (!atras) {
          // do lado errado: contorna a bola por fora, passando para trás dela
          const lado = Math.abs(ele.y - b.y) < 2 ? (b.y < c.cy ? 1 : -1) : Math.sign(ele.y - b.y);
          tx = b.x + (this.RP + this.RB) * 1.8; ty = b.y + lado * (this.RP + this.RB) * 1.3;
          if (ty < c.topo + this.RP || ty > c.base - this.RP) ty = b.y - lado * (this.RP + this.RB) * 1.3;
        } else { tx = px; ty = py; }
        const ax = tx - ele.x, ay = ty - ele.y, ad = Math.hypot(ax, ay);
        if (ad > 4 * e) { ix = ax / ad; iy = ay / ad; }
      }
      this.mover(ele, ix, iy, (265 + 15 * this.gols.eu) * e, dt);
      // os dois não se atravessam
      const sx = ele.x - eu.x, sy = ele.y - eu.y, sd = Math.hypot(sx, sy);
      if (sd && sd < this.RP * 2) { const k = (this.RP * 2 - sd) / 2 / sd; eu.x -= sx * k; eu.y -= sy * k; ele.x += sx * k; ele.y += sy * k; }
      // goleiros: acompanham a bola (devagar e com um errinho) sem sair da frente do gol
      this.goleiros.forEach(k => {
        if (Math.random() < dt) k.erro = Phaser.Math.FloatBetween(-1, 1) * 22 * e;
        const vindo = k.lado > 0 ? b.vx < 0 : b.vx > 0;
        const alvo = Phaser.Math.Clamp((vindo ? b.y : c.cy + (b.y - c.cy) * 0.4) + k.erro, c.cy - c.gol / 2, c.cy + c.gol / 2);
        k.y += Phaser.Math.Clamp(alvo - k.y, -150 * e * dt, 150 * e * dt);
        if (jogando && Math.abs(b.x - k.x) < 11 * e + this.RB && Math.abs(b.y - k.y) < 28 * e + this.RB) {
          b.x = k.x + k.lado * (11 * e + this.RB + 1);
          b.vx = k.lado * Phaser.Math.FloatBetween(380, 560) * e;
          b.vy = Phaser.Math.FloatBetween(-260, 260) * e;
          tocPingPong(420, 0.06, 0.2);
        }
      });
      // bola
      if (jogando) {
        // encostou num jogador: correndo, ele leva a bola junto; parado, ela bate e volta
        for (const p of [eu, ele]) {
          if (p.cd > 0.15) continue;   // acabou de chutar: a bola sai do pé sem ser "pega" de volta
          const ddx = b.x - p.x, ddy = b.y - p.y, d = Math.hypot(ddx, ddy), min = this.RP + this.RB;
          if (d >= min) continue;
          const nx = d ? ddx / d : p.mx, ny = d ? ddy / d : p.my;
          b.x = p.x + nx * min; b.y = p.y + ny * min;
          if (p.vx || p.vy) { b.vx = p.vx * 1.25 + nx * 40 * e; b.vy = p.vy * 1.25 + ny * 40 * e; }
          else { const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; } }
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        const atrito = Math.pow(0.45, dt);
        b.vx *= atrito; b.vy *= atrito;
        const R = this.RB;
        // bola presa: num canto por 2 s, ou parada encostada numa parede por 3 s: volta a rolar para o meio
        const mb = (this.RP + this.RB) * 1.6;
        const naParede = b.y < c.topo + mb || b.y > c.base - mb, noFundoB = b.x < c.esq + mb || b.x > c.dir - mb;
        const presa = (naParede && noFundoB) || (Math.hypot(b.vx, b.vy) < 20 * e && (naParede || noFundoB));
        this.parada = presa ? (this.parada || 0) + dt : 0;
        if (this.parada > (naParede && noFundoB ? 2 : 3)) {
          const mx = c.cx - b.x, my = c.cy - b.y, md = Math.hypot(mx, my) || 1, sai = (this.RP + this.RB) * 2.5;
          b.x += mx / md * sai; b.y += my / md * sai;                  // sai do meio dos jogadores
          b.vx = mx / md * 300 * e; b.vy = my / md * 300 * e; this.parada = 0;
        }
        if (b.y < c.topo + R) { b.y = c.topo + R; b.vy = Math.abs(b.vy) * 0.7; tocPingPong(900, 0.03, 0.1); }
        if (b.y > c.base - R) { b.y = c.base - R; b.vy = -Math.abs(b.vy) * 0.7; tocPingPong(900, 0.03, 0.1); }
        const noGol = Math.abs(b.y - c.cy) < c.gol / 2 - R * 0.3;
        if (b.x < c.esq + R) { if (noGol) { if (b.x < c.esq - R) return this.gol('ele'); } else { b.x = c.esq + R; b.vx = Math.abs(b.vx) * 0.7; } }
        if (b.x > c.dir - R) { if (noGol) { if (b.x > c.dir + R) return this.gol('eu'); } else { b.x = c.dir - R; b.vx = -Math.abs(b.vx) * 0.7; } }
      }
      // desenha (quem está mais embaixo fica na frente)
      for (const p of [eu, ele]) {
        p.spr.setPosition(p.x, p.y + this.RP * 0.5).setDepth(p.y);
        p.marca.setPosition(p.x, p.y + this.RP * 0.45).setDepth(p.y - 1);
        poseMini(p.spr, p.textura, p.dir, !!(p.vx || p.vy));
      }
      this.goleiros.forEach(k => k.setDepth(k.y));
      this.bola.setPosition(b.x, b.y).setDepth(b.y + 1).setVisible(this.estado !== 'fim');
      this.sombra.setPosition(b.x + 3 * e, b.y + 6 * e).setDepth(b.y).setVisible(this.estado !== 'fim');
    }
  }

  // ---------- mini jogo: basquete ----------
  // Desafio de arremessos, visto de lado: o estudante e o NPC se revezam, ARREMESSOS_BASQUETE
  // cada um, de um ponto sorteado (atrás da linha dos 3 pontos vale 3). A barra de força
  // fica indo e voltando; ESPAÇO/E (ou clique/toque) arremessa com a força da hora — no
  // verde, a bola vai bem no aro. A bola bate no aro e na tabela de verdade (pode entrar
  // quicando). ESC sai. Ganha quem fizer mais pontos.
  const ARREMESSOS_BASQUETE = 5;
  class Basquete extends Phaser.Scene {
    constructor() { super('Basquete'); }
    init(dados) { this.dados = dados; }
    create() {
      const W = this.scale.width, H = this.scale.height;
      const e = this.esc = Math.min(W / 1536, H / 864);
      this.G = 1500 * e;
      const chao = this.chao = H * 0.8;
      const tabelaX = this.tabelaX = Math.min(W * 0.8, W / 2 + 560 * e);
      const aroY = this.aroY = chao - 250 * e;
      this.aro = { frente: tabelaX - 78 * e, tras: tabelaX - 10 * e, y: aroY };
      this.centroAro = (this.aro.frente + this.aro.tras) / 2;
      this.tabela = { topo: aroY - 120 * e, base: aroY + 22 * e };
      this.linha3 = this.centroAro - 470 * e;
      this.RB = 13 * e;
      this.add.rectangle(0, 0, W, H, 0x0b1020, 0.92).setOrigin(0, 0);
      const g = this.add.graphics();
      // ginásio: parede, piso de madeira, linha dos 3 pontos e garrafão
      g.fillStyle(0x24304a).fillRect(0, 0, W, chao);
      g.fillStyle(0xc58b4e).fillRect(0, chao, W, H - chao);
      g.fillStyle(0xb57b40);
      for (let x = 0; x < W; x += 60 * e) g.fillRect(x, chao, 2, H - chao);
      g.fillStyle(0xffffff, 0.8).fillRect(0, chao, W, 3);
      g.fillStyle(0xb5473a, 0.85).fillRect(this.centroAro - 260 * e, chao + 3, tabelaX - (this.centroAro - 260 * e), 10 * e);   // garrafão
      g.fillStyle(0xffffff).fillRect(this.linha3 - 2, chao + 3, 4, 40 * e);
      this.add.text(this.linha3, chao + 22 * e, '3 pontos ←', { ...FONTE_MINI, fontSize: '14px', strokeThickness: 4 }).setOrigin(1, 0);
      // poste, tabela, aro e rede
      g.fillStyle(0x3a3f46).fillRect(tabelaX + 26 * e, this.tabela.topo + 30 * e, 12 * e, chao - this.tabela.topo - 30 * e);
      g.fillRect(tabelaX, aroY - 70 * e, 30 * e, 8 * e);
      g.fillStyle(0xf4f4ef).fillRect(tabelaX - 4 * e, this.tabela.topo, 10 * e, this.tabela.base - this.tabela.topo);
      g.lineStyle(2, 0xd63c3c).strokeRect(tabelaX - 4 * e, aroY - 50 * e, 10 * e, 40 * e);
      g.lineStyle(2, 0xffffff, 0.85);
      for (let k = 0; k <= 4; k++) {
        const x0 = this.aro.frente + (this.aro.tras - this.aro.frente) * k / 4;
        g.lineBetween(x0, aroY, this.centroAro + (x0 - this.centroAro) * 0.55, aroY + 46 * e);
      }
      g.lineBetween(this.aro.frente + 8 * e, aroY + 22 * e, this.aro.tras - 8 * e, aroY + 22 * e);
      this.add.rectangle(this.centroAro, aroY, this.aro.tras - this.aro.frente, 5 * e, 0xf26b1d).setDepth(20);   // aro (na frente da bola)
      // personagens: quem arremessa fica no ponto; o outro espera no canto
      const escP = 2 * e;
      this.sprEu = this.add.sprite(0, chao, 'jogador', quadroParado('direita')).setOrigin(0.5, 0.95).setScale(escP);
      this.sprEle = this.add.sprite(0, chao, this.dados.oponente.textura, quadroParado('direita')).setOrigin(0.5, 0.95).setScale(escP);
      // bola
      this.bola = this.add.container(0, 0).setDepth(10);
      this.bola.add(this.add.circle(0, 0, this.RB, 0xe8742a).setStrokeStyle(2, 0x5a2a0a));
      this.bola.add(this.add.rectangle(0, 0, this.RB * 2, 2, 0x5a2a0a));
      this.bola.add(this.add.rectangle(0, 0, 2, this.RB * 2, 0x5a2a0a));
      this.b = { x: 0, y: 0, vx: 0, vy: 0 };
      // barra de força
      const bw = 360 * e, bx = W / 2 - bw / 2, by = H - 64 * e;
      this.barra = { x: bx, w: bw, y: by, h: 22 * e };
      this.add.rectangle(bx - 4, by - 4, bw + 8, this.barra.h + 8, 0x000000, 0.6).setOrigin(0, 0);
      this.add.rectangle(bx, by, bw, this.barra.h, 0x3a3f46).setOrigin(0, 0);
      this.zona = this.add.rectangle(bx, by, 10, this.barra.h, 0x3fbf5a).setOrigin(0, 0);
      this.marcador = this.add.rectangle(bx, by - 6, 5 * e, this.barra.h + 12, 0xffffff).setOrigin(0.5, 0);
      this.add.text(bx - 12, by + this.barra.h / 2, 'Força', { ...FONTE_MINI, fontSize: '16px', strokeThickness: 4 }).setOrigin(1, 0.5);
      // textos
      this.placar = this.add.text(W / 2, 18 * e + 40, '', { ...FONTE_MINI, fontSize: '24px', align: 'center' }).setOrigin(0.5, 0);
      this.msg = this.add.text(W / 2, chao - 380 * e, '', { ...FONTE_MINI, fontSize: '26px', align: 'center' }).setOrigin(0.5).setDepth(30);
      this.add.text(W / 2, H - 10, 'ESPAÇO ou clique: arremessar (no verde!) · ESC: sair', { ...FONTE_MINI, fontSize: '14px', strokeThickness: 4 }).setOrigin(0.5, 1);
      // controles
      botaoSairMini(this);   // ESC é tratado em sairDoMiniJogo()
      this.input.keyboard.on('keydown-SPACE', () => this.apertou());
      this.input.keyboard.on('keydown-E', () => this.apertou());
      this.input.keyboard.on('keydown-ENTER', () => this.apertou());
      this.input.on('pointerdown', () => this.apertou());
      this.reiniciar();
    }
    nomeDele() { return this.dados.oponente.nome; }
    reiniciar() {
      this.pontos = { eu: 0, ele: 0 };
      this.feitos = { eu: 0, ele: 0 };
      this.vez = 'eu';
      this.prepararArremesso();
    }
    atualizarPlacar() {
      this.placar.setText('Você ' + this.pontos.eu + '  x  ' + this.pontos.ele + ' ' + this.nomeDele() +
        '\nArremessos: ' + this.feitos.eu + '/' + ARREMESSOS_BASQUETE + ' · ' + this.feitos.ele + '/' + ARREMESSOS_BASQUETE);
    }
    // Velocidade para a bola sair da mão (x0, y0) com ângulo `ang` e cair no meio do aro.
    velocidadeIdeal(x0, y0, ang) {
      const dx = this.centroAro - x0, dy = y0 - this.aroY;
      return Math.sqrt(this.G * dx * dx / (2 * Math.cos(ang) ** 2 * (dx * Math.tan(ang) - dy)));
    }
    prepararArremesso() {
      this.atualizarPlacar();
      const e = this.esc, tres = Math.random() < 0.4;
      const dist = tres ? Phaser.Math.FloatBetween(500, 640) * e : Phaser.Math.FloatBetween(200, 420) * e;
      this.valor = tres ? 3 : 2;
      const x = this.centroAro - dist;
      const quem = this.vez === 'eu' ? this.sprEu : this.sprEle, outro = this.vez === 'eu' ? this.sprEle : this.sprEu;
      quem.setPosition(x, this.chao).setFrame(quadroParado('direita')).setDepth(5);
      outro.setPosition(Math.max(60 * e, x - 170 * e), this.chao).setFrame(quadroParado('direita')).setDepth(4).setAlpha(0.8);
      quem.setAlpha(1);
      this.mao = { x: x + 14 * e, y: this.chao - 150 * e };
      this.ang = Phaser.Math.DegToRad(58);
      this.vIdeal = this.velocidadeIdeal(this.mao.x, this.mao.y, this.ang);
      // ponto da barra que dá a força certa (muda a cada arremesso); 3 pontos: verde mais estreito
      this.ideal = Phaser.Math.FloatBetween(0.3, 0.8);
      this.folga = tres ? 0.035 : 0.05;
      this.zona.setPosition(this.barra.x + this.barra.w * (this.ideal - this.folga), this.barra.y).setSize(this.barra.w * this.folga * 2, this.barra.h);
      this.forca = 0; this.sentido = 1;
      this.velBarra = 0.9 + Math.min(this.feitos.eu + this.feitos.ele, 8) * 0.06;   // fica um pouco mais rápida
      Object.assign(this.b, { x: this.mao.x, y: this.mao.y, vx: 0, vy: 0 });
      this.estado = 'mirando';
      if (this.vez === 'eu') this.msg.setText('Sua vez! Vale ' + this.valor + ' pontos.\nAperte ESPAÇO no verde.');
      else {
        this.msg.setText('Vez de ' + this.nomeDele() + ' (vale ' + this.valor + ')');
        // o NPC "aperta" quando a barra passa perto do ponto que ele escolheu (às vezes erra)
        this.alvoIA = Phaser.Math.Clamp(this.ideal + Phaser.Math.FloatBetween(-0.12, 0.12), 0.02, 0.98);
        this.esperaIA = Phaser.Math.FloatBetween(0.9, 1.8);
      }
    }
    apertou() {
      if (this.estado === 'fim') { this.reiniciar(); return; }
      if (this.estado === 'mirando' && this.vez === 'eu') this.arremessar();
    }
    arremessar() {
      // força = velocidade ideal * (1 + diferença na barra * 0,6); forte demais pesa mais
      // (senão a bola batia na tabela e caía na cesta quase sempre)
      const dif = this.forca - this.ideal;
      const v = this.vIdeal * (1 + dif * (dif > 0 ? 1.1 : 0.6));
      this.b.vx = Math.cos(this.ang) * v; this.b.vy = -Math.sin(this.ang) * v;
      this.estado = 'voando';
      this.tempo = 0; this.cesta = false;
      this.msg.setText('');
      tocPingPong(260, 0.08, 0.2);
    }
    terminarArremesso() {
      if (this.estado !== 'voando') return;
      this.estado = 'resultado';
      this.feitos[this.vez]++;
      if (this.cesta) this.pontos[this.vez] += this.valor;
      const eu = this.vez === 'eu';
      this.msg.setText(this.cesta ? (eu ? 'CESTA! +' + this.valor + ' 🏀' : 'Cesta de ' + this.nomeDele() + '! +' + this.valor)
        : eu ? 'Errou! ' + (this.forca > this.ideal ? '(forte demais)' : '(fraco demais)') : this.nomeDele() + ' errou!');
      this.atualizarPlacar();
      this.time.delayedCall(1300, () => {
        if (this.feitos.eu >= ARREMESSOS_BASQUETE && this.feitos.ele >= ARREMESSOS_BASQUETE) {
          this.estado = 'fim';
          const eu = this.pontos.eu, ele = this.pontos.ele;
          this.msg.setText((eu > ele ? 'Você venceu! 🏀' : eu < ele ? this.nomeDele() + ' venceu!' : 'Empate!') + '\nVocê ' + eu + ' x ' + ele + ' ' + this.nomeDele() + '\n\nESPAÇO: jogar de novo · ESC: sair');
          return;
        }
        this.vez = this.vez === 'eu' ? 'ele' : 'eu';
        this.prepararArremesso();
      });
    }
    sair() {
      const r = { eu: this.pontos.eu, ele: this.pontos.ele, terminou: this.estado === 'fim' };
      this.scene.stop();
      this.dados.aoFim(r);
    }
    // bola contra um ponto (ponta do aro): empurra para fora e quica
    bater(px, py) {
      const b = this.b, dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
      if (d >= this.RB || !d) return;
      const nx = dx / d, ny = dy / d;
      b.x = px + nx * this.RB; b.y = py + ny * this.RB;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; tocPingPong(700, 0.05, 0.2); }
    }
    update(_, dt) {
      dt = Math.min(dt, 40) / 1000;
      const b = this.b, e = this.esc;
      if (this.estado === 'mirando') {
        this.forca += this.sentido * this.velBarra * dt;
        if (this.forca > 1) { this.forca = 1; this.sentido = -1; }
        if (this.forca < 0) { this.forca = 0; this.sentido = 1; }
        if (this.vez === 'ele') {
          this.esperaIA -= dt;
          if (this.esperaIA <= 0 && (Math.abs(this.forca - this.alvoIA) < 0.03 || this.esperaIA < -4)) this.arremessar();
        }
      } else if (this.estado === 'voando') {
        this.tempo += dt;
        // passos pequenos, para a bola não atravessar o aro
        const passos = 4, h = dt / passos;
        for (let i = 0; i < passos; i++) {
          const yAntes = b.y;
          b.vy += this.G * h;
          b.x += b.vx * h; b.y += b.vy * h;
          this.bater(this.aro.frente, this.aro.y);
          this.bater(this.aro.tras, this.aro.y);
          // tabela
          if (b.vx > 0 && b.x + this.RB > this.tabelaX - 4 * e && b.y > this.tabela.topo && b.y < this.tabela.base && b.x < this.tabelaX + 6 * e) {
            b.x = this.tabelaX - 4 * e - this.RB; b.vx = -b.vx * 0.85; tocPingPong(300, 0.05, 0.2);
          }
          // cesta: passou de cima para baixo pelo meio do aro
          if (!this.cesta && b.vy > 0 && yAntes < this.aro.y && b.y >= this.aro.y && b.x > this.aro.frente + this.RB * 0.6 && b.x < this.aro.tras - this.RB * 0.6) {
            this.cesta = true; b.vx *= 0.3; tocPingPong(880, 0.25, 0.22);
          }
          // chão
          if (b.y > this.chao - this.RB) { b.y = this.chao - this.RB; b.vy = -Math.abs(b.vy) * 0.55; b.vx *= 0.8; }
        }
        const parou = b.y >= this.chao - this.RB - 1 && Math.abs(b.vy) < 120 * e;
        if (this.tempo > 4 || parou || b.x > this.scale.width + 40 || b.x < -40 || (this.cesta && this.tempo > 0.4 && b.y > this.aro.y + 60 * e))
          this.terminarArremesso();
      } else if (this.estado === 'resultado') {
        b.vy += this.G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > this.chao - this.RB) { b.y = this.chao - this.RB; b.vy = -Math.abs(b.vy) * 0.5; b.vx *= 0.8; }
      }
      this.marcador.setX(this.barra.x + this.barra.w * this.forca);
      this.bola.setPosition(b.x, b.y).setRotation(this.bola.rotation + (b.vx * dt) / this.RB).setVisible(this.estado !== 'fim');
    }
  }

  // Ampliação sempre inteira (1x, 2x, 3x...): com ampliação quebrada (ex.: 2,9x)
  // uns pixels viram 2 pixels da tela e outros 3, e tudo tremeluz ao andar.
  // A área de jogo se ajusta à janela, mostrando por volta de LARGURA x ALTURA.
  function zoomInteiro() {
    return Math.max(1, Math.round(Math.min(innerWidth / LARGURA, innerHeight / ALTURA)));
  }
  function tamanhoDaTela() {
    const z = zoomInteiro();
    return { z, w: Math.ceil(innerWidth / z), h: Math.ceil(innerHeight / z) };
  }

  // ---------- controle (gamepad) e toque (celular/tablet) ----------
  // Os dois viram os mesmos comandos do teclado: o movimento entra direto no
  // moverJogador() (entradaExtra) e os botões "apertam" as teclas (E, Enter, Esc,
  // setas), então conversas, menus e pausa funcionam do mesmo jeito.
  //   Controle: analógico/direcional anda (nos menus, escolhe) · A fala/avança/confirma ·
  //             B segurado corre (nos menus, volta) · Start pausa
  //   Toque:    analógico na esquerda · botões E, Correr (segurar) e pausa na direita
  const ZONA_MORTA = 0.35;
  const toque = { dx: 0, dy: 0, correr: false };
  const controle = { dx: 0, dy: 0, correr: false, antes: {} };
  function entradaExtra() {
    const usa = (a, b) => (Math.abs(a) > Math.abs(b) ? a : b);
    return { dx: usa(toque.dx, controle.dx), dy: usa(toque.dy, controle.dy), correr: toque.correr || controle.correr };
  }
  const TECLAS = { e: ['e', 'KeyE', 69], enter: ['Enter', 'Enter', 13], esc: ['Escape', 'Escape', 27],
    cima: ['ArrowUp', 'ArrowUp', 38], baixo: ['ArrowDown', 'ArrowDown', 40] };
  function apertar(nome) {
    const [key, code, keyCode] = TECLAS[nome];
    const op = { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true };
    document.dispatchEvent(new KeyboardEvent('keydown', op));
    document.dispatchEvent(new KeyboardEvent('keyup', op));
  }

  // Lê o primeiro controle a cada quadro da tela (funciona também nos menus).
  function lerControle() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const p = pads[0];
    if (p) {
      const b = i => !!(p.buttons[i] && p.buttons[i].pressed);
      let dx = p.axes[0] || 0, dy = p.axes[1] || 0;
      if (b(14)) dx = -1; if (b(15)) dx = 1; if (b(12)) dy = -1; if (b(13)) dy = 1;   // direcional
      const novo = (nome, ativo) => { const era = controle.antes[nome]; controle.antes[nome] = ativo; return ativo && !era; };
      const ap = { a: novo('a', b(0)), b: novo('b', b(1)), start: novo('start', b(9)),
        cima: novo('cima', dy < -0.5), baixo: novo('baixo', dy > 0.5), esq: novo('esq', dx < -0.5), dir: novo('dir', dx > 0.5) };
      const cadastro = !document.getElementById('cadastro').hidden;
      controle.dx = menuAberto ? 0 : dx; controle.dy = menuAberto ? 0 : dy;
      controle.correr = !menuAberto && b(1);
      if (cadastro) {                       // tela inicial: escolhe a série e começa
        const botoes = [...document.querySelectorAll('#cadastroSeries button')];
        const atual = botoes.findIndex(x => x.getAttribute('aria-checked') === 'true');
        if (ap.esq || ap.dir) botoes[Math.max(0, Math.min(botoes.length - 1, (atual < 0 ? 0 : atual + (ap.dir ? 1 : -1))))].click();
        if (ap.a) document.getElementById('cadastroCaixa').requestSubmit();
      } else if (menuAberto) {              // menus: setas, confirmar, voltar
        if (ap.cima) apertar('cima');
        if (ap.baixo) apertar('baixo');
        if (ap.a) apertar('enter');
        if (ap.b || ap.start) apertar('esc');
      } else {                              // jogando: falar/avançar e pausa
        if (ap.a) apertar('e');
        if (ap.start) apertar('esc');
      }
    }
    requestAnimationFrame(lerControle);
  }

  // Controles na tela para celular/tablet. Aparecem sozinhos em aparelhos com toque;
  // ?toque=1 na URL força aparecer, ?toque=0 esconde.
  function prepararToque() {
    const pedido = PARAMS.get('toque');
    const temToque = pedido ? pedido === '1' : ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (!temToque) return;
    const el = id => document.getElementById(id);
    document.body.classList.add('toque');
    el('toque').hidden = false;
    // analógico: a distância do dedo ao centro vira a direção (-1 a 1)
    const base = el('toqueAnalogico'), alavanca = el('toqueAlavanca'), R = 50;
    let dedo = null, cx = 0, cy = 0;
    const mover = e => {
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      alavanca.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
      toque.dx = dx / R; toque.dy = dy / R;
    };
    base.addEventListener('pointerdown', e => {
      dedo = e.pointerId;
      const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      try { base.setPointerCapture(dedo); } catch (erro) { /* ponteiro que não dá para prender: segue sem */ }
      mover(e); e.preventDefault();
    });
    base.addEventListener('pointermove', e => { if (e.pointerId === dedo) mover(e); });
    const soltar = e => { if (e.pointerId !== dedo) return; dedo = null; toque.dx = toque.dy = 0; alavanca.style.transform = ''; };
    base.addEventListener('pointerup', soltar);
    base.addEventListener('pointercancel', soltar);
    // botões
    const correr = el('toqueCorrer');
    correr.addEventListener('pointerdown', e => { toque.correr = true; correr.classList.add('apertado'); e.preventDefault(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => correr.addEventListener(t, () => { toque.correr = false; correr.classList.remove('apertado'); }));
    el('toqueAcao').addEventListener('pointerdown', e => { apertar('e'); e.preventDefault(); });
    el('toquePausa').addEventListener('pointerdown', e => { apertar('esc'); e.preventDefault(); });
  }

  function iniciar(elemento) {
    prepararUI();
    prepararToque();
    requestAnimationFrame(lerControle);
    addEventListener('gamepadconnected', () => mostrarAviso('🎮 Controle conectado', 'A fala · B corre · Start pausa'));
    const tela = tamanhoDaTela();
    jogo = new Phaser.Game({
      type: Phaser.AUTO,
      parent: elemento,
      width: tela.w,
      height: tela.h,
      pixelArt: true,
      roundPixels: true,
      backgroundColor: '#000000',
      physics: { default: 'arcade', arcade: { debug: false } },
      scale: { mode: Phaser.Scale.NONE, zoom: tela.z },
      scene: [Inicio, Mundo, Som, PingPong, Pebolim, Futsal, Basquete]
    });
    addEventListener('resize', () => {
      const t = tamanhoDaTela();
      jogo.scale.resize(t.w, t.h);
      jogo.scale.setZoom(t.z);
    });
    return jogo;
  }

  return { registrarBloco, carregarBloco, iniciar, zoomInteiro, blocos, memoria, pngs, dialogos, conteudos: conteudoPronto, som, relogio,
    get jogo() { return jogo; } };
})();
