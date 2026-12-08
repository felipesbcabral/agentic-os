# BOOTSTRAP. Converta o agentic-os para ESTE projeto

Você (IA) recebeu este documento dentro de um projeto novo. Sua tarefa: instanciar o
sistema agentic-os calibrado pra ESTE repo/estudo/domínio. O resultado é um conjunto
pequeno de arquivos no projeto, não uma cópia do repo inteiro (regra de ouro: aponta,
não contém).

Tempo esperado: 1 sessão. Pergunte pouco e em lote; proponha defaults com recomendação.

Instalação mecânica: `npx github:felipesbcabral/agentic-os init --harness <claude-code|codex|any>`
copia o método para `.agentic-os/`, cria `AGENTS.md`, `knowledge/` e, no Claude Code,
`CLAUDE.md`, `CLAUDE.local.md` e os hooks de contexto. Este documento é a calibração que
vem depois: transforma a estrutura vazia num sistema que conhece ESTE projeto. Sem o
`npx`, crie os mesmos arquivos à mão a partir de `templates/`.

```mermaid
flowchart TD
  A[Dev abre a IA na pasta do projeto] --> B{Pasta tem código?}
  B -- não --> C[Fase 0.5: problema real, quem sofre, evidência]
  C --> D[Diagrama ponta a ponta e critérios antes da stack]
  D --> E{Humano aprova o desenho?}
  E -- não --> C
  E -- sim --> F[Escolhe a stack e cria o primeiro teste: gate provisório]
  B -- sim --> G[Fase 0: detecta stack e o gate mais estreito]
  G --> H{Gate roda?}
  H -- verde --> K
  H -- vermelho --> I[Documenta o baseline vermelho, sem fingir verde]
  H -- não existe --> J[Declara gate humano no AGENTS.md]
  F --> K[Fase 1: entrevista em uma rodada]
  I --> K
  J --> K
  K --> L{AGENTS.md ou CLAUDE.md já existe?}
  L -- sim --> M[RESTRUCTURE: inventário e mapa aprovado, nunca sobrescreve]
  L -- não --> N[Cria do template]
  M --> O[Fase 3: prova de vida, gate colado e micro-tarefa]
  N --> O
  O --> P{Gate verde?}
  P -- não --> Q[Para e mostra o diff ao humano]
  P -- sim --> R[Entrega: arquivos, prova e 3 próximas tarefas]
```

## Fase 0. Reconhecimento (read-only, sem perguntar nada ainda)

0. A pasta tem código ou só arquivos do instalador? Sem código = projeto do zero: pule
   para a Fase 0.5. Não há stack para detectar nem gate para rodar ainda.
1. Detecte a stack (arquivos-marcador: package.json, pyproject.toml, Cargo.toml, go.mod,
   *.csproj, Makefile...) e o comando de teste/build/lint mais ESTREITO que reprova
   trabalho ruim. Rode 1x pra confirmar baseline (verde ou documente o vermelho atual).
2. Leia o que já existe de instrução (`AGENTS.md`, `CLAUDE.md`, `README`, docs/):
   NÃO sobrescreva trabalho humano; o bootstrap COMPLEMENTA. Instrução espalhada ou pasta
   sem esqueleto: siga `RESTRUCTURE.md` antes da Fase 2.
3. Liste as zonas de risco do domínio: o que aqui é irreversível? o que é dado de
   produção? o que toca dinheiro/auth/terceiros? (vira zona proibida local)
4. Identifique o tipo de projeto: código de produção / estudo-aprendizado / escrita /
   pesquisa / dados. Isso calibra QUAIS peças instalar (tabela na Fase 2).

## Fase 0.5. Planejamento antes do código (só em projeto do zero)

Regra: nenhum scaffold, dependência ou código de produto antes da aprovação do desenho.

1. **Problema real** (`../core/06-plan-loop.md`, Step 0): qual é, quem sofre, com que
   frequência, que evidência existe (dado medido, não impressão), qual a causa e o que
   quem usa disse. Desconhecido fica marcado como `[FALTA: ...]`, nunca inventado.
2. **Diagrama ponta a ponta** em Mermaid: componentes, fluxo de uma requisição com ida e
   volta, o que acontece em cada erro.
3. **Critérios antes da stack**: restrições e requisitos que decidem a escolha, registrados
   ANTES de propor tecnologia. Compare 2 alternativas e diga qual escolheria e por quê.
4. **Aprovação explícita** do humano. Silêncio ou fim de sessão não é aprovação.
5. Aprovado: grave a decisão em `knowledge/decisions/` (formato ADR), crie o esqueleto da
   stack e o PRIMEIRO teste, que precisa reprovar. Esse comando vira o gate da Fase 2.

## Fase 1. Entrevista mínima (UMA rodada de perguntas)

