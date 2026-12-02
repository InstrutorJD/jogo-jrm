# Alterações na organização dos personagens

Os arquivos de `personagens/` foram agrupados em subpastas. Sprites PNG e spritesheets foram mantidos, assim como os arquivos ZIP com quadros individuais.

## Pastas criadas

- `alunoNpc1/`, `alunoNpc2/`, `alunoNpc3/` e `alunoNpc4/`
- `jairon/`, `jose/`, `josimar/`, `lara/`, `seuZe/` e `vanessa/`
- `tiaSuzana/` (arquivos ZIP de quadros individuais)
- `personagem-43631/`, `personagem-43659/`, `personagem-43660/` e `personagem-43661/`


Os arquivos sem um nome de personagem identificável foram agrupados usando o nome original do arquivo como pasta. Assim, nenhum deles foi descartado nem associado a um personagem por suposição.

## Exemplos

- `personagens/lara/lara.png` e `personagens/lara/lara-sheet.png`
- `personagens/jose/jose.png` e `personagens/jose/josemoreira-sheet.png`
- `personagens/josimar/josimar.png` e `personagens/josimar/diretor-josimar-sheet.png`
- `personagens/tiaSuzana/suzana_caixa_quadros_individuais.zip`

O jogo e a capa foram atualizados para carregar o sprite principal pelo caminho `sprites/personagens/<id>/<id>.png`. Os arquivos extras, como sheets e ZIPs, ficam junto do personagem correspondente para facilitar a edição.
