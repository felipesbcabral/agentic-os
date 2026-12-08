#!/usr/bin/env node
// agentic-os CLI: `init` and `update` install the method INTO a project (.agentic-os/),
// `context ...` dispatches to the context engine in ./context/.
// Zero dependencies. Files come from the package folder itself (import.meta.url), never from the network.
import {
  existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';

const SELF = fileURLToPath(import.meta.url);
// The package root is the parent of the folder holding this script. The vendored copy
// (<project>/.agentic-os/bin/agentic-os.mjs) mirrors the layout, so the same rule holds there.
const PKG_ROOT = resolve(dirname(SELF), '..');
const VENDOR_DIR = '.agentic-os';
const MANIFEST = `${VENDOR_DIR}/manifest.json`;
const HARNESSES = ['claude-code', 'codex', 'any'];
const PLACEHOLDER = /<caminho-do-repo[^>]*>/g;
const NEXT_STEP = 'Próximo passo: abra a sua IA nesta pasta e mande "Leia .agentic-os/bootstrap/BOOTSTRAP.md e converta o agentic-os para este projeto."';
const HOOK_EVENTS = [
  ['UserPromptSubmit', 'user-prompt'],
  ['SessionStart', 'session-start'],
];

const USAGE = `agentic-os ${readVersion()}

Uso:
  agentic-os init [dir] [--harness claude-code|codex|any] [--dry-run]
  agentic-os update [dir] [--dry-run]
  agentic-os context <pack|gate|verify|adapters|hook> [...]

init copia o método para <dir>/.agentic-os/, cria AGENTS.md e knowledge/ e instala o harness.
update atualiza os arquivos copiados que o dev não editou e regera o bloco gerado.
AGENTS.md, CLAUDE.md e knowledge/ são do projeto: fora do bloco, update não mexe neles.
--dry-run lista o que seria feito e não escreve nada.`;

class CliError extends Error {}

function readVersion() {
  try {
    return JSON.parse(readFileSync(join(PKG_ROOT, 'package.json'), 'utf8')).version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * sha256 of the content. Text is hashed with CRLF folded to LF so a checkout with
 * core.autocrlf=true does not look like a dev edit; binary (any NUL byte) is hashed as-is.
 */
function sha256(input) {
  let buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (!buf.includes(0) && buf.includes(13)) buf = Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
  return createHash('sha256').update(buf).digest('hex');
}
const toPosix = (p) => p.split(sep).join('/');

/** Recursive file list (posix relative paths, sorted). Skips `tests` and `node_modules` folders. */
function walk(root, base = root) {
  if (!existsSync(root)) return [];
  const out = [];
  for (const name of readdirSync(root).sort()) {
    if (name === 'node_modules' || name === 'tests') continue;
    const abs = join(root, name);
    if (statSync(abs).isDirectory()) out.push(...walk(abs, base));
    else out.push(toPosix(relative(base, abs)));
  }
  return out;
}

/** Read a package file; for .md files the repo-path placeholder becomes the vendored folder. */
function readPackaged(rel, { resolvePlaceholder = false } = {}) {
  const buf = readFileSync(join(PKG_ROOT, rel));
  if (!resolvePlaceholder || !rel.endsWith('.md')) return buf;
  return Buffer.from(buf.toString('utf8').replace(PLACEHOLDER, VENDOR_DIR), 'utf8');
}

/** Files mirrored into <project>/.agentic-os/ with the same layout as the package. */
function vendorEntries() {
  const rels = [
    'bin/agentic-os.mjs', 'package.json', 'bootstrap/BOOTSTRAP.md', 'bootstrap/UPGRADE.md', 'bootstrap/RESTRUCTURE.md',
    'adapters/any-llm/PROTOCOL.md',
    // BOOTSTRAP points to these, so they must exist in the vendored copy.
    'adapters/claude-code/INSTALL.md', 'adapters/codex/INSTALL.md',
  ];
  const ctx = join(PKG_ROOT, 'bin', 'context');
  if (existsSync(ctx)) {
    for (const f of readdirSync(ctx).sort()) if (f.endsWith('.mjs')) rels.push(`bin/context/${f}`);
  }
  for (const dir of ['core', 'lessons', 'bootstrap/templates', 'adapters/claude-code/skills', 'adapters/claude-code/commands', 'adapters/codex/prompts']) {
    for (const f of walk(join(PKG_ROOT, dir), PKG_ROOT)) rels.push(f);
  }
  return rels
    .filter((rel) => existsSync(join(PKG_ROOT, rel)))
    .map((rel) => ({ rel: `${VENDOR_DIR}/${rel}`, content: readPackaged(rel) }));
}

/** Harness-specific files copied outside .agentic-os/. */
function harnessEntries(harness) {
  const entries = [];
  if (harness === 'claude-code') {
    for (const [from, to] of [['adapters/claude-code/skills', '.claude/skills'], ['adapters/claude-code/commands', '.claude/commands']]) {
      for (const f of walk(join(PKG_ROOT, from), join(PKG_ROOT, from))) {
        entries.push({ rel: `${to}/${f}`, content: readPackaged(`${from}/${f}`, { resolvePlaceholder: true }) });
      }
    }
  } else if (harness === 'codex') {
    // Layout documented in adapters/codex/INSTALL.md (<skills>/<name>/SKILL.md), scoped to the project.
    const from = 'adapters/codex/prompts';
    for (const f of walk(join(PKG_ROOT, from), join(PKG_ROOT, from))) {
      const m = /^(.+)\.SKILL\.md$/.exec(f);
      if (m) entries.push({ rel: `.codex/skills/${m[1]}/SKILL.md`, content: readPackaged(`${from}/${f}`, { resolvePlaceholder: true }) });
    }
  }
  return entries;
}

/** Files created once and then owned by the dev (never rewritten by update). */
function seedEntries(harness) {
  const t = 'bootstrap/templates';
  const seeds = [{ rel: 'AGENTS.md', content: readPackaged(`${t}/AGENTS.template.md`) }];
  if (harness === 'claude-code') {
    seeds.push({ rel: 'CLAUDE.md', content: readPackaged(`${t}/CLAUDE.template.md`) });
    seeds.push({ rel: 'CLAUDE.local.md', content: readPackaged(`${t}/CLAUDE.local.template.md`) });
  }
  for (const f of walk(join(PKG_ROOT, t, 'knowledge'), join(PKG_ROOT, t, 'knowledge'))) {
    seeds.push({ rel: `knowledge/${f}`, content: readPackaged(`${t}/knowledge/${f}`) });
  }
  return seeds;
}

function writeFileEnsured(abs, buf) {
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, buf);
}

function loadManifest(dir) {
  const abs = join(dir, MANIFEST);
  if (!existsSync(abs)) return null;
  try {
    const m = JSON.parse(readFileSync(abs, 'utf8'));
    return { version: m.version, harness: m.harness, files: m.files && typeof m.files === 'object' ? m.files : {} };
  } catch {
    throw new CliError(`${MANIFEST} inválido (JSON). Corrija ou apague o arquivo.`);
  }
}

/**
 * Decide and apply one destination file.
 * Managed files follow the manifest rule: only rewrite when the current hash equals the recorded one.
 */
function applyEntry(entry, ctx, { seed = false } = {}) {
  const { dir, dry, old, files, report } = ctx;
  const abs = join(dir, entry.rel);
  const hash = sha256(entry.content);
  if (!existsSync(abs)) {
    // On a case-sensitive disk a name that differs only in case would sit beside the dev's file.
    const twin = ctx.caseTwin(dir, entry.rel);
    if (twin) {
      report.skipped.push(`${entry.rel} (colide com ${twin}: os nomes só diferem na caixa)`);
      return 'skipped';
    }
    if (!dry) writeFileEnsured(abs, entry.content);
    files[entry.rel] = hash;
    report.created.push(entry.rel);
    return 'created';
  }
  const known = old[entry.rel];
  if (known === undefined) {
    report.skipped.push(entry.rel);
    return 'skipped';
  }
  files[entry.rel] = known;
  if (seed) return 'kept';
  const current = sha256(readFileSync(abs));
  if (current !== known) {
    report.edited.push(entry.rel);
    return 'edited';
  }
  if (current === hash) return 'same';
  if (!dry) writeFileEnsured(abs, entry.content);
  files[entry.rel] = hash;
  report.updated.push(entry.rel);
  return 'updated';
}

/** Merge the context hooks into .claude/settings.json, keeping every existing key and hook. */
function mergeHooks(dir, dry, report) {
  const rel = '.claude/settings.json';
  const abs = join(dir, rel);
  let cfg = {};
  if (existsSync(abs)) {
    try {
      cfg = JSON.parse(readFileSync(abs, 'utf8'));
    } catch {
      report.skipped.push(`${rel} (JSON inválido: adicione os hooks à mão)`);
      return;
    }
    if (cfg === null || typeof cfg !== 'object' || Array.isArray(cfg) || (cfg.hooks !== undefined && (typeof cfg.hooks !== 'object' || cfg.hooks === null || Array.isArray(cfg.hooks)))) {
      report.skipped.push(`${rel} (formato inesperado: adicione os hooks à mão)`);
      return;
    }
  }
  const hooks = cfg.hooks ?? {};
  let changed = false;
  for (const [event, arg] of HOOK_EVENTS) {
    const command = `node "$CLAUDE_PROJECT_DIR/${VENDOR_DIR}/bin/agentic-os.mjs" context hook --event ${arg}`;
    const list = Array.isArray(hooks[event]) ? hooks[event] : [];
    const present = list.some((g) => Array.isArray(g?.hooks) && g.hooks.some((h) => h?.command === command));
    if (!present) {
      list.push({ hooks: [{ type: 'command', command }] });
      changed = true;
    }
    hooks[event] = list;
  }
  if (!changed) return;
  cfg.hooks = hooks;
  if (!dry) writeFileEnsured(abs, `${JSON.stringify(cfg, null, 2)}\n`);
  report.merged.push(rel);
}

/** Append CLAUDE.local.md to .gitignore (created if missing, never duplicated). */
function ensureGitignore(dir, dry, report) {
  const abs = join(dir, '.gitignore');
  const text = existsSync(abs) ? readFileSync(abs, 'utf8') : '';
  if (text.split(/\r?\n/).some((l) => l.trim() === 'CLAUDE.local.md')) return;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const prefix = text && !text.endsWith('\n') ? eol : '';
  if (!dry) writeFileEnsured(abs, `${text}${prefix}CLAUDE.local.md${eol}`);
  report.merged.push('.gitignore');
}

/** Write the generated context block (owned by bin/context/adapters.mjs). */
async function writeContextBlock(dir, harness, report, skip) {
  if (!existsSync(join(dirname(SELF), 'context', 'adapters.mjs'))) {
    report.warnings.push('bin/context/adapters.mjs ausente: bloco gerado não foi escrito.');
    return;
  }
  const { writeAdapters } = await import('./context/adapters.mjs');
  const res = await writeAdapters(dir, { harness, skip });
  for (const f of res?.changed ?? []) report.merged.push(`${f} (bloco gerado)`);
}

async function askHarness() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((done) => {
    rl.question(`Qual IA você usa? [1] claude-code  [2] codex  [3] any (padrão: any): `, done);
  });
  rl.close();
  const a = answer.trim().toLowerCase();
  return { 1: 'claude-code', 2: 'codex', 3: 'any', '': 'any' }[a] ?? a;
}

function printReport(report, { dry, command }) {
  const out = [];
  const verbs = dry
    ? { created: 'criaria', updated: 'atualizaria', merged: 'mesclaria' }
    : { created: 'criado', updated: 'atualizado', merged: 'mesclado' };
  if (dry) for (const f of report.created) out.push(`  ${verbs.created}: ${f}`);
  for (const f of report.updated) out.push(`  ${verbs.updated}: ${f}`);
  for (const f of report.merged) out.push(`  ${verbs.merged}: ${f}`);
  for (const f of report.edited) out.push(`  editado pelo dev (mantido): ${f}`);
  for (const f of report.skipped) out.push(`  pulado (já existe e não é do instalador): ${f}`);
  for (const n of report.notes) out.push(`  ${n}`);
  for (const w of report.warnings) out.push(`  aviso: ${w}`);
  out.push(`Resumo: ${report.created.length} ${dry ? 'a criar' : 'criados'}, ${report.updated.length} ${dry ? 'a atualizar' : 'atualizados'}, ${report.skipped.length} pulados, ${report.edited.length} editados pelo dev.`);
  if (command === 'init') out.push(NEXT_STEP);
  console.log(out.join('\n'));
}

const LOCAL_COPY_NOTE = 'Esta é a cópia local: para trazer uma versão nova rode npx github:felipesbcabral/agentic-os update';

/** True when this script is the project's own vendored copy (<dir>/.agentic-os), not the npm package. */
function isLocalCopy(dir) {
  try {
    return realpathSync(PKG_ROOT) === realpathSync(join(dir, VENDOR_DIR));
  } catch {
    return false;
  }
}

async function install(command, dir, harness, dry) {
  const old = loadManifest(dir);
  const corpusModule = join(dirname(SELF), 'context', 'corpus.mjs');
  const caseTwin = existsSync(corpusModule) ? (await import('./context/corpus.mjs')).caseTwin : () => null;
  const ctx = {
    dir, dry, old: old?.files ?? {}, files: {}, caseTwin,
    report: { created: [], updated: [], skipped: [], edited: [], merged: [], notes: [], warnings: [] },
  };
  const { report } = ctx;
  // An AGENTS.md the installer did not create is never modified: the generated block goes into the
  // merge proposal flow instead (see the note below).
  // Instruction files the installer did not create are never modified (BOOTSTRAP rule).
  const INSTRUCTION_FILES = ['AGENTS.md', 'CLAUDE.md'];
  const foreign = [];
  for (const rel of INSTRUCTION_FILES) {
    if ((existsSync(join(dir, rel)) || caseTwin(dir, rel)) && ctx.old[rel] === undefined) foreign.push(rel);
  }

  if (isLocalCopy(dir)) {
    // The vendored copy mirrors what is already installed: recopying would only rewrite files onto themselves.
    report.notes.push(LOCAL_COPY_NOTE);
  } else {
    for (const e of [...vendorEntries(), ...harnessEntries(harness)]) applyEntry(e, ctx);
  }

  const seedStates = {};
  if (command === 'init') {
    for (const seed of seedEntries(harness)) {
      const state = applyEntry(seed, ctx, { seed: true });
      seedStates[seed.rel] = state;
      // A pre-existing instruction file that the installer did not create gets a proposal instead.
      if (INSTRUCTION_FILES.includes(seed.rel) && state === 'skipped') {
        const base = seed.rel.replace(/\.md$/, '');
        report.skipped.pop();
        applyEntry({ rel: `${VENDOR_DIR}/${base}.proposed.md`, content: seed.content }, ctx);
        report.notes.push(`merge manual: ${caseTwin(dir, seed.rel) ?? seed.rel} já existe; compare com ${VENDOR_DIR}/${base}.proposed.md, incorpore o que fizer sentido (método: ${VENDOR_DIR}/bootstrap/RESTRUCTURE.md) e rode: node ${VENDOR_DIR}/bin/agentic-os.mjs context adapters`);
      }
    }
    if (harness === 'claude-code') {
      mergeHooks(dir, dry, report);
      ensureGitignore(dir, dry, report);
    }
  }

  if (!dry) {
    const writeManifest = () => {
      const files = Object.fromEntries(Object.entries({ ...ctx.old, ...ctx.files }).sort(([a], [b]) => (a < b ? -1 : 1)));
      writeFileEnsured(join(dir, MANIFEST), `${JSON.stringify({ version: readVersion(), harness, files }, null, 2)}\n`);
    };
    // Manifest first: if the block step throws, the installed files are still tracked.
    writeManifest();
    // Foreign instruction files are never opened for writing.
    await writeContextBlock(dir, harness, report, foreign);
    // Seeds created in this run were just edited by the managed block: record the final hash.
    for (const rel of INSTRUCTION_FILES) {
      if (seedStates[rel] === 'created') ctx.files[rel] = sha256(readFileSync(join(dir, rel)));
    }
    writeManifest();
  }
  printReport(report, { dry, command });
}

async function main(argv) {
  if (argv[0] === 'context') {
    if (!existsSync(join(dirname(SELF), 'context', 'index.mjs'))) {
      throw new CliError('módulo de contexto ausente (bin/context/index.mjs).');
    }
    const { runContext } = await import('./context/index.mjs');
    const io = { stdin: process.stdin, stdout: process.stdout, stderr: process.stderr, cwd: process.cwd(), env: process.env };
    const code = (await runContext(argv.slice(1), io)) ?? 0;
    // A hook must end even if the harness never closes the stdin pipe (a pending read keeps the loop alive).
    // Flush stdout first: on an async pipe, exiting with a pending write drops part of the injected context.
    if (argv[1] === 'hook') {
      await new Promise((done) => process.stdout.write('', done));
      process.exit(code);
    }
    return code;
  }

  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: { harness: { type: 'string' }, 'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    });
  } catch (e) {
    throw new CliError(`argumento inválido (${e.message})`);
  }
  const { values, positionals } = parsed;
  const [command, target] = positionals;
  if (values.help || (command === undefined && !argv.length)) {
    console.log(USAGE);
    return 0;
  }
  if (command !== 'init' && command !== 'update') throw new CliError(`comando desconhecido: ${command ?? '(vazio)'}. Use --help.`);
  if (positionals.length > 2) throw new CliError('argumentos demais. Use --help.');

  const dir = resolve(target ?? process.cwd());
  const dry = Boolean(values['dry-run']);
  let harness = values.harness;
  if (command === 'init') {
    if (harness === undefined) harness = process.stdin.isTTY && process.stdout.isTTY ? await askHarness() : 'any';
  } else {
    harness ??= loadManifest(dir)?.harness ?? 'any';
  }
  if (!HARNESSES.includes(harness)) throw new CliError(`harness inválido: "${harness}". Use ${HARNESSES.join(', ')}.`);

  if (command === 'update' && !loadManifest(dir)) {
    throw new CliError(`${MANIFEST} não encontrado em ${dir}. Rode "agentic-os init" primeiro.`);
  }
  console.log(`agentic-os ${command} (harness: ${harness}${dry ? ', dry-run' : ''}) em ${dir}`);
  await install(command, dir, harness, dry);
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => { process.exitCode = code; },
  (e) => {
    if (e instanceof CliError) console.error(`ERRO: ${e.message}`);
    else console.error(`ERRO: ${e?.stack ?? e}`);
    process.exitCode = 1;
  },
);
