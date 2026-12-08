# agentic-os

Sistema operacional agêntico portátil: o método completo de trabalhar com IA (julgamento,
execução, loops com gate, grafos de agentes, memória, verificação e escrita), destilado de
meses de uso real em produção, **sem nenhuma dependência de projeto, empresa ou modelo**.

Funciona em qualquer IA que leia markdown: Claude Code, Codex, Gemini, Grok, Kimi, Qwen,
ou a próxima que aparecer. O núcleo é texto puro; adapters dão tooling extra onde o
harness suporta.

## Recibo (por que acreditar)

Auditoria de 60 dias sobre uso real (19 loops com state file, 7 projetos): 10+ bugs
introduzidos pegos por checker ANTES de commit, 5 diagnósticos errados refutados por
verificação adversarial, 8+ PRs de produção, e 3 loops que fecharam com ZERO diff porque
a causa raiz não era código. Números, casos e limites: `docs/RECIBO-2026-08.md`.
Regenere o seu: `node bootstrap/receipt.mjs <raiz-dos-projetos>`. Implementação sem uso
não é recibo: o que ainda não tem execução registrada fica marcado experimental.

## Regra de ouro

**Índice aponta, não contém.** Cada camada mora no próprio arquivo e carrega sob demanda.
Nenhuma IA deve engolir este repo inteiro no contexto: ela carrega o `core/00-manifesto.md`
e navega a partir dele.

## Começar em 1 minuto

Precisa de Node 20 ou mais novo e git (o `npx` clona este repositório).

1. **Instale.** Na pasta do projeto, vazia ou já com código:

   ```
   npx github:felipesbcabral/agentic-os init --harness claude-code   # ou codex, ou any
   ```

   `--dry-run` mostra o que seria feito sem escrever nada.

2. **Confira o que o `init` criou.**

   ```
   AGENTS.md                 # instruções do time; o topo é um bloco gerado do corpus
   CLAUDE.md                 # importa @AGENTS.md, sem repetir o bloco (claude-code)
   CLAUDE.local.md           # preferências pessoais, já no .gitignore (claude-code)
   .agentic-os/              # o método copiado para o projeto: core, lessons, bootstrap, CLI
   .claude/                  # skills, /task e os hooks de contexto (claude-code)
   knowledge/                # START-HERE, areas.json, config.json, schema, rules, modules,
                             # decisions, incidents, task-packets
   ```

   Nada é sobrescrito: arquivo que já existe fica como está e aparece no relatório final.
   `AGENTS.md` ou `CLAUDE.md` existente recebe uma proposta em `.agentic-os/` para você
   incorporar na mão, com o passo a passo de `.agentic-os/bootstrap/RESTRUCTURE.md`.

3. **Converta o método para o projeto.** Abra a sua IA na pasta e mande:
   `Leia .agentic-os/bootstrap/BOOTSTRAP.md e converta o agentic-os para este projeto.`

4. **Escreva as regras que não podem quebrar.** Cada regra é um JSON em `knowledge/rules/`,
   no formato de `knowledge/schema/rule.schema.json`. Depois de criar ou mudar uma regra,
   regere o bloco gerado do `AGENTS.md`:

   ```
   node .agentic-os/bin/agentic-os.mjs context adapters
   ```

   No Claude Code, o hook roda o `context hook` a cada mensagem e injeta só as regras ativas cujas
   palavras-chave aparecem no prompt; sem regra que case, não imprime nada.

5. **Use a camada de contexto no dia a dia.** É a mesma de um projeto maduro, sem depender
   da stack:

   ```
   node .agentic-os/bin/agentic-os.mjs context pack --task "<tarefa>"   # regras que valem para a tarefa
   node .agentic-os/bin/agentic-os.mjs context gate --diff               # gate da área tocada
   node .agentic-os/bin/agentic-os.mjs context verify --diff             # prova por regra antes do PR
   ```

   O `verify` dá FAIL quando uma regra crítica ativa não tem nenhum teste que cite o ID dela
   ou quando um link de `AGENTS.md`, `CLAUDE.md` ou `knowledge/` não resolve.

