# Prova por troca ou mutação precisa de sanidade, restauração e cobertura por cláusula

Casos reais: comparação feita trocando o arquivo de layout pelo da branch alvo deu "5 de 5
iguais"; uma sonda que só o layout novo entende mostrou que o app ainda servia o antigo
(recompilação em tempo de execução não recarregou), e a comparação tinha medido a branch
contra ela mesma; script de prova que converte fins de linha caiu no meio ao abrir um arquivo
em uso por outro processo, e o `trap` de restauração leu a lista da rodada anterior,
prestes a gravar backups antigos por cima de arquivos commitados; oito mutantes escolhidos a
partir dos testes que o autor lembrava foram mortos e declarados "provados", e um revisor que
derivou um mutante por cláusula da regra (gatilho, escopo, ordem de motivo, modo de
arredondamento) achou 8 sobreviventes; checagem nova numa suíte de 10 minutos referenciando um
dado que não tinha o formato suposto, descoberta só no fim da rodada.

**Why:** prova que troca algo precisa garantir que a troca valeu, que dá para desfazê-la e que
o conjunto de trocas cobre a regra, não a memória de quem escreveu os testes.

**How to apply:** (1) sanidade antes: escolha um sinal que só a versão trocada produz e confira
esse sinal antes de comparar; (2) lista de restauração: zere no começo, acrescente cada arquivo
só depois que a escrita dele der certo, instale o `trap` antes da conversão e saia com erro se
ela falhar (`|| exit 1`); depois, `git status` e `git diff --ignore-cr-at-eol --stat`; (3)
script que escreve em arquivo não pode reexecutar quando importado: proteja o ponto de entrada;
(4) liste as cláusulas da regra e escreva um mutante por cláusula, aplicando sobre o original e
restaurando com conferência byte a byte; mutante sobrevivente vira teste; (5) checagem nova de
suíte longa roda antes como sonda isolada de segundos, com os mesmos seletores e chaves, e o
formato de cada dado lido é conferido na origem.
