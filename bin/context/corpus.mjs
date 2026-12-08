// Corpus loader: reads knowledge/rules, knowledge/areas.json and knowledge/config.json.
// Shared helpers (text normalization, glob matching, file walking) live here too.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const DEFAULT_TEST_GLOBS = [
  '**/*.test.*', '**/*.spec.*', '**/test_*.py', '**/*_test.py',
  '**/*_test.go', '**/*Tests.cs', '**/*Test.java', '**/tests/**',
];

/** Hand-written lines an entry file (AGENTS.md, CLAUDE.md) may hold outside the generated block. */
export const DEFAULT_ENTRY_MAX_LINES = 60;

const IGNORED_DIRS = new Set(['node_modules', '.git', 'obj', 'dist', '.agentic-os']);
const STATUSES = ['active', 'proposed'];
const CRITICALITIES = ['critical', 'high', 'normal'];

/** Lowercase, strip diacritics. Applied to both keyword and text. */
export const normalize = (s) => String(s).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

/** Converts a glob to a RegExp. `*` and `?` stay inside a segment, `**` crosses `/`. */
export function globToRegExp(glob) {
  let re = '';
  const g = glob.replace(/\\/g, '/').replace(/^\.\//, '');
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*') {
      if (g[i + 1] === '*') {
        if (g[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export const matchesAnyGlob = (globs, file) => {
  const f = file.replace(/\\/g, '/');
  return globs.some((g) => globToRegExp(g).test(f));
};

/** Relative posix paths of every file under root, skipping vendored/build dirs. */
export function walkFiles(root, dir = '') {
  const out = [];
  let entries;
  try { entries = readdirSync(join(root, dir), { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!IGNORED_DIRS.has(e.name)) out.push(...walkFiles(root, rel)); }
    else if (e.isFile()) out.push(rel);
  }
  return out;
}

/**
 * The existing path (or leading part of it) that differs from `rel` only by letter case, else null.
 * A case-sensitive disk lets both names coexist, and they collide on a Windows or macOS clone.
 */
export function caseTwin(root, rel) {
  let dir = root;
  const found = [];
  let differs = false;
  for (const seg of rel.split('/')) {
    let names;
    try { names = readdirSync(dir); } catch { break; }
    const name = names.includes(seg) ? seg : names.find((n) => n.toLowerCase() === seg.toLowerCase());
    if (name === undefined) break;
    if (name !== seg) differs = true;
    found.push(name);
    dir = join(dir, name);
  }
  return differs ? found.join('/') : null;
}

/** Lines of a markdown text outside fenced code blocks (``` or ~~~): examples are not instructions. */
export function linesOutsideFences(text) {
  const out = [];
  let fence = null;
  for (const line of text.split(/\r?\n/)) {
    const s = line.trim();
    if (s.startsWith('```') || s.startsWith('~~~')) {
      const mark = s.slice(0, 3);
      fence = fence === mark ? null : (fence ?? mark);
      continue;
    }
    if (!fence) out.push(line);
  }
  return out;
}

const isStrArray = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');

function parseJson(path) {
  try { return { value: JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')) }; }
  catch (e) { return { error: `JSON inválido: ${e.message}` }; }
}

function loadRule(root, name, errors, seen) {
  const file = `knowledge/rules/${name}`;
  const { value: r, error } = parseJson(join(root, file));
  if (error) { errors.push({ file, why: error }); return null; }
  if (!r || typeof r !== 'object' || Array.isArray(r)) { errors.push({ file, why: 'regra deve ser um objeto JSON' }); return null; }
  const missing = [];
  for (const k of ['id', 'title', 'statement']) if (typeof r[k] !== 'string' || !r[k]) missing.push(k);
  if (!STATUSES.includes(r.status)) missing.push('status (active|proposed)');
  if (!CRITICALITIES.includes(r.criticality)) missing.push('criticality (critical|high|normal)');
  if (!r.triggers || !isStrArray(r.triggers.keywords)) missing.push('triggers.keywords');
  if (missing.length) { errors.push({ file, why: `campo obrigatório ausente ou inválido: ${missing.join(', ')}` }); return null; }
  for (const k of ['mustNot', 'doesNotApplyWhen']) {
    if (!isStrArray(r[k])) errors.push({ file, why: `campo obrigatório ausente ou inválido: ${k}` });
  }
  if (seen.has(r.id)) { errors.push({ file, why: `id duplicado: ${r.id}` }); return null; }
  seen.add(r.id);
  return {
    ...r,
    file,
    mustNot: isStrArray(r.mustNot) ? r.mustNot : [],
    doesNotApplyWhen: isStrArray(r.doesNotApplyWhen) ? r.doesNotApplyWhen : [],
    must: isStrArray(r.must) ? r.must : [],
    triggers: { keywords: r.triggers.keywords, paths: isStrArray(r.triggers.paths) ? r.triggers.paths : [] },
  };
}

function loadAreas(root, errors) {
  const file = 'knowledge/areas.json';
  const p = join(root, file);
  if (!existsSync(p)) return [];
  const { value, error } = parseJson(p);
  if (error) { errors.push({ file, why: error }); return []; }
  if (!value || !Array.isArray(value.areas)) { errors.push({ file, why: 'esperado { "areas": [...] }' }); return []; }
  const areas = [];
  for (const a of value.areas) {
    if (!a || typeof a.name !== 'string' || !a.name) { errors.push({ file, why: 'área sem name' }); continue; }
    areas.push({
      name: a.name,
      description: typeof a.description === 'string' ? a.description : '',
      paths: isStrArray(a.paths) ? a.paths : [],
      gate: a.gate && typeof a.gate === 'object' ? a.gate : {},
      rules: isStrArray(a.rules) ? a.rules : [],
    });
  }
  return areas;
}

function loadConfig(root, errors) {
  const file = 'knowledge/config.json';
  const p = join(root, file);
  const config = { testGlobs: DEFAULT_TEST_GLOBS, entryMaxLines: DEFAULT_ENTRY_MAX_LINES };
  if (!existsSync(p)) return config;
  const { value, error } = parseJson(p);
  if (error) { errors.push({ file, why: error }); return config; }
  if (value && isStrArray(value.testGlobs) && value.testGlobs.length) config.testGlobs = value.testGlobs;
  if (Number.isInteger(value?.entryMaxLines) && value.entryMaxLines > 0) config.entryMaxLines = value.entryMaxLines;
  return config;
}

/** loadCorpus(root) -> { root, rules, areas, config, errors }. Never throws. */
export function loadCorpus(root) {
  const errors = [];
  const rules = [];
  const seen = new Set();
  const dir = join(root, 'knowledge', 'rules');
  let names = [];
  try {
    if (existsSync(dir) && statSync(dir).isDirectory()) names = readdirSync(dir).filter((n) => n.endsWith('.json')).sort();
  } catch { /* unreadable dir behaves as empty */ }
  for (const n of names) {
    const r = loadRule(root, n, errors, seen);
    if (r) rules.push(r);
  }
  return { root, rules, areas: loadAreas(root, errors), config: loadConfig(root, errors), errors };
}
