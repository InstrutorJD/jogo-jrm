# Alterações na organização dos tiles

Os arquivos de `tiles/` foram agrupados em subpastas pelo nome do tile. PNGs e projetos Piskel relacionados ficam juntos, e os nomes de origem das versões Piskel foram preservados. Corrigi também dois nomes de PNG para combinar com a pasta: `quardaesportiva.png` virou `quadraesportiva.png`, e `biblioteca..png` virou `biblioteca.png`.

## Pastas criadas

`areadelazer/`, `areaescolar/`, `arvore/`, `biblioteca/`, `cimento/`, `corredor1/`, `corredor2/`, `grama/`, `laboratorio/`, `mesadepingpong/`, `mesadepimbolim/`, `murodelado/`, `pisocorredor1/`, `pisocorredor2/`, `piso/`, `pisodaescola/`, `portaodeabetura/`, `portaodafrente/`, `portaodetras/`, `portaodesaida/`, `quadraesportiva/`, `saladeaula/` e `terra/`.

## Exemplos

- `tiles/grama/grama.png` e `tiles/grama/grama.piskel`
- `tiles/quadraesportiva/quadraesportiva.png` e `tiles/quadraesportiva/quadraesportiva.piskel`
- `tiles/areadelazer/areadelazer.png` e `tiles/areadelazer/areadelazer-20261119-101835.piskel`

O jogo agora carrega cada tile pelo caminho `sprites/tiles/<id>/<id>.png`. As instruções e o leia-me de `sprites/` também foram atualizados com esse formato.
