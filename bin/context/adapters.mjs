// Generated instruction block for AGENTS.md / CLAUDE.md, rebuilt from the corpus.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCorpus } from './corpus.mjs';
import { sortRules } from './route.mjs';

export const BLOCK_BEGIN = '<!-- AGENTIC-OS-CONTEXT -->';
export const BLOCK_END = '<!-- /AGENTIC-OS-CONTEXT -->';
const CLI = 'node .agentic-os/bin/agentic-os.mjs';

/** Builds the block text (LF line endings) from the loaded corpus. */
export function buildBlock(corpus) {
  const critical = sortRules(corpus.rules.filter((r) => r.status === 'active' && r.criticality === 'critical'));
  const lines = [
    BLOCK_BEGIN,
    '## Contexto do projeto (bloco gerado)',
    '',
    'Fonte canônica: `knowledge/START-HERE.md`. Regras em `knowledge/rules/`.',
    '',
    'Antes de alterar código, compile o contexto da tarefa. Antes do PR, rode gate e verify:',
    '',
    '```bash',
    `${CLI} context pack --task "<tarefa>"`,
    `${CLI} context gate --diff`,
    `${CLI} context verify --diff`,
    '```',
    '',
    'Precedência quando duas fontes discordam: teste marcado > knowledge/rules > knowledge/modules > knowledge/decisions > knowledge/incidents > memória de sessão.',
    '',
    'Invariantes críticas:',
    ...(critical.length
      ? critical.map((r) => `- **${r.id}**: ${r.statement.replace(/\s+/g, ' ').trim()}`)
      : ['- (nenhuma regra crítica ativa)']),
    '',
    'Regra de negócio não mora aqui: edite knowledge/ e rode `context adapters`.',
    BLOCK_END,
  ];
  return lines.join('\n');
}

/** Returns the new file content: block replaced in place, or inserted at the top. */
export function applyBlock(content, block) {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const b = eol === '\n' ? block : block.replace(/\n/g, eol);
  const start = content.indexOf(BLOCK_BEGIN);
  const end = content.indexOf(BLOCK_END);
  if (start !== -1 && end > start) return content.slice(0, start) + b + content.slice(end + BLOCK_END.length);
  return content.trim() ? `${b}${eol}${eol}${content}` : `${b}${eol}`;
}

/** True when the file has the begin/end markers in order. */
export const hasBlock = (content) => {
  const s = content.indexOf(BLOCK_BEGIN);
  return s !== -1 && content.indexOf(BLOCK_END) > s;
};

/** writeAdapters(root, { harness, skip }) -> { changed: string[] } (relative paths). `skip` paths are never written. */
export function writeAdapters(root, { harness = 'any', skip = [] } = {}) {
  const block = buildBlock(loadCorpus(root));
  const targets = ['AGENTS.md'];
  if (harness === 'claude-code' || existsSync(join(root, 'CLAUDE.md'))) targets.push('CLAUDE.md');
  const skipped = new Set(skip);
  for (let i = targets.length - 1; i >= 0; i--) if (skipped.has(targets[i])) targets.splice(i, 1);
  const changed = [];
  for (const rel of targets) {
    const p = join(root, rel);
    const before = existsSync(p) ? readFileSync(p, 'utf8') : '';
    const after = applyBlock(before, block);
    if (after !== before) { writeFileSync(p, after); changed.push(rel); }
  }
  return { changed };
}
