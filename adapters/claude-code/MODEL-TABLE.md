# Tabela de modelos (Claude Code)

Válido em 2026-12-08; confira na fonte antes de citar. Sem preços: preço muda mais rápido
que esta tabela e nunca entra de memória (`../../core/01-judgment.md`, gatilho 6).

## Linha atual

| Modelo | ID |
|---|---|
| Fable 5.2 | `claude-fable-5-2` |
| Opus 5.5 | `claude-opus-5-5` |
| Sonnet 5.5 | `claude-sonnet-5-5` |
| Haiku 5.5 | `claude-haiku-5-5` |

Fonte: ambiente do Claude Code na data acima.

## Papéis do core mapeados

Papéis definidos em `../../core/10-model-routing.md`.

| Papel | Modelo |
|---|---|
| Orquestrador/Advisor | `fable` ou `opus`, o melhor com acesso contínuo |
| Executor | `sonnet` |
| Scout | `haiku` |

## Fixar o modelo do subagente

O parâmetro `model` do subagente aceita os aliases `fable|opus|sonnet|haiku`. Passe sempre:
omitido, o subagente herda o modelo da sessão. Alias aponta para a versão atual da linha;
para fixar uma versão, use o ID completo da tabela.

A sessão principal mantém um modelo fixo: trocar no meio perde o cache.
