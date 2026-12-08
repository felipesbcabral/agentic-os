// Routing: text -> rules by keyword, files -> areas/rules by glob, plus git change listing.
import { spawnSync } from 'node:child_process';
import { normalize, matchesAnyGlob } from './corpus.mjs';

const ORDER = { critical: 0, high: 1, normal: 2 };
export const sortRules = (rules) =>
  [...rules].sort((a, b) => ORDER[a.criticality] - ORDER[b.criticality] || a.id.localeCompare(b.id));

/** Active rules with at least one keyword contained in the text (accent/case-insensitive). */
export function routeByText(corpus, text) {
  const t = normalize(text);
  return sortRules(corpus.rules.filter((r) =>
    r.status === 'active' &&
    r.triggers.keywords.some((k) => { const n = normalize(k).trim(); return n && t.includes(n); })));
}

/** Areas whose path globs match at least one of the files. */
export function areasForFiles(corpus, files) {
  return corpus.areas.filter((a) => files.some((f) => matchesAnyGlob(a.paths, f)));
}

/** Areas that list any of the given rules. */
export function areasForRules(corpus, rules) {
  const ids = new Set(rules.map((r) => r.id));
  return corpus.areas.filter((a) => a.rules.some((id) => ids.has(id)));
}

/** Active rules reached by files: via triggers.paths or via a matched area's rules. */
export function rulesForFiles(corpus, files) {
  const areaIds = new Set(areasForFiles(corpus, files).flatMap((a) => a.rules));
  return sortRules(corpus.rules.filter((r) =>
    r.status === 'active' &&
    (areaIds.has(r.id) || files.some((f) => matchesAnyGlob(r.triggers.paths, f)))));
}

const gitLines = (root, args) => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split('\n').map((l) => l.trim().replace(/\\/g, '/')).filter(Boolean) : null;
};

/**
 * Files changed in the working tree (tracked changes vs base, plus untracked).
 * Returns null when root is not a git repo.
 */
export function changedFiles(root, base = 'HEAD') {
  let tracked = gitLines(root, ['diff', '--name-only', base]);
  // Fresh repo without commits: HEAD does not exist yet.
  if (tracked === null) tracked = gitLines(root, ['diff', '--name-only', '--cached']);
  const untracked = gitLines(root, ['ls-files', '--others', '--exclude-standard']);
  if (tracked === null && untracked === null) return null;
  return [...new Set([...(tracked ?? []), ...(untracked ?? [])])].sort();
}
