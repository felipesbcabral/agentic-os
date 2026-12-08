# Brief de subagente: modelo, scripts, esperas e estado pronto

Casos reais: criador e revisor lançados sem `model` herdaram o modelo caro da sessão, e cada
retomada releu de 270 a 360 mil tokens; um revisor novo em modelo médio, com escopo fechado,
fez a mesma conferência com 143 mil; heredoc para Python (`python - <<'EOF'`) deixou o
interpretador lendo a entrada para sempre, e um laço `until ... sleep` sem limite nunca
terminou, e o painel mostrou tarefas "rodando há 9 horas" que eram restos de dois subagentes que
já tinham entregado; a proibição de heredoc estava escrita no brief e a própria sessão
reincidiu duas vezes, mostrando que regra em prosa não dispara; quatro subagentes de modelo
pequeno mediram em paralelo no navegador, e o que precisava chegar a um estado desconhecido
gastou 42 chamadas sem chegar, enquanto dois números não bateram porque o menu recolheu depois
do redimensionamento.

**Why:** o subagente faz o que o brief e o ambiente permitem: modelo omitido herda o mais caro,
espera sem teto vira processo órfão e modelo pequeno executa sonda bem, mas não descobre
caminho em tela desconhecida.

**How to apply:** (1) toda chamada de subagente leva modelo explícito (médio para executar e
revisar, caro só para decisão difícil, pequeno para busca) e não se retoma por mensagem um
subagente que rodou no modelo caro: crie outro com brief curto; (2) o brief proíbe heredoc para
Python e Node (script em arquivo, rodado como arquivo) e exige limite em toda espera
(`timeout 600 ...` ou contador de voltas); (3) agente que reporta "esperando trabalho de fundo"
depois de entregar: liste os processos pela pasta do trabalho e pela idade, confira a linha de
comando e encerre a árvore pelo PID raiz; (4) no navegador, deixe a tela no estado certo ou dê o
seletor exato, cole a sonda inteira no brief, devolva só números, fixe uma aba por agente e o
tamanho de janela, e trate o achado como seu só após sonda própria e captura olhada.
