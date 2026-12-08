// Generated instruction block for AGENTS.md / CLAUDE.md, rebuilt from the corpus.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { caseTwin, linesOutsideFences, loadCorpus } from './corpus.mjs';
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

/** The text without the generated block and the blank lines its insertion added after it. */
export function stripBlock(content) {
  const start = content.indexOf(BLOCK_BEGIN);
  const end = content.indexOf(BLOCK_END);
  if (start === -1 || end < start) return content;
  return content.slice(0, start) + content.slice(end + BLOCK_END.length).replace(/^(\r?\n){1,2}/, '');
}

/**
 * True when the file pulls AGENTS.md in (Claude Code import), so the block already reaches it from
 * there. An example inside fenced code is not an import.
 */
export const importsAgents = (content) =>
  linesOutsideFences(stripBlock(content)).some((line) => /^@(?:\.\/)?AGENTS\.md[ \t]*$/.test(line));

/**
 * writeAdapters(root, { harness, skip }) -> { changed, skipped } (relative paths / messages).
 * `skip` paths are never written. A CLAUDE.md that imports AGENTS.md gets no second copy of the
 * block (one home per fact); a new CLAUDE.md is created as that one-line import.
 */
export function writeAdapters(root, { harness = 'any', skip = [] } = {}) {
  const block = buildBlock(loadCorpus(root));
  const targets = ['AGENTS.md'];
  if (harness === 'claude-code' || existsSync(join(root, 'CLAUDE.md'))) targets.push('CLAUDE.md');
  const skipSet = new Set(skip);
  const changed = [];
  const skipped = [];
  let agentsHasBlock = false;
  for (const rel of targets) {
    if (skipSet.has(rel)) continue;
    const twin = caseTwin(root, rel);
    if (twin) { skipped.push(`${twin} (difere de ${rel} só na caixa: renomeie para ${rel})`); continue; }
    const p = join(root, rel);
    const before = existsSync(p) ? readFileSync(p, 'utf8') : '';
    let after;
    if (rel === 'CLAUDE.md' && agentsHasBlock && !before.trim()) after = '@AGENTS.md\n';
    else if (rel === 'CLAUDE.md' && agentsHasBlock && importsAgents(before)) after = stripBlock(before);
    else after = applyBlock(before, block);
    if (rel === 'AGENTS.md') agentsHasBlock = true;
    if (after !== before) { writeFileSync(p, after); changed.push(rel); }
  }
  return { changed, skipped };
}
