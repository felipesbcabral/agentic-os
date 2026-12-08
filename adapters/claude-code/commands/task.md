---
description: Fluxo de tarefa de código com contexto, teste primeiro, gate e verify. Uso /task <descrição>
---

# /task

Tarefa: $ARGUMENTS

Execute os passos na ordem. Prova é saída COLADA no chat, nunca promessa. Passo que falha para o
fluxo: nomeie o bloqueio e não avance.

1. **Contexto.** Rode `node .agentic-os/bin/agentic-os.mjs context pack --task "<descrição>"` e leia
   o resultado. Regras, proibições, escopo negativo e gate da área valem para o resto do fluxo.
   Pack vazio significa área não mapeada: registre a lacuna em `knowledge/areas.json` e use um gate
   provisório com baseline completa.
2. **Causa raiz ou plano.** Bug: apresente "a causa raiz é X, evidência arquivo:linha" antes de
   escrever código. Feature ou refactor: plano curto com um item por estado final, no formato
   `[passo] -> verify: [checagem]`. Premissa ambígua vem antes do código.
3. **Teste que falha.** Escreva o teste primeiro e rode: ele precisa falhar pelo motivo certo.
   Regra tocada: o ID da regra aparece literalmente no teste. Passou de primeira significa que o
   teste não cobre o que deveria.
4. **Código.** O menor diff que faz o teste passar. Cada linha alterada rastreia até o pedido.
   Zona proibida (mustNot das regras acionadas, credenciais, migração, deploy): pare e pergunte.
5. **Gate.** Rode `node .agentic-os/bin/agentic-os.mjs context gate --diff` e cole a saída.
6. **Verify.** Rode `node .agentic-os/bin/agentic-os.mjs context verify --diff` e cole a saída.
   Termina em `VERIFY: PASS` ou a tarefa não está pronta.
7. **Learning law.** Problema não trivial resolvido: grave a abordagem como nota curta reusável
   (skill `extract-approach`) e, se descobriu regra de negócio, registre em `knowledge/rules/` no
   mesmo diff, com teste marcado. Em seguida rode a skill `self-review`.

Feito significa feito: todos os itens pedidos entregues, com a saída de gate e verify coladas.
Commit, push e deploy só com pedido explícito do usuário.
