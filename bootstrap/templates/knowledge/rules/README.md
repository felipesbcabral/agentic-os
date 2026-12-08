# Regras

Uma regra de negócio por par de arquivos:

- `BR-<AREA>-<TOPICO>-<NNN>.json`: formato de máquina, validado por `schema/rule.schema.json`.
- `BR-<AREA>-<TOPICO>-<NNN>.md`: o porquê, exemplos e casos de borda, para humanos.

## Campos do JSON

| Campo | Obrigatório | Conteúdo |
|---|---|---|
| `id` | sim | Igual ao nome do arquivo |
| `title` | sim | Título curto |
| `status` | sim | `active` ou `proposed` |
| `criticality` | sim | `critical`, `high` ou `normal` |
| `statement` | sim | A regra em uma ou duas frases |
| `triggers.keywords` | sim | Palavras que roteiam a regra, sem preocupação com acento ou caixa |
| `mustNot` | sim | Proibições explícitas |
| `doesNotApplyWhen` | sim | Quando a regra não se aplica |
| `must` | não | Obrigações positivas |
| `allowedException` | não | Única exceção permitida e quem a autoriza |
| `triggers.paths` | não | Globs de arquivos que também acionam a regra |

## Exemplo

```json
{
  "id": "BR-PAGTO-PARCELA-001",
  "title": "Parcela paga não é recalculada",
  "status": "active",
  "criticality": "critical",
  "statement": "Parcela com status PAGA é histórica: nenhum job ou sync a recalcula.",
  "triggers": { "keywords": ["parcela", "pagamento", "recalcular"] },
  "mustNot": ["Reprocessar parcela PAGA por caminho automático"],
  "doesNotApplyWhen": ["Parcela em aberto"]
}
```

## Prova

Regra `critical` e `active` precisa de teste que contenha o ID literalmente (trait, tag,
`describe` ou comentário). `context verify` reprova sem isso. Regra `proposed` sem teste vira aviso.
