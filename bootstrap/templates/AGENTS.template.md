<!-- O instalador insere acima o bloco gerado AGENTIC-OS-CONTEXT; não edite o bloco. -->

# <NOME DO PROJETO>. Instruções para agentes

<1 frase: o que o projeto é e o que entrega. É o norte anti goal-drift; o loop relê isto toda volta.>

Stack: <linguagens/frameworks>. Este arquivo só aponta: o detalhe mora nos arquivos da tabela.

## Gate (comando literal, validado em <data>)

```
<comando de build>
<comando de teste focado: alvo estreito, nunca o monorepo>
```

Verde = pode seguir. Vermelho = itera. Prova é colada no chat, nunca prometida.

## Zona proibida (pare e pergunte ao humano)

- <invariante de domínio, ex.: dado write-once, tabela X intocável>
- Universais: credenciais, auth/pagamentos, migrations/schema, infra/deploy, conteúdo público,
  ação irreversível (commit/push/delete).

## Para onde ir

| Situação | Leia |
|---|---|
| Regra de negócio, domínio ou área sensível | [knowledge/START-HERE.md](knowledge/START-HERE.md) |
| Tarefa iterativa com gate | [loop gate-stop](.agentic-os/core/05-loop-engineering.md) |
| Planejar antes de implementar | [plan-loop](.agentic-os/core/06-plan-loop.md) |
| Trabalho que divide em peças independentes | [grafo](.agentic-os/core/07-graph-engineering.md) |
| Fechar solve não-trivial | [nota de aprendizado](.agentic-os/core/08-memory-learning.md) |
| Mensagem para cliente, ticket ou incidente | [escrita](.agentic-os/core/11-writing.md) |
| Reorganizar pasta ou instrução que já existe | [RESTRUCTURE](.agentic-os/bootstrap/RESTRUCTURE.md) |
| Retomar trabalho ou consultar a memória | <caminho do handoff e do índice de memória> |

## Guardrails mecânicos

<hooks e checagens que reprovam sozinhos; ex.: hook de contexto, `context verify` antes do PR>
