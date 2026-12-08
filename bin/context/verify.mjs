// Verify: corpus integrity, test markers per rule, generated blocks, and diff-level proof.
// Output ends with `VERIFY: PASS` or `VERIFY: FAIL (<n> erros)`.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { caseTwin, linesOutsideFences, matchesAnyGlob, walkFiles } from './corpus.mjs';
import { changedFiles } from './route.mjs';
import { buildBlock, hasBlock, importsAgents, stripBlock, BLOCK_BEGIN, BLOCK_END } from './adapters.mjs';

const ENTRY_FILES = ['AGENTS.md', 'CLAUDE.md'];
const IMPORT = /^@(\S+\.md)\s*$/;

/** Destinations of inline links `[text](dest)`. Balanced parentheses stay in the destination (CommonMark). */
function linkTargets(line) {
  const out = [];
  let i = line.indexOf('](');
  while (i !== -1) {
    let j = i + 2;
    let depth = 0;
    let dest = '';
    for (; j < line.length; j++) {
      const c = line[j];
      if (c === '\\' && j + 1 < line.length) { dest += line[++j]; continue; }
      if (/\s/.test(c)) break;
      if (c === '(') depth++;
      else if (c === ')') { if (depth === 0) break; depth--; }
      dest += c;
    }
    if (dest) out.push(dest);
    i = line.indexOf('](', j);
  }
  return out;
}

/**
 * Relative markdown links and @imports in `rel` that do not resolve. Web links, anchors, absolute
 * paths, <placeholders>, inline code and fenced code are not checked.
 */
