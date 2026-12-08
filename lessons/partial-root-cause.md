# Causa raiz parcial: o fix que explica só parte das ocorrências

Casos reais: o fix de um chamado nasceu do caminho que os logs mostravam; ao validar, apareceram
um segundo caminho com o mesmo defeito (renomear o valor padrão) e uma saída pela própria tela
(remover e adicionar de novo) que dispensava o UPDATE em produção proposto; um estado novo
(a tela aplicada) foi gravado só no caminho de navegação, e o caminho "tentar de novo" do aviso
abria a tela sem atualizá-lo, então a falha seguinte devolvia a URL de uma tela que não estava
na tela; uma zeragem de marca num banco de homologação foi seguida de consultas com horário
suposto da troca, e cinco consultas foram gastas atrás de uma hipótese falsa porque a troca
entrou depois do job das 18:40.

**Why:** o teste RED cobriu o cenário do relatório, não o conjunto de escritores do campo nem o
conjunto de leitores do estado novo. Medir antes e depois exige o instante exato da mudança, e
a ordem das chamadas não o fornece.

**How to apply:** (1) fix que explica só parte das ocorrências é trace incompleto: continue até
explicar todas; (2) achou a linha culpada: `grep "\.Campo = "` em todo o repositório antes de
propor o fix, e antes de sugerir escrita em produção veja se o próprio fluxo da interface desfaz
o estado; (3) estado novo que outro trecho lê: liste os chamadores da função que o grava, escreva
um teste por caminho que muda o que está na tela antes do verde, e grave o estado só depois do
efeito que ele representa; (4) script que muda estado para medir efeito depois (flag,
configuração, restart) imprime `datetime.utcnow()` na linha do resultado, e a comparação usa só
janelas que começam depois desse horário.
