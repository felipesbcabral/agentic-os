# Perícia em git: a marca, o filtro e o estado podem enganar

Casos reais: a marca de commit de fronteira do `git blame` (`^` antes do hash) só aparece na
saída padrão; com `--porcelain` ela vira uma linha `boundary` no cabeçalho, e um laço
classificou 291 de 291 diagnósticos como "linha do PR" (o certo era 173 e 118), só notado
porque 100% era implausível; `git log --merges --ancestry-path <sha>..alvo | tail -1` devolveu
um PR sem relação com o commit, porque back-merges entre branches longas fazem o caminho de
ancestralidade cruzar merges alheios; o estado de merge de um PR ("sem conflito", gate verde)
vale para o commit do alvo no momento da avaliação, não para a ponta atual, e dois PRs
"mergeáveis" conflitavam em 3 arquivos contra o alvo do dia; filtro de saída de log omite
commits de merge, e a contagem de promoções de um ano saiu 1 de 9.

**Why:** cada ferramenta resume, filtra ou congela uma visão do histórico, e o resultado
parece dado. Um número redondo ou uma lista curta demais costuma ser checagem quebrada.

**How to apply:** (1) antes do laço de blame, rode-o numa linha sabidamente antiga e confirme
que ela vem com `^`; use a saída padrão e trate 0% ou 100% como falha da checagem; (2) PR de um
commit: `git log --first-parent --merges --reverse --ancestry-path <sha>..alvo | head -1`;
vazio = entrou por outra branch longa, e então `git branch -r --contains <sha>` e a lista de PRs
concluídos por branch de origem; nunca afirme "PR #N" sem esse check; (3) antes de dizer que um
PR pode ser concluído, compare o commit-alvo que o host avaliou com a ponta atual, meça com
`git merge-tree --write-tree --name-only` e leia as políticas; (4) contagem ou histórico que
vira afirmação usa a saída sem filtro do git (sem o resumo do proxy), com o ref confirmado por
`git rev-parse` depois de um fetch forçado.
