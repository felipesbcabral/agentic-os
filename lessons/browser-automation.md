# Automação de navegador: estado, eventos e tempo

Casos reais: agente de modelo menor que precisava chegar a um estado (linha editável) gastou 42
chamadas clicando por coordenada e sem ler o atributo que dizia por que a linha estava
travada; o dono do brief chegou em 6 chamadas com `.click()` e um laço sobre o DOM; digitação
sintética (`insertText`) disparou `input` mas nenhum `keypress`, e a máscara de campo, que
vive no `keypress`, não rodou; `dispatchEvent` de `input` num campo `disabled` criou um estado
que o usuário não alcança e gerou um "defeito" falso; `fetch` de exportação, `javascript_tool`
e `browser_batch` cortados em cerca de 30 s (quatro reincidências, inclusive uma espera de
servidor dentro do script do navegador); `location.reload()` restaurou a rolagem anterior e
pareceu regressão, enquanto navegar para a URL deu rolagem 0; `goto(url + "#dark")` logo após
`goto(url)` não recarrega a página, e a captura "escura" saiu clara; máscara de captura
sobrescreveu o original e capturas em escala 0,3 ficaram ilegíveis.

**Why:** a automação não é um usuário: não dispara todos os eventos, não espera o que o
servidor leva, não sabe por que um controle está travado e o navegador guarda estado entre
cargas.

**How to apply:** (1) leia a árvore de acessibilidade, os refs ou o DOM (atributos de trava,
`disabled`, seletor real) antes de qualquer coordenada; (2) sonda de edição registra
`disabled` e o marcador de linha editável antes de editar e repete o caso com clique e
teclado reais; (3) rotina que pode passar de 10 s: dispare sem `await` gravando em
`window.__nome`, devolva "disparado" e leia na chamada seguinte; conte telas vezes espera por
tela, e acima de 20 s divida em duas chamadas; espera de servidor vai no shell, com limite;
(4) rolagem inicial se mede navegando, não recarregando; entre variantes que só mudam hash,
passe por `about:blank` ou use query string; (5) captura sempre em escala 1, olhe cada uma
antes de citar, e a máscara grava em arquivo novo com o original intocado; (6) ao delegar a um
modelo menor, deixe a tela no estado certo e dê a sonda pronta para colar.
