<!-- AGENTIC-OS-CONTEXT -->
<!-- /AGENTIC-OS-CONTEXT -->

@AGENTS.md

# <NOME DO PROJETO>. Instruções do time para o Claude Code

> Este arquivo é versionado e vale para o time inteiro. Preferência pessoal vai em
> `CLAUDE.local.md`, que fica fora do git. O bloco gerado acima é mantido por
> `agentic-os context adapters`: não edite entre os marcadores.

## Princípios

- <princípio 1 do time, ex.: menor diff que resolve; cada linha alterada rastreia até o pedido>
- <princípio 2, ex.: causa raiz antes do fix, com evidência arquivo:linha>
- <princípio 3, ex.: teste antes do código de produção>

## Carregamento sob demanda

Carregue o arquivo só quando a situação pedir. O que não está na tabela não precisa entrar no contexto.

| Quando | Carregue |
|---|---|
| Tarefa de código (bug, feature, refactor, review) | `/task` |
| Regra de negócio, domínio ou área sensível | `knowledge/START-HERE.md` |
| Retomar trabalho de outra sessão | <arquivo de handoff do projeto> |
| <situação do projeto> | <arquivo ou comando> |
