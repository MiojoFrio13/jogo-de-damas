# Damas

Jogo de damas com regras brasileiras, para jogar no navegador, no PC ou no celular.

**Jogar:** https://miojofrio13.github.io/jogo-de-damas/

## O que dá pra fazer

- Jogar contra o computador em três níveis (fácil, médio e difícil), de brancas ou de pretas.
- Jogar em duas pessoas no mesmo aparelho.
- Desfazer lances, pedir dica e ligar ou desligar o som.
- Ver o histórico dos lances e o placar de peças e damas.

## Regras (damas brasileiras)

- Tabuleiro 8x8, 12 peças para cada lado, as brancas começam.
- A peça comum anda uma casa na diagonal para a frente, mas captura para a frente e para trás.
- Captura é obrigatória, e vale a jogada que captura mais peças (lei da maioria).
- Captura múltipla: a peça continua pulando enquanto puder. As peças capturadas saem só no fim do lance e não podem ser puladas duas vezes.
- A peça vira dama quando termina o lance na última linha. Se só passar por ela no meio de uma captura, continua peça comum.
- A dama anda e captura várias casas na diagonal e escolhe onde parar depois da peça capturada.
- Perde quem ficar sem jogada. Empate depois de 20 lances seguidos só com damas e sem captura.

## Efeitos

Peças de marfim e obsidiana com brilho e sombra, movimento animado com rastro, destaque das jogadas possíveis, peças a capturar tremendo, explosão de partículas e estilhaços na captura, coroa dourada com onda de luz ao virar dama e confete na vitória. Com "reduzir movimento" ligado no sistema, os efeitos ficam mais leves.

## Como abrir

Basta abrir o link acima. Para rodar no próprio PC, baixe o repositório e abra o `index.html` no navegador. Não precisa instalar nada.

## Arquivos

- `index.html`: página e visual.
- `engine.js`: regras e inteligência do computador (busca minimax com poda alfa-beta).
- `app.js`: interface, animações, partículas e sons.
- `testes/regras.test.js`: testes das regras e da IA. Rode com `node testes/regras.test.js`.

## Licença

MIT. Veja o arquivo `LICENSE`.
