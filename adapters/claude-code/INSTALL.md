# Instalação. Claude Code

## Instalação rápida

```bash
npx github:felipesbcabral/agentic-os init --harness claude-code
```

O comando cria `.agentic-os/`, `AGENTS.md`, `CLAUDE.md` (com `@AGENTS.md`) e coloca
`CLAUDE.local.md` no `.gitignore`. Copia skills e commands para `.claude/` e registra os
hooks de contexto em `.claude/settings.json`.

## Instalação manual

```bash
# a partir da raiz deste repo
REPO="$(cd ../.. && pwd)"   # raiz do repo agentic-os
cp commands/*.md   ~/.claude/commands/
# /gsync referencia o repo por caminho: substituir o placeholder é obrigatório
sed -i "s|<caminho-do-repo-agentic-os>|$REPO|g" ~/.claude/commands/gsync.md
grep -l "caminho-do-repo" ~/.claude/commands/gsync.md   # smoke: precisa voltar vazio
cp -r skills/*     ~/.claude/skills/
mkdir -p ~/.claude/loop-templates && cp loop-state.md ~/.claude/loop-templates/state.md
# workflows-experimental/ NÃO entra na instalação padrão: ver a nota abaixo
```

Depois, no `~/.claude/CLAUDE.md`, adicione o kernel (2 linhas):

```markdown
Método: agentic-os (<caminho-do-repo>/core/00-manifesto.md), carregar sob demanda.
Learning law: solve não-trivial fecha com extract-approach + self-review.
```

## Hook learning-law-pr

Lembra a learning law (self-review + extract-approach) quando o agente cria PR ou MR
(`gh pr create`, `glab mr create`, `az repos pr create`). Não dispara em list, view, show
nem update. Copie o hook e registre no `settings.json` (PostToolUse, matcher Bash):

```bash
mkdir -p ~/.claude/hooks && cp hooks/learning-law-pr.js ~/.claude/hooks/
```

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "node ~/.claude/hooks/learning-law-pr.js" }
        ]
      }
    ]
  }
}
```

Teste do hook: `node --test "hooks/tests/*.test.mjs"`.

## Notas de uso

- Skill nova só aparece em sessão nova.
- Slash command visível exige um wrapper em `commands/`; a skill sozinha não vira item do menu `/`.
- Skill portada para outro harness é uma portagem, não um espelho: nunca sincronize por cópia.
- Depois de criar ou editar uma skill, rode `python scripts/validate-skills.py skills`
  (ou passe a pasta de skills do projeto). O script exige o caminho como argumento.

## O que cada peça dá

- `/gloop <tarefa>`: loop gate-stop em qualquer projeto (protocolo completo; a skill
  `loop-global` é o conhecimento).
- `/ggraph <objetivo>`: desenhar/rodar grafos pela Workflow tool (skill `graph-global`).
- `workflows-experimental/`: desenhos de referência (`adversarial-review` review
  multi-lente + céticos, `discovery-until-dry` varredura até secar, `dependency-waves`
  ondas de tickets, `kg-ingestion` docs → knowledge graph, `memory-consolidation`
  dreaming). EXPERIMENTAL e fora da instalação padrão: nenhum tem execução registrada
  (a auditoria de 2026-08 achou 38 rodadas reais de Workflow, todas com script escrito na
  hora). Copie pra `~/.claude/workflows/` o que for usar; depois de 1 execução com journal
  completo e resultado aceito, o workflow é promovido. `/gloop` e a skill `graph-global`
  apontam pra este mesmo caminho, então a referência continua resolvível sem a cópia.
- `/gsync [adapter]`: sincroniza adapters de PROJETO (loops de domínio como um `<projeto>-loop`)
  com o core atual (`../../bootstrap/UPGRADE.md`). Regra herdada atualiza, domínio
  preserva, e o stamp `herdado de core@<versão>` detecta drift. Rode a cada evolução
  do core.
- `extract-approach` + `self-review`: a learning law executável.

## Gotchas de runtime (pagos, não teorizados)

- Skill/command novo só aparece no menu em SESSÃO NOVA (lista monta no start).
- `Workflow {name}` só resolve workflow salvo em sessão nova; na MESMA sessão use
  `{scriptPath}`.
- `args` do Workflow pode chegar como STRING JSON; normalize no topo do script:
  `const A = typeof args==='string' ? JSON.parse(args) : (args||{})`.
- `Date.now()`/`Math.random()` em script de workflow QUEBRAM o resume; timestamp via args.
- Resultado vazio "misterioso" de workflow: leia o `journal.jsonl` do run antes de teorizar.
- Repo com `.claude/` gitignored: worktrees nascem cegos; copie `.claude/` do checkout
  principal ao criar worktree.
