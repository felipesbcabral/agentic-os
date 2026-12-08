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

const git = (root, args) =>
  spawnSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

// NUL-separated output keeps names with spaces/accents intact (no trim, no unquoting).
const gitPaths = (root, args) => {
  const r = git(root, args);
  return r.status === 0 ? r.stdout.split('\0').filter(Boolean) : null;
};

/**
 * Files changed in the working tree (tracked changes vs base, plus untracked), relative to root.
 * Returns null when root is not a git repo; throws when base cannot be resolved.
 */
export function changedFiles(root, base = 'HEAD') {
  if (git(root, ['rev-parse', '--is-inside-work-tree']).status !== 0) return null;
  let tracked = gitPaths(root, ['diff', '--name-only', '-z', '--relative', base]);
  if (tracked === null) {
    // Only a repo without commits may fall back to the index; any other failure must surface.
    if (base === 'HEAD' && git(root, ['rev-parse', '--verify', '--quiet', 'HEAD']).status !== 0) {
      tracked = gitPaths(root, ['diff', '--name-only', '-z', '--relative', '--cached']) ?? [];
    } else throw new Error(`ref ${base} não encontrada`);
  }
  const untracked = gitPaths(root, ['ls-files', '--others', '--exclude-standard', '-z']) ?? [];
  return [...new Set([...tracked, ...untracked])].sort();
}
