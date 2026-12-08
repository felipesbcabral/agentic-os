// Tests for bootstrap/validate-agentic-os.mjs. Each test copies the repo to a temp dir,
// injects one condition and runs the validator against that copy.
// Run: node --test bootstrap/tests/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, appendFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VALIDATOR = join(REPO, 'bootstrap', 'validate-agentic-os.mjs');
const SKIP = new Set(['.git', 'node_modules', '.agentic-os-denylist', '.claude']);

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'aos-validate-'));
  cpSync(REPO, dir, { recursive: true, filter: (src) => !SKIP.has(basename(src)) });
  return dir;
}

function run(root) {
  const r = spawnSync(process.execPath, [VALIDATOR, root], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}

function walkMd(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walkMd(p));
    else if (e.endsWith('.md')) out.push(p);
  }
  return out;
}

test('repo_limpo_passa', () => {
  const r = run(fixture());
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /agentic-os validate: OK/);
});

test('caminho_de_usuario_em_core_reprova', () => {
  const dir = fixture();
  appendFileSync(join(dir, 'core', '01-judgment.md'), '\nVeja C:\\Users\\fulano\\x\n');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /FAIL {2}core\/01-judgment\.md:\d+: caminho absoluto/);
});

test('email_em_adapter_reprova', () => {
  const dir = fixture();
  appendFileSync(join(dir, 'adapters', 'README.md'), '\ncontato: fulano@empresa.com\n');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /FAIL {2}adapters\/README\.md:\d+: e-mail/);
});

test('termo_da_denylist_em_lesson_reprova', () => {
  const dir = fixture();
  writeFileSync(join(dir, '.agentic-os-denylist'), '# nomes do projeto de origem\nAcmeCorp\n');
  appendFileSync(join(dir, 'lessons', 'gate-design.md'), '\nVisto no AcmeCorp.\n');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /FAIL {2}lessons\/gate-design\.md:\d+: termo da denylist "AcmeCorp"/);
});

test('termo_da_denylist_em_docs_passa', () => {
  const dir = fixture();
  writeFileSync(join(dir, '.agentic-os-denylist'), 'AcmeCorp\n');
  appendFileSync(join(dir, 'docs', 'HISTORY.md'), '\nOrigem: AcmeCorp.\n');
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
});

test('denylist_casa_palavra_inteira_sem_caixa', () => {
  const dir = fixture();
  writeFileSync(join(dir, '.agentic-os-denylist'), 'acme\n');
  appendFileSync(join(dir, 'core', '02-execution.md'), '\nacmeizado nao casa; ACME casa.\n');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.equal((r.out.match(/termo da denylist/g) || []).length, 1, r.out);
});

test('sem_denylist_roda_embutidas', () => {
  const r = run(fixture());
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /genericidade/);
});

test('crlf_na_arvore_nao_quebra', () => {
  const dir = fixture();
  for (const f of walkMd(dir)) writeFileSync(f, readFileSync(f, 'utf8').replace(/\r?\n/g, '\r\n'));
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
});

test('lesson_sem_why_reprova', () => {
  const dir = fixture();
  writeFileSync(join(dir, 'lessons', 'x.md'), '# X\n\nfato.\n\n**How to apply:** algo.\n');
  appendFileSync(join(dir, 'lessons', 'README.md'), '\n- `x.md`: teste\n');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /lessons\/x\.md: sem \*\*Why:\*\*/);
});

test('protocol_com_carimbo_diferente_do_checklist_reprova', () => {
  // PROTOCOL.md is a condensed copy of core: the stamp forces a human pass when the checklist moves.
  const dir = fixture();
  const p = join(dir, 'adapters', 'any-llm', 'PROTOCOL.md');
  writeFileSync(p, readFileSync(p, 'utf8').replace(/core@[0-9-]+/, 'core@2000-01-01'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /PROTOCOL\.md: carimbo core@2000-01-01 difere do checklist core@/);
});