function brokenLinks(root, rel) {
  const base = dirname(join(root, rel));
  const broken = [];
  const check = (target) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || /^[#/~]/.test(target) || /[<>{}]/.test(target)) return;
    const path = target.split('#')[0];
    let decoded = path;
    try { decoded = decodeURIComponent(path); } catch { /* keep the raw path */ }
    if (!existsSync(resolve(base, decoded))) broken.push(target);
  };
  for (const line of linesOutsideFences(readFileSync(join(root, rel), 'utf8'))) {
    const imp = IMPORT.exec(line.trim());
    if (imp) check(imp[1]);
    for (const target of linkTargets(line.replace(/`[^`]*`/g, ''))) check(target);
  }
  return broken;
}

const MAX_TEST_FILE = 1024 * 1024;
const ID_TOKEN = /\bBR-[A-Z0-9]+(?:-[A-Z0-9]+)+\b/g;

const readTest = (root, rel) => {
  try {
    const p = join(root, rel);
    return statSync(p).size <= MAX_TEST_FILE ? readFileSync(p, 'utf8') : '';
  } catch { return ''; }
};
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text, id) => new RegExp(`(?<![A-Za-z0-9])${escapeRe(id)}(?![A-Za-z0-9])`).test(text);

/** runVerify(corpus, { diff, base }, io) -> exit code */
export function runVerify(corpus, { diff = false, base } = {}, io) {
  const out = [];
  let errors = 0;
  const flagged = new Set(); // rule ids already reported, to avoid duplicate lines
  const error = (where, why) => { errors++; flagged.add(where); out.push(`ERROR ${where}: ${why}`); };
  const warn = (where, why) => { flagged.add(where); out.push(`WARN ${where}: ${why}`); };
  const finish = () => {
    out.push(errors ? `VERIFY: FAIL (${errors} erros)` : 'VERIFY: PASS');
    io.stdout.write(out.join('\n') + '\n');
    return errors ? 1 : 0;
  };

  for (const e of corpus.errors) error(e.file, e.why);

  // An empty corpus is valid, but the integrity checks below still run: deleting the last
  // rule must not hide tests and areas that still point to it, nor a bad --diff/--base.
  const empty = !corpus.rules.length && !corpus.errors.length;
  if (empty) out.push('corpus vazio: nenhuma regra em knowledge/rules');

  // Test markers: rule IDs found literally in test files.
  const testFiles = walkFiles(corpus.root).filter((f) => matchesAnyGlob(corpus.config.testGlobs, f));
  const cited = new Map(); // test file -> text
  for (const f of testFiles) cited.set(f, readTest(corpus.root, f));
  const known = new Set(corpus.rules.map((r) => r.id));
  const hasMarker = (id) => [...cited.values()].some((t) => mentions(t, id));

  for (const r of corpus.rules) {
    if (hasMarker(r.id)) continue;
    if (r.status === 'active' && r.criticality === 'critical') error(r.id, 'sem teste marcado');
    else if (r.status === 'proposed') warn(r.id, 'sem teste marcado (regra proposed)');
  }

  for (const [f, text] of cited) {
    for (const id of new Set(text.match(ID_TOKEN) ?? [])) {
      if (!known.has(id)) error(f, `cita ${id} sem regra correspondente`);
    }
  }

  for (const a of corpus.areas) {
    for (const id of a.rules) if (!known.has(id)) error('knowledge/areas.json', `área ${a.name} aponta para regra inexistente ${id}`);
  }

  // Structure (the walk test made mechanical): entry files keep their exact name and stay short,
  // and every relative link in them and in knowledge/ resolves.
  const twins = new Set();
  for (const rel of ENTRY_FILES) {
    const twin = caseTwin(corpus.root, rel);
    if (twin) { twins.add(rel); error(rel, `existe ${twin}: renomeie para ${rel}`); continue; }
    const p = join(corpus.root, rel);
    if (!existsSync(p)) continue;
    const outside = stripBlock(readFileSync(p, 'utf8').replace(/\r\n/g, '\n')).trimEnd();
    const n = outside ? outside.split('\n').length : 0;
    const max = corpus.config.entryMaxLines;
    if (n > max) warn(rel, `${n} linhas fora do bloco gerado (limite ${max}): deixe só rotas e mova o conteúdo para knowledge/`);
  }
  const linked = [
    ...ENTRY_FILES.filter((rel) => !twins.has(rel) && existsSync(join(corpus.root, rel))),
    ...walkFiles(corpus.root, 'knowledge').filter((f) => f.endsWith('.md') && !f.startsWith('knowledge/generated/')),
  ];
  for (const rel of linked) for (const target of brokenLinks(corpus.root, rel)) error(rel, `link quebrado -> ${target}`);

  // Generated blocks must exist; a stale block is only a warning.
  const expected = buildBlock(corpus);
  let claudeHarness = false;
  try { claudeHarness = JSON.parse(readFileSync(join(corpus.root, '.agentic-os', 'manifest.json'), 'utf8')).harness === 'claude-code'; } catch { /* no manifest */ }
  for (const rel of empty ? [] : ENTRY_FILES) {
    if (twins.has(rel)) continue;
    const p = join(corpus.root, rel);
    if (!existsSync(p)) { if (rel === 'AGENTS.md') error(rel, 'arquivo ausente, rode `context adapters`'); continue; }
    const text = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
    // A CLAUDE.md that imports AGENTS.md reads the block from there: a copy here would load twice.
    if (rel === 'CLAUDE.md' && importsAgents(text)) {
      if (hasBlock(text)) warn(rel, 'bloco duplicado: o arquivo já importa @AGENTS.md, rode `context adapters`');
      continue;
    }
    if (!hasBlock(text)) {
      // The installer leaves a team CLAUDE.md alone outside the claude-code harness, so a missing
      // block is only an error when the install owns the file or a marker shows it did before.
      const owned = rel === 'AGENTS.md' || claudeHarness || text.includes(BLOCK_BEGIN) || text.includes(BLOCK_END);
      (owned ? error : warn)(rel, 'sem bloco gerado, rode `context adapters`');
      continue;
    }
    const current = text.slice(text.indexOf(BLOCK_BEGIN), text.indexOf(BLOCK_END) + BLOCK_END.length);
    if (current !== expected) warn(rel, 'bloco gerado desatualizado, rode `context adapters`');
  }

  if (diff || base) {
    let files;
    try { files = changedFiles(corpus.root, base ?? 'HEAD'); } catch (e) { error('git', e.message); return finish(); }
    if (files === null) { error('git', '--diff/--base exigem um repositório git'); return finish(); }
    // A critical active rule reached by the diff without a marked test is already an
    // ERROR above (marker check is global), so only new/changed rules need a diff-level proof.
    const changedTests = files.filter((f) => matchesAnyGlob(corpus.config.testGlobs, f) && existsSync(join(corpus.root, f)));
    const diffText = changedTests.map((f) => readTest(corpus.root, f)).join('\n');
    for (const r of corpus.rules) {
      if (!files.includes(r.file) || mentions(diffText, r.id) || flagged.has(r.id)) continue;
      if (r.status === 'proposed') warn(r.id, 'regra nova ou alterada sem teste marcado no diff (proposed)');
      else error(r.id, 'regra nova ou alterada sem teste marcado no diff');
    }
  }
  return finish();
}