Pergunte apenas o que o reconhecimento não respondeu, com recomendação por item:
- Objetivo do projeto em 1 frase (vira o norte anti goal-drift).
- Invariantes inegociáveis do domínio (ex.: "nunca tocar tabela X", "dados de cliente
  não saem daqui", "regra fiscal Y é lei").
- Onde mora a verdade do negócio hoje (tickets? planilha? cabeça de alguém?). Alimenta
  o corpus.
- Gate preferido se houver mais de um candidato.

## Fase 2. Instanciar (o que criar, por tipo de projeto)

| Peça | Código produção | Estudo | Escrita/pesquisa |
|---|---|---|---|
| `AGENTS.md` (índice + invariantes) | SIM | SIM | SIM |
| Gate fixado (comando absoluto) | SIM | SIM (exercícios/teste) | adaptado (checklist/rubrica) |
| `knowledge/rules/` (corpus) | SIM (nasce vazio) | opcional | opcional |
| `.loop/` (state files) | SIM | SIM | SIM |
| Memória (índice + arquivos) | SIM | SIM | SIM |
| Lessons semeadas | SIM | SIM | SIM |
| `CLAUDE.md` + `CLAUDE.local.md` (Claude Code) | SIM | SIM | SIM |
| Camada de contexto (CLI `context` + hook) | SIM | opcional | opcional |

Passos:

1. **Crie `AGENTS.md`** do template (`templates/AGENTS.template.md`): índice curto com
   objetivo, stack, gate exato, invariantes/zonas proibidas locais, ponteiros pro
   agentic-os. Só rotas, até 60 linhas fora do bloco gerado (`context verify` avisa acima
   disso); detalhe mora em arquivo apontado.
2. **Fixe o gate** validado na Fase 0 dentro do `AGENTS.md` (comando literal, caminho
   absoluto). Sem gate possível → declare isso explicitamente e defina o substituto
   humano (review manual). Não finja verificação.
3. **Semeie o corpus** (`knowledge/` conforme `../core/09-context-engineering.md`):
   `START-HERE.md` + `rules/` vazio + `areas.json` com as áreas óbvias. Cada regra de
   negócio descoberta daqui pra frente vira `BR-*.json/.md` no mesmo diff que a tocou.
4. **Semeie as lessons**: copie `../lessons/` pra memória do projeto (ou referencie o
   repo). São erros já pagos; não os pague de novo.
5. **Crie a memória**: índice vazio + primeira memória (`project`: objetivo, decisões da
   Fase 1, data absoluta).
6. **Registre os protocolos disponíveis** no `AGENTS.md`: loop (`core/05`), plan-loop
   (`core/06`), grafo (`core/07`), por referência, não por cópia.
7. **Mapeie as áreas** em `knowledge/areas.json` (paths e comandos de gate de cada área) e
   registre as invariantes da Fase 1 como regras em `knowledge/rules/`. Depois rode
   `node .agentic-os/bin/agentic-os.mjs context adapters`: o bloco gerado no topo do
   `AGENTS.md` passa a listar as invariantes críticas (o `CLAUDE.md` recebe pelo
   `@AGENTS.md`, sem segunda cópia). Regra de negócio
   mora em `knowledge/`, nunca escrita à mão no `AGENTS.md` ou no `CLAUDE.md`.
8. **Preferências pessoais** (idioma, modelo, perfil do leitor) vão no `CLAUDE.local.md`,
   fora do git. O que vale para o time vai no `CLAUDE.md`/`AGENTS.md`.

## Fase 3. Prova de vida (não encerre sem isto)

1. Rode o gate e COLE o resultado.
   Camada de contexto instalada: `node .agentic-os/bin/agentic-os.mjs context verify` e cole
   a última linha (`VERIFY: PASS`). Regra crítica sem teste marcado reprova: marque o teste
   com o ID da regra ou rebaixe a regra para `proposed`. O mesmo `verify` reprova link
   quebrado em `AGENTS.md`, `CLAUDE.md` e `knowledge/`.
2. Teste de leitura: um agente sem memória abre o `AGENTS.md` e, com no máximo mais duas
   leituras, sabe onde está e para onde ir. Não sabe: mova arquivos, não escreva mais texto.
3. Execute 1 micro-tarefa real de ponta a ponta (projeto do zero: fazer o primeiro teste da
   Fase 0.5 passar) usando o loop (`core/05`): find → act →
   gate → record. Pode ser trivial (um teste novo, uma correção pequena).
4. Mostre ao humano: arquivos criados, gate provado, micro-tarefa entregue, e as
   3 primeiras tarefas sugeridas.

## Regras do bootstrap

- NUNCA sobrescreva `AGENTS.md`/`CLAUDE.md`/README existente. Proponha merge pelo `RESTRUCTURE.md`.
- NUNCA commit/push sem pedido explícito.
- Projeto de outra pessoa/empresa: respeite as regras DELE; o agentic-os é o seu método,
  não uma imposição ao repo (os arquivos podem ficar gitignored/locais se o time não opta).
- Harness com tooling (Claude Code/Codex): após o bootstrap, sugira também o adapter
  (`../adapters/<harness>/INSTALL.md`). Harness texto-puro: o sistema já funciona só com
  os arquivos criados + `../adapters/any-llm/PROTOCOL.md` na conversa.
