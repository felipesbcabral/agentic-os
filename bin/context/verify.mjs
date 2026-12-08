// Verify: corpus integrity, test markers per rule, generated blocks, and diff-level proof.
// Output ends with `VERIFY: PASS` or `VERIFY: FAIL (<n> erros)`.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { matchesAnyGlob, walkFiles } from './corpus.mjs';
import { changedFiles } from './route.mjs';
import { buildBlock, hasBlock, BLOCK_BEGIN, BLOCK_END } from './adapters.mjs';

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

  // Generated blocks must exist; a stale block is only a warning.
  const expected = buildBlock(corpus);
  let claudeHarness = false;
  try { claudeHarness = JSON.parse(readFileSync(join(corpus.root, '.agentic-os', 'manifest.json'), 'utf8')).harness === 'claude-code'; } catch { /* no manifest */ }
  for (const rel of empty ? [] : ['AGENTS.md', 'CLAUDE.md']) {
    const p = join(corpus.root, rel);
    if (!existsSync(p)) { if (rel === 'AGENTS.md') error(rel, 'arquivo ausente, rode `context adapters`'); continue; }
    const text = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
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
