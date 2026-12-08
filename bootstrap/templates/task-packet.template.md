# Task packet. <ID do ticket/US>

> Contrato da tarefa para quem não viu a conversa. Seções TODO exigem evidência: preencha
> DURANTE o trabalho, não no fim. Não sobrescreva packet preenchido a mão.

## Enunciado
<o pedido, na língua de quem pediu>

## Entradas (caminhos exatos)
- Desta tarefa: `<arquivo ou saída que o executor trabalha>`
- Referência (vale sempre): `<knowledge/rules/BR-....json, arquivo de padrão a seguir>`
- Pode alterar: `<arquivos>`. O resto é só leitura.

Não carregue: <o que um executor ansioso puxaria à toa: outras áreas, a pasta inteira, histórico>.

## Regras aplicáveis (e POR QUE cada uma roteou)
| Regra | Motivo do roteamento |
|---|---|
| BR-... | trigger "<palavra>" no enunciado |

## Proibido e fora de alcance (mustNot e doesNotApplyWhen: tocar isto é goal-drift)
- <...>

## Casos de teste exigidos
- [ ] <requiredCase 1>: TODO evidência
- [ ] <caso negativo>: TODO evidência

## Check (um comando, veredito colado)
```
<comando de gate>
```
Falhou: pare e devolva o controle.

## Decisões pendentes de humano
- <decisão>: PENDENTE VALIDACAO <nome>
