# Pacotes de tarefa

Pacote de tarefa é o briefing autocontido para um executor que não viu a conversa: outro agente,
outra sessão ou uma pessoa. Um arquivo por tarefa: `<id-ou-slug>.md`.

Modelo base: `.agentic-os/bootstrap/templates/task-packet.template.md`.

## O que todo pacote tem

- Objetivo em uma frase e o estado final verificável.
- Entradas com caminho exato (desta tarefa e de referência), o que pode alterar e o que não carregar.
- Regras acionadas (saída de `context pack`) e o gate da área.
- Um check só, com comando exato e a prova esperada.
- Critério de parada: quando devolver o controle em vez de continuar.

Pacote concluído sai desta pasta ou ganha o status `concluído` no topo. Aprendizado que sobra vira
regra, módulo ou decisão, nunca fica só aqui.
