# Lessons. Erros já pagos (semente de self-improvement)

Cada arquivo = 1 lição de processo, no formato de memória `feedback`: o fato, **Why**
(por que acontece) e **How to apply** (gatilho → ação). São GENÉRICAS, extraídas de
meses de uso real e limpas de qualquer contexto de projeto.

Uso: o BOOTSTRAP semeia esta pasta na memória do projeto novo. A IA consulta quando o
problema "cheira parecido". A pasta cresce: toda auto-retro (`core/08`) que produz lição
genérica ganha arquivo aqui; lição específica de projeto fica na memória do projeto.

Índice:

- `gate-design.md`: invariante em prosa vira assertion mecânica; veredito literal
- `false-green.md`: o gate pode mentir (árvore errada, RED que passa)
- `caps-before-fanout.md`: fleet/loop sem teto queima 5-10x
- `checker-independence.md`: maker != checker e drive-by fixes
- `freshness-before-work.md`: árvore stale, branch alvo e produção são 3 versões
- `transport-before-product.md`: encoding/pipe/locale fabricam bugs falsos; saída vazia
  e média longa não provam ausência (fusão de `cli-empty-output`, 2026-08; ampliada 2026-12)
- `external-messages.md`: só prometer escopo implementado
- `secrets-hygiene.md`: mascarar por NOME de chave; nunca pular verificação de hook
- `parallel-workspaces.md`: 1 writer por arquivo; stage por caminho; artefato de sessão no
  workspace isolado
- `windows-shell.md`: conversão de caminho, crase, CRLF, cwd e junções no Windows
- `test-false-green.md`: folga fixa, semente simétrica, entrada à mão, regra invertida
- `proof-by-mutation.md`: sanidade, restauração, um mutante por cláusula, sonda antes da suíte
- `claims-are-allegations.md`: relato, resumo e saída sem veredito são alegação
- `approval-scope.md`: ok vale para a sessão e para o estado; pre-push em seco
- `browser-automation.md`: árvore de acessibilidade, eventos sintéticos, timeout, escala 1
- `git-forensics.md`: blame, first-parent, estado de merge velho, filtro que omite merges
- `environment-all-sources.md`: lista que omite execuções, todas as branches, credencial real
- `partial-root-cause.md`: fix parcial, todos os escritores, todos os chamadores, horário UTC
- `subagent-briefing.md`: modelo explícito, sem heredoc, espera com limite, estado pronto
- `hook-replay.md`: regra esquecida vira hook; hook que bloqueia passa por replay
