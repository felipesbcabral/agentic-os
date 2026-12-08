#!/usr/bin/env node
// validate-agentic-os.mjs — mechanical gate over the repo itself (core/04: prose does
// not hold; assertions do). Cross-platform (Windows/POSIX). Exit 0 = green.
//
// Checks:
//   1. Every `NN-*.md` reference inside core/, README.md and adapters/ resolves to a
//      real file in core/.
//   2. Relative .md links/refs in core docs (../bootstrap/..., ../adapters/...) resolve.
//   3. Placeholders `<caminho-do-repo...>` only appear in allowed template locations,
//      and each installer documents the substitution step.
//   4. Workflow reference scripts parse as plain JS (node --check) and export meta.
//   5. Every lesson listed in lessons/README.md exists, and every lesson file is listed.
//   6. Genericity: outside docs/, no absolute user path, no e-mail, and no term from the
//      optional local denylist (<root>/.agentic-os-denylist, one term per line, # comments,
//      whole-word and case-insensitive match). The denylist is gitignored on purpose.
//   7. Every lesson has **Why:** and **How to apply:**.
//   8. adapters/any-llm/PROTOCOL.md (a condensed copy of core/) carries the stamp of the delta
//      checklist in bootstrap/UPGRADE.md: a new checklist version forces a pass over it.
//
// Usage: node bootstrap/validate-agentic-os.mjs [root]   (default root: this repo)

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.argv[2]
  ? resolve(process.argv[2])
  : resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const ok = (msg) => console.log(`  ok  ${msg}`);
const fail = (msg) => { errors.push(msg); console.log(`FAIL  ${msg}`); };

// Strip CR so a Windows checkout (core.autocrlf=true) validates the same as LF.
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const mdFiles = (dir) => {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...mdFiles(p));
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
};

// ---- 1+2. core doc references resolve -------------------------------------
const coreDir = join(ROOT, 'core');
const coreDocs = readdirSync(coreDir).filter((f) => f.endsWith('.md'));
const scanTargets = [
  ...coreDocs.map((f) => join(coreDir, f)),
  join(ROOT, 'README.md'),
  ...mdFiles(join(ROOT, 'adapters')),
  ...mdFiles(join(ROOT, 'bootstrap')),
];
let refCount = 0;
for (const file of scanTargets) {
  const text = read(file);
  // `NN-slug.md` style refs → must exist in core/
  for (const m of text.matchAll(/`(\d{2}-[a-z0-9-]+\.md)`/g)) {
    refCount++;
    if (!existsSync(join(coreDir, m[1]))) fail(`${file}: referência quebrada -> core/${m[1]}`);
  }
  // relative ../path/file.md refs inside backticks → must exist relative to the file
  for (const m of text.matchAll(/`((?:\.\.\/)+[a-zA-Z0-9_\-./]+?\.(?:md|mjs|json))`/g)) {
    refCount++;
    if (!existsSync(resolve(dirname(file), m[1]))) fail(`${file}: referência quebrada -> ${m[1]}`);
  }
  // relative dir refs like `../adapters/claude-code/workflows/` → dir must exist
  for (const m of text.matchAll(/`((?:\.\.\/)+[a-zA-Z0-9_\-./]+?\/)`/g)) {
    refCount++;
    if (!existsSync(resolve(dirname(file), m[1]))) fail(`${file}: diretório referenciado não existe -> ${m[1]}`);
  }
}
if (!errors.length) ok(`${refCount} referencias de arquivo resolvem`);

// ---- 3. placeholders only where documented --------------------------------
const PLACEHOLDER = /<caminho-do-repo[^>]*>/;
const allowedPlaceholder = [
  join(ROOT, 'adapters', 'codex', 'prompts'),
  join(ROOT, 'adapters', 'codex', 'INSTALL.md'),
  join(ROOT, 'adapters', 'claude-code', 'INSTALL.md'),
  join(ROOT, 'adapters', 'claude-code', 'commands'),
  join(ROOT, 'bootstrap', 'templates'),
];
let phCount = 0;
for (const file of [...mdFiles(join(ROOT, 'adapters')), ...mdFiles(join(ROOT, 'bootstrap')), ...mdFiles(coreDir)]) {
  if (!PLACEHOLDER.test(read(file))) continue;
  phCount++;
  if (!allowedPlaceholder.some((a) => resolve(file).startsWith(resolve(a)))) {
    fail(`${file}: placeholder <caminho-do-repo...> fora de local permitido`);
  }
}
const codexInstall = read(join(ROOT, 'adapters', 'codex', 'INSTALL.md'));
if (!/sed ..s\|<caminho-do-repo-agentic-os>|/.test(codexInstall) && !codexInstall.includes('-replace'))
  fail('adapters/codex/INSTALL.md: passo de substituição do placeholder sumiu');
else ok(`${phCount} arquivos com placeholder, todos em local permitido + substituicao documentada`);

