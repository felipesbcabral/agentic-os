# Relato é alegação: o verde vem do artefato

Casos reais: relatório de entrega afirmou "a skill de revisão não está instalada" de memória,
e ela estava; rodá-la achou 4 defeitos reais; um loop enviou ao checker a saída do gate
reformatada pelo autor (7 linhas condensadas em 4), e o checker não conseguiu reproduzir a
prova; relato de falha de uma sessão filha descartado porque a rodada local deu verde, e o CI
(que roda em outra ordem, num processo só) falhou nos mesmos 5 testes; depois de compactação
de contexto, o resumo omitiu dois itens do brief original, que só reapareceram ao montar a
tabela de conformidade e custaram um commit a mais; diretriz enviada a uma sessão filha
contradisse uma checagem já existente da suíte (uma rodada de cerca de 35 minutos perdida) e
afirmou que um campo "já estava carregado" sem ler o método produtor até o `return`.

**Why:** relato de subagente, resumo de contexto, exit code e log são testemunho de segunda
mão, e o seu próprio resumo também. Síntese perde itens curtos; curadoria reintroduz o viés
que a prova independente existe para eliminar.

**How to apply:** (1) antes de escrever que algo está ausente, rode `ls` ou `Test-Path`; (2) a
cápsula do checker cola o stdout cru completo do comando de gate, e resumo vai só em seção
rotulada como não normativa; (3) saída sem veredito literal (PASS/FAIL) não vale: reproduza
no artefato; relato de falha de outra sessão se reproduz do jeito do CI antes de ser descartado;
(4) antes de fechar etapa, releia o brief original (no transcript, não no resumo) e confira
item a item contra os commits; item sem linha na tabela conta como não feito; (5) antes de
mandar outra sessão mudar comportamento, procure na área o que já está fixado (checagens,
registros de decisão, regra e testes do arquivo que a diretriz manda tocar) e leia o método
produtor inteiro quando disser "o dado já está lá".
