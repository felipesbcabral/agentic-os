// learning-law-pr: PostToolUse (matcher Bash) hook.
// Opening a PR/MR means the task is closing: remind the learning law
// (self-review + extract-approach) before the session ends.
const fs = require('fs');

let input = {};
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}
const cmd = (input.tool_input && input.tool_input.command) || '';

// Fires only on creation: gh pr create, glab mr create, az repos pr create.
// list, view, show and update never match.
const isCreate =
  /\bgh\s+pr\s+create\b/i.test(cmd) ||
  /\bglab\s+mr\s+create\b/i.test(cmd) ||
  /\baz\s+repos\s+pr\s+create\b/i.test(cmd);
if (!isCreate) process.exit(0);

console.log(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: 'PostToolUse',
    additionalContext:
      'PR/MR criado: a tarefa está fechando. Aplique a learning law antes de encerrar:\n' +
      '(1) skill self-review: 1 a 3 erros do SEU processo nesta sessão (hipótese falsa, afirmação sem verificar, regra violada). Grave cada correção em memória persistente, como gatilho → ação.\n' +
      '(2) skill extract-approach: grave o que o problema ensinou, em nota curta e reusável.\n' +
      'Pule só em tarefa trivial (rename, typo) ou modo rápido. Se não houver erro digno de gravação, diga isso e siga; não invente achado.'
  }
}));
process.exit(0);
