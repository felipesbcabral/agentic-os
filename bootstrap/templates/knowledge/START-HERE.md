# Contexto do projeto: comece por aqui

Fonte canônica do conhecimento do projeto. Regra de negócio descoberta entra aqui no MESMO diff
que a descobriu, com teste marcado pelo ID. As invariantes críticas aparecem no bloco gerado do
`AGENTS.md`, montado a partir de `rules/`: não copie a lista para cá.

## Antes de mexer em código

```
node .agentic-os/bin/agentic-os.mjs context pack --task "<o que você vai fazer>"
```

`pack` devolve as regras acionadas, as proibições, o escopo negativo e o gate da área. Pack vazio
significa área não mapeada, não "sem regras": mapeie em `areas.json`.

## Antes de declarar pronto (cole a saída)

```
node .agentic-os/bin/agentic-os.mjs context gate --diff
node .agentic-os/bin/agentic-os.mjs context verify --diff
```

## Precedência quando duas fontes discordam

1. Teste marcado com o ID da regra
2. `rules/`
3. `modules/`
4. `decisions/`
5. `incidents/`
6. Memória de sessão (sem autoridade)

## Mapa da pasta

| Pasta ou arquivo | O que guarda |
|---|---|
| `rules/` | Regras de negócio: `<ID>.json` (máquina) e `<ID>.md` (explicação) |
| `modules/` | Como cada módulo funciona e seus limites |
| `decisions/` | Decisões de arquitetura (ADR) |
| `incidents/` | Incidentes e a regra que cada um gerou |
| `task-packets/` | Pacotes de tarefa para executores sem contexto |
| `areas.json` | Área, paths, gate e regras |
| `config.json` | Globs de arquivos de teste e limite de linhas da entrada (`entryMaxLines`) |
| `schema/rule.schema.json` | Formato da regra |
| `generated/` | Saída da CLI. Não é fonte |