// ---- 4. workflow scripts parse and export meta ----------------------------
const wfDir = join(ROOT, 'adapters', 'claude-code', 'workflows-experimental');
if (!existsSync(wfDir)) fail('adapters/claude-code/workflows-experimental/ não existe');
else {
  const scripts = readdirSync(wfDir).filter((f) => f.endsWith('.js'));
  for (const s of scripts) {
    const p = join(wfDir, s);
    try {
      execFileSync(process.execPath, ['--check', p], { stdio: 'pipe' });
    } catch (e) {
      fail(`${s}: não parseia como JS puro — ${String(e.stderr).split('\n')[0]}`);
      continue;
    }
    if (!/export const meta\s*=/.test(read(p))) fail(`${s}: sem 'export const meta'`);
  }
  if (!errors.some((e) => e.includes('.js'))) ok(`${scripts.length} workflow scripts parseiam (JS puro) e exportam meta`);
}

// ---- 5. lessons index in sync ----------------------------------------------
const lessonsDir = join(ROOT, 'lessons');
const lessonFiles = readdirSync(lessonsDir).filter((f) => f.endsWith('.md') && f !== 'README.md');
const lessonsIndex = read(join(lessonsDir, 'README.md'));
for (const f of lessonFiles) if (!lessonsIndex.includes(`\`${f}\``)) fail(`lessons/README.md: não lista ${f}`);
for (const m of lessonsIndex.matchAll(/- `([a-z0-9-]+\.md)`/g))
  if (!existsSync(join(lessonsDir, m[1]))) fail(`lessons/README.md lista ${m[1]}, que não existe`);
if (!errors.some((e) => e.includes('lessons'))) ok(`${lessonFiles.length} lessons em sync com o indice`);

// ---- 6. genericity ----------------------------------------------------------
const rel = (p) => relative(ROOT, p).split(sep).join('/');
const SKIP_DIRS = new Set(['tests', 'node_modules']);
const textFiles = (dir) => {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) out.push(...textFiles(p)); }
    else if (/\.(md|mjs|js|json|py|sh)$/.test(e.name)) out.push(p);
  }
  return out;
};
const genericTargets = [
  ...['core', 'lessons', 'bootstrap', 'adapters', 'bin'].flatMap((d) => textFiles(join(ROOT, d))),
  join(ROOT, 'README.md'),
].filter((p) => existsSync(p));
const builtin = [
  { re: /[A-Za-z]:[\\/]Users[\\/]|\/home\/[a-z]|\/Users\/[a-z]/, why: 'caminho absoluto de usuário' },
  { re: /[\w.+-]+@[\w-]+\.[a-z][\w.]*/i, why: 'e-mail' },
];
const denyFile = join(ROOT, '.agentic-os-denylist');
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const denyTerms = existsSync(denyFile)
  ? read(denyFile).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  : [];
const denyRes = denyTerms.map((t) => ({ t, re: new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRe(t)}(?![\\p{L}\\p{N}_])`, 'iu') }));
let genericFails = 0;
for (const file of genericTargets) {
  read(file).split('\n').forEach((line, i) => {
    for (const b of builtin) if (b.re.test(line)) { genericFails++; fail(`${rel(file)}:${i + 1}: ${b.why}`); }
    for (const d of denyRes) if (d.re.test(line)) { genericFails++; fail(`${rel(file)}:${i + 1}: termo da denylist "${d.t}"`); }
  });
}
if (!genericFails) ok(`genericidade: ${genericTargets.length} arquivos sem caminho de usuário, e-mail ou termo da denylist (${denyTerms.length} termos)`);

// ---- 7. lesson format --------------------------------------------------------
let formatFails = 0;
for (const f of lessonFiles) {
  const t = read(join(lessonsDir, f));
  for (const mark of ['**Why:**', '**How to apply:**'])
    if (!t.includes(mark)) { formatFails++; fail(`lessons/${f}: sem ${mark}`); }
}
if (!formatFails) ok(`${lessonFiles.length} lessons com Why e How to apply`);

// ---- 8. PROTOCOL stamp follows the delta checklist ---------------------------
const checklist = /Versão do checklist: (core@[0-9-]+)/.exec(read(join(ROOT, 'bootstrap', 'UPGRADE.md')))?.[1];
const stamp = /core@[0-9-]+/.exec(read(join(ROOT, 'adapters', 'any-llm', 'PROTOCOL.md')))?.[0];
if (!checklist) fail('bootstrap/UPGRADE.md: sem "Versão do checklist: core@<data>"');
else if (stamp !== checklist) fail(`adapters/any-llm/PROTOCOL.md: carimbo ${stamp ?? '(ausente)'} difere do checklist ${checklist} em bootstrap/UPGRADE.md: reconcilie o PROTOCOL com os deltas e atualize o carimbo`);
else ok(`PROTOCOL.md com o carimbo do checklist ${checklist}`);

// ---- verdict ----------------------------------------------------------------
console.log('');
if (errors.length) {
  console.log(`agentic-os validate: ${errors.length} FALHA(S)`);
  process.exit(1);
}
console.log('agentic-os validate: OK');