6. **Atualize quando sair versão nova.**

   ```
   npx github:felipesbcabral/agentic-os update
   ```

   Atualiza `.agentic-os/` e as skills e comandos do harness, só nos arquivos que você não
   editou: os editados ficam como estão e aparecem no resumo. Também regera o bloco entre os
   marcadores. Fora do bloco, o `update` não mexe em `AGENTS.md`, `CLAUDE.md` nem `knowledge/`:
   depois do `init` eles são do projeto. Para trazer um modelo novo, compare com
   `.agentic-os/bootstrap/templates/`. Rodar o `update` pela cópia local
   (`node .agentic-os/bin/agentic-os.mjs update`) só regera o bloco.

Só as skills, sem o resto do sistema: `npx skills add felipesbcabral/agentic-os`.

## Como usar (3 modos)

1. **Projeto novo**: abra a IA no projeto e mande:
   `Leia bootstrap/BOOTSTRAP.md deste repo e converta o agentic-os para este projeto.`
   Ela instancia regras, gates, loops e memória calibrados pra stack e domínio locais.
2. **IA com tooling (Claude Code / Codex)**: siga `adapters/<harness>/INSTALL.md`.
   Copia skills, comandos e workflows prontos.
3. **Qualquer outra IA (Gemini, Grok, Kimi, Qwen...)**: cole `adapters/any-llm/PROTOCOL.md`
   na conversa (ou no system prompt). É o sistema inteiro num documento encarnável.

## Mapa do repo

| Pasta | O que tem | Quando ler |
|---|---|---|
| `core/` | O método, em 12 documentos numerados (julgamento, execução, verificação, loop, plan-loop, grafo, memória, contexto, roteamento de modelo, escrita) | A IA carrega sob demanda; humano lê 1x |
| `bootstrap/` | O protocolo de conversão pra projeto novo ou pasta vazia + templates (AGENTS.md, CLAUDE.md, CLAUDE.local.md, knowledge/, regras, state file, packet) e o validador do repo | Ao chegar num projeto/estudo novo |
| `bin/` | O instalador `npx` (`init`, `update`) e a CLI de contexto de referência (`context pack/gate/verify/adapters/hook`), em Node sem dependências | Instalação; o projeto usa a cópia em `.agentic-os/bin/` |
| `adapters/` | Instalação por harness: claude-code (skills+commands+workflows), codex (skills+prompts), any-llm (documento único) | 1x por ferramenta |
| `lessons/` | Memórias de feedback genéricas: erros já pagos, com correção gravada. Semente do self-improvement em qualquer projeto | O bootstrap semeia; a IA consulta |
| `docs/` | Fontes de TUDO (artigos, playbooks, palestras, com flags de credibilidade), história da construção e diagramas | Quando alguém perguntar "de onde saiu isso?" |

## A escada (o modelo mental do repo inteiro)

```
PROMPT  ->  CONTEXT  ->  HARNESS  ->  LOOP  ->  GRAPH
mensagem    memória      máquina      corrida   coordenação
```

Prompt engineering melhora a instrução. Context engineering controla o que o modelo vê.
Harness engineering constrói o ambiente em volta. Loop engineering faz uma unidade de
trabalho melhorar por feedback. Graph engineering coordena o trabalho inteiro.
O modelo é só um nó; o produto é o sistema em volta dele. Detalhe: `core/00-manifesto.md`.

## Princípios inegociáveis (valem em qualquer harness)

- **Gate que pode REPROVAR** ou não há loop: verificação objetiva, prova colada, nunca prometida.
- **Maker != checker**: quem escreveu não se auto-aprova.
- **Invariante em prosa não segura o modelo**: regra crítica vira assertion mecânica (grep/teste).
- **Ação irreversível é do humano**: commit, push, deploy, delete, mensagem externa.
- **Cap antes de rodar**: iterações, agentes e tokens com teto explícito.
- **Learning law**: solve não-trivial fecha com nota de aprendizado gravada, senão repete.

## Origem

Construído entre 2026-02 e 2026-08 em uso real de produção e generalizado; a história
está em `docs/HISTORY.md`. Fontes primárias e estudos completos em `docs/SOURCES.md`:
nada aqui é opinião sem lastro.
