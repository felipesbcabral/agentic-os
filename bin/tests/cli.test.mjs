// Tests for bin/agentic-os.mjs (init / update). Each test runs the CLI in a fresh tmp dir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'agentic-os.mjs');
const REPO = resolve(dirname(CLI), '..');
const MARKER_OPEN = '<!-- AGENTIC-OS-CONTEXT -->';

/** Create an empty tmp dir with helpers bound to it. */
function sandbox(sub) {
  const base = mkdtempSync(join(tmpdir(), 'agentic-os-cli-'));
  const dir = sub ? join(base, sub) : base;
  if (sub) mkdirSync(dir, { recursive: true });
  const p = (rel) => join(dir, rel);
  return {
    dir,
    base,
    exists: (rel) => existsSync(p(rel)),
    read: (rel) => readFileSync(p(rel), 'utf8'),
    write: (rel, text) => {
      mkdirSync(dirname(p(rel)), { recursive: true });
      writeFileSync(p(rel), text);
    },
    cleanup: () => rmSync(base, { recursive: true, force: true }),
  };
}

/** Run a script with node; stdout and stderr are merged into `out`. */
function runScript(script, args, cwd) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}`, stdout: r.stdout, stderr: r.stderr };
}
const run = (args, cwd) => runScript(CLI, args, cwd);
const sha = (text) => createHash('sha256').update(text).digest('hex');

test('init_em_pasta_vazia_cria_agents_e_vendor', () => {
  const s = sandbox();
  try {
    const r = run(['init', '--harness', 'any'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.ok(s.exists('AGENTS.md'));
    assert.ok(s.exists('.agentic-os/core/01-judgment.md'));
    assert.ok(s.exists('.agentic-os/manifest.json'));
    assert.ok(s.exists('.agentic-os/bin/agentic-os.mjs'));
    assert.ok(s.exists('.agentic-os/bootstrap/BOOTSTRAP.md'));
    assert.ok(s.exists('.agentic-os/adapters/any-llm/PROTOCOL.md'));
    assert.ok(s.exists('.agentic-os/bootstrap/RESTRUCTURE.md'));
    assert.ok(s.exists('knowledge/START-HERE.md'));
    assert.ok(s.exists('knowledge/config.json'));
    assert.ok(!s.exists('.claude'), 'harness any must not create .claude');
    assert.match(r.out, /Próximo passo: abra a sua IA nesta pasta e mande "Leia \.agentic-os\/bootstrap\/BOOTSTRAP\.md e converta o agentic-os para este projeto\."\s*$/);
  } finally { s.cleanup(); }
});

test('manifest_registra_sha256_de_cada_arquivo_escrito', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'any'], s.dir).code, 0);
    const m = JSON.parse(s.read('.agentic-os/manifest.json'));
    assert.equal(m.version, JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).version);
    const rel = '.agentic-os/core/01-judgment.md';
    assert.equal(m.files[rel], sha(readFileSync(join(s.dir, rel))));
    assert.ok(!(rel.replace(/\//g, '\\') in m.files), 'keys use forward slashes');
  } finally { s.cleanup(); }
});

test('init_nao_altera_claude_md_existente', () => {
  const s = sandbox();
  try {
    s.write('CLAUDE.md', 'instrucoes do time');
    const r = run(['init', '--harness', 'claude-code'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.equal(s.read('CLAUDE.md'), 'instrucoes do time');
    assert.ok(s.exists('.agentic-os/CLAUDE.proposed.md'));
    assert.match(r.out, /merge manual: CLAUDE\.md/);
    assert.match(r.out, /\.agentic-os\/bootstrap\/RESTRUCTURE\.md/);
  } finally { s.cleanup(); }
});

test('init_codex_nao_altera_claude_md_existente', () => {
  const s = sandbox();
  try {
    s.write('CLAUDE.md', 'instrucoes do time');
    const r = run(['init', '--harness', 'codex'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.equal(s.read('CLAUDE.md'), 'instrucoes do time');
  } finally { s.cleanup(); }
});

test('init_nao_sobrescreve_agents_existente', () => {
  const s = sandbox();
  try {
    s.write('AGENTS.md', 'meu');
    const r = run(['init', '--harness', 'any'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.ok(s.read('AGENTS.md').startsWith('meu'));
    assert.ok(s.exists('.agentic-os/AGENTS.proposed.md'));
    assert.match(r.out, /merge manual/);
  } finally { s.cleanup(); }
});

test('dry_run_nao_escreve_nada', () => {
  const s = sandbox();
  try {
    const r = run(['init', '--harness', 'claude-code', '--dry-run'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(readdirSync(s.dir), []);
    assert.match(r.out, /criaria/);
  } finally { s.cleanup(); }
});

test('harness_claude_cria_claude_md_com_import', () => {
  const s = sandbox();
  try {
    const r = run(['init', '--harness', 'claude-code'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.match(s.read('CLAUDE.md'), /@AGENTS\.md/);
    assert.ok(s.exists('CLAUDE.local.md'));
    assert.ok(s.exists('.claude/skills/loop-global/SKILL.md'));
    assert.ok(s.exists('.claude/commands/task.md'));
    assert.ok(s.exists('.claude/settings.json'));
  } finally { s.cleanup(); }
});

test('skill_existente_de_terceiro_e_pulada', () => {
  const s = sandbox();
  try {
    s.write('.claude/skills/loop-global/SKILL.md', 'meu');
    const r = run(['init', '--harness', 'claude-code'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.equal(s.read('.claude/skills/loop-global/SKILL.md'), 'meu');
    assert.match(r.out, /pulado/);
  } finally { s.cleanup(); }
});

test('update_preserva_arquivo_editado', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'any'], s.dir).code, 0);
    const rel = '.agentic-os/core/01-judgment.md';
    s.write(rel, `${s.read(rel)}\nedição do dev\n`);
    const r = run(['update'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.match(s.read(rel), /edição do dev/);
    assert.match(r.out, /editado pelo dev/);
  } finally { s.cleanup(); }
});

test('update_reescreve_arquivo_intacto_e_nao_toca_arquivo_do_dev', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'any'], s.dir).code, 0);
    const rel = '.agentic-os/lessons/README.md';
    // Simulate an older installed version: content differs from the package, manifest matches it.
    const old = 'versão antiga\n';
    s.write(rel, old);
    const m = JSON.parse(s.read('.agentic-os/manifest.json'));
    m.files[rel] = sha(old);
    s.write('.agentic-os/manifest.json', JSON.stringify(m));
    s.write('knowledge/START-HERE.md', 'do dev');
    const r = run(['update'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.equal(s.read(rel), readFileSync(join(REPO, 'lessons/README.md'), 'utf8'));
    assert.equal(s.read('knowledge/START-HERE.md'), 'do dev');
  } finally { s.cleanup(); }
});

test('update_roda_da_copia_vendorizada', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'any'], s.dir).code, 0);
    const r = runScript(join(s.dir, '.agentic-os', 'bin', 'agentic-os.mjs'), ['update'], s.dir);
    assert.equal(r.code, 0, r.out);
  } finally { s.cleanup(); }
});

test('caminho_com_espaco_e_acento', () => {
  const s = sandbox('projeto ação');
  try {
    const r = run(['init', '--harness', 'claude-code'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.ok(s.exists('AGENTS.md'));
  } finally { s.cleanup(); }
});

test('harness_invalido_sai_1', () => {
  const s = sandbox();
  try {
    const r = run(['init', '--harness', 'xyz'], s.dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /ERRO: harness/);
    assert.deepEqual(readdirSync(s.dir), []);
  } finally { s.cleanup(); }
});

test('help_sai_0_e_comando_desconhecido_sai_1', () => {
  const s = sandbox();
  try {
    const h = run(['--help'], s.dir);
    assert.equal(h.code, 0);
    assert.match(h.out, /agentic-os init/);
    const u = run(['bogus'], s.dir);
    assert.equal(u.code, 1);
    assert.match(u.out, /ERRO:/);
  } finally { s.cleanup(); }
});

test('init_claude_registra_hooks_sem_apagar_existentes', () => {
  const s = sandbox();
  try {
    const pre = { permissions: { allow: ['Bash(ls)'] }, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo pre' }] }] } };
    s.write('.claude/settings.json', JSON.stringify(pre, null, 2));
    const r = run(['init', '--harness', 'claude-code'], s.dir);
    assert.equal(r.code, 0, r.out);
    const cfg = JSON.parse(s.read('.claude/settings.json'));
    assert.deepEqual(cfg.permissions, pre.permissions);
    assert.deepEqual(cfg.hooks.PreToolUse, pre.hooks.PreToolUse);
    const up = cfg.hooks.UserPromptSubmit[0].hooks[0];
    assert.equal(up.type, 'command');
    assert.equal(up.command, 'node "$CLAUDE_PROJECT_DIR/.agentic-os/bin/agentic-os.mjs" context hook --event user-prompt');
    const ss = cfg.hooks.SessionStart[0].hooks[0];
    assert.equal(ss.command, 'node "$CLAUDE_PROJECT_DIR/.agentic-os/bin/agentic-os.mjs" context hook --event session-start');
  } finally { s.cleanup(); }
});

test('rerun_nao_duplica_hooks', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'claude-code'], s.dir).code, 0);
    assert.equal(run(['init', '--harness', 'claude-code'], s.dir).code, 0);
    assert.equal(run(['update'], s.dir).code, 0);
    const cfg = JSON.parse(s.read('.claude/settings.json'));
    assert.equal(cfg.hooks.UserPromptSubmit.length, 1);
    assert.equal(cfg.hooks.SessionStart.length, 1);
  } finally { s.cleanup(); }
});

test('init_poe_claude_local_no_gitignore', () => {
  const s = sandbox();
  try {
    s.write('.gitignore', 'node_modules/\n');
    assert.equal(run(['init', '--harness', 'claude-code'], s.dir).code, 0);
    assert.equal(run(['init', '--harness', 'claude-code'], s.dir).code, 0);
    const text = s.read('.gitignore');
    assert.match(text, /^CLAUDE\.local\.md$/m);
    assert.match(text, /^node_modules\/$/m);
    assert.equal(text.split('\n').filter((l) => l.trim() === 'CLAUDE.local.md').length, 1);
  } finally { s.cleanup(); }
});

test('init_cria_gitignore_quando_falta', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'claude-code'], s.dir).code, 0);
    assert.match(s.read('.gitignore'), /^CLAUDE\.local\.md$/m);
  } finally { s.cleanup(); }
});

test('harness_codex_copia_prompts_sem_placeholder', () => {
  const s = sandbox();
  try {
    const r = run(['init', '--harness', 'codex'], s.dir);
    assert.equal(r.code, 0, r.out);
    const text = s.read('.codex/skills/agentic-loop/SKILL.md');
    assert.doesNotMatch(text, /caminho-do-repo/);
    assert.match(text, /\.agentic-os\/core\/05-loop-engineering\.md/);
    assert.ok(!s.exists('.claude'));
  } finally { s.cleanup(); }
});

test('init_escreve_bloco_gerado_via_adapters', () => {
  // Depends on bin/context/adapters.mjs (owned by the context engine).
  const s = sandbox();
  try {
    const r = run(['init', '--harness', 'claude-code'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.ok(s.read('AGENTS.md').includes(MARKER_OPEN), 'AGENTS.md has the managed block');
    // CLAUDE.md imports AGENTS.md, so a second copy of the block would load twice.
    assert.ok(!s.read('CLAUDE.md').includes(MARKER_OPEN), 'CLAUDE.md does not repeat the block');
    assert.match(s.read('CLAUDE.md'), /^@AGENTS\.md$/m);
  } finally { s.cleanup(); }
});

test('init_instalado_passa_no_verify_sem_link_quebrado_nem_entrada_longa', () => {
  // The walk test on a fresh install: every route in the seeded files resolves and the entry stays short.
  for (const harness of ['claude-code', 'codex']) {
    const s = sandbox();
    try {
      assert.equal(run(['init', '--harness', harness], s.dir).code, 0);
      const r = run(['context', 'verify'], s.dir);
      assert.equal(r.code, 0, r.out);
      assert.doesNotMatch(r.out, /link quebrado|linhas fora do bloco/, r.out);
    } finally { s.cleanup(); }
  }
});

/** Makes `dir` case-sensitive where the OS allows (Linux already is). False when it cannot. */
const caseSensitive = (dir) => process.platform === 'linux'
  || (process.platform === 'win32' && spawnSync('fsutil.exe', ['file', 'setCaseSensitiveInfo', dir, 'enable']).status === 0);

test('init_nao_cria_agents_ao_lado_de_agents_minusculo', (t) => {
  // On a case-sensitive disk both names would coexist, then collide on a Windows or macOS clone.
  const s = sandbox();
  try {
    if (!caseSensitive(s.dir)) { t.skip('sem pasta sensível a caixa neste sistema'); return; }
    s.write('agents.md', 'instrucoes do time');
    const r = run(['init', '--harness', 'any'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(readdirSync(s.dir).filter((f) => f.toLowerCase() === 'agents.md'), ['agents.md']);
    assert.equal(s.read('agents.md'), 'instrucoes do time');
    assert.match(r.out, /merge manual: agents\.md já existe/);
  } finally { s.cleanup(); }
});

test('update_trata_crlf_como_arquivo_intacto', () => {
  // A teammate cloning on Windows with core.autocrlf=true gets CRLF files: that is not a dev edit.
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'claude-code'], s.dir).code, 0);
    const rels = ['.agentic-os/core/01-judgment.md', '.claude/commands/task.md'];
    for (const rel of rels) s.write(rel, s.read(rel).replace(/\r?\n/g, '\r\n'));
    const r = run(['update'], s.dir);
    assert.equal(r.code, 0, r.out);
    for (const rel of rels) assert.doesNotMatch(r.out, new RegExp(`editado pelo dev \\(mantido\\): ${rel.replace(/[.]/g, '\\.')}`));
    assert.match(r.out, /0 editados pelo dev/);
  } finally { s.cleanup(); }
});

test('update_da_copia_local_avisa_para_usar_npx_latest', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'any'], s.dir).code, 0);
    const r = runScript(join(s.dir, '.agentic-os', 'bin', 'agentic-os.mjs'), ['update'], s.dir);
    assert.equal(r.code, 0, r.out);
    assert.ok(r.out.includes('Esta é a cópia local: para trazer uma versão nova rode npx github:felipesbcabral/agentic-os update'), r.out);
    // The package-root update must not print it.
    assert.ok(!run(['update'], s.dir).out.includes('Esta é a cópia local'));
  } finally { s.cleanup(); }
});

test('init_nao_escreve_em_agents_existente_somente_leitura', () => {
  // A foreign AGENTS.md must never be opened for writing, and the manifest must still be written.
  const s = sandbox();
  try {
    s.write('AGENTS.md', 'meu');
    chmodSync(join(s.dir, 'AGENTS.md'), 0o444);
    const r = run(['init', '--harness', 'any'], s.dir);
    chmodSync(join(s.dir, 'AGENTS.md'), 0o644);
    assert.equal(r.code, 0, r.out);
    assert.equal(s.read('AGENTS.md'), 'meu');
    assert.ok(s.exists('.agentic-os/manifest.json'));
  } finally { s.cleanup(); }
});

test('todo_arquivo_vendorizado_esta_no_files_do_package', () => {
  // `npx github:` installs from the packed tarball: a vendored file missing from "files" works in
  // this checkout and is absent for every user.
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'claude-code'], s.dir).code, 0);
    const { files } = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'));
    // npm always packs package.json, whatever "files" says.
    const covered = (rel) => rel === 'package.json'
      || files.some((f) => !f.startsWith('!') && (f.endsWith('/') ? rel.startsWith(f) : rel === f));
    const m = JSON.parse(s.read('.agentic-os/manifest.json'));
    const vendored = Object.keys(m.files).filter((k) => k.startsWith('.agentic-os/') && !k.endsWith('.proposed.md'));
    assert.ok(vendored.length > 50);
    assert.deepEqual(vendored.map((k) => k.slice('.agentic-os/'.length)).filter((rel) => !covered(rel)), []);
  } finally { s.cleanup(); }
});

test('init_vendoriza_install_md_dos_harnesses', () => {
  const s = sandbox();
  try {
    assert.equal(run(['init', '--harness', 'any'], s.dir).code, 0);
    assert.ok(s.exists('.agentic-os/adapters/claude-code/INSTALL.md'));
    assert.ok(s.exists('.agentic-os/adapters/codex/INSTALL.md'));
  } finally { s.cleanup(); }
});

test('context_hook_encerra_mesmo_com_stdin_aberto', async () => {
  const s = sandbox();
  try {
    const child = spawn(process.execPath, [CLI, 'context', 'hook', '--event', 'user-prompt'], { cwd: s.dir, stdio: ['pipe', 'pipe', 'pipe'] });
    // stdin is never closed: the process must still exit by itself.
    const exited = await new Promise((done) => {
      const timer = setTimeout(() => { child.kill(); done(false); }, 8000);
      child.on('exit', () => { clearTimeout(timer); done(true); });
    });
    assert.ok(exited, 'hook process stayed alive with an open stdin pipe');
  } finally { s.cleanup(); }
});

test('context_hook_entrega_saida_inteira_com_stdout_assincrono', async () => {
  // Codex review on PR #2: exiting with a pending stdout write drops the injected context.
  // The preload makes every stdout write land later, like an async pipe under back-pressure.
  const s = sandbox();
  try {
    s.write('knowledge/rules/BR-X-001.json', JSON.stringify({
      id: 'BR-X-001', title: 'Regra X', status: 'active', criticality: 'critical',
      statement: 'Enunciado X', triggers: { keywords: ['pagamento'] },
      mustNot: ['alterar parcela paga'], doesNotApplyWhen: ['texto de tela'],
    }));
    s.write('slow-stdout.mjs', [
      'const realWrite = process.stdout.write.bind(process.stdout);',
      'process.stdout.write = (chunk, encoding, cb) => {',
      "  if (typeof encoding === 'function') { cb = encoding; encoding = undefined; }",
      '  setTimeout(() => realWrite(chunk, encoding, cb), 100);',
      '  return false;',
      '};',
      '',
    ].join('\n'));
    const preload = pathToFileURL(join(s.dir, 'slow-stdout.mjs')).href;
    const child = spawn(process.execPath, ['--import', preload, CLI, 'context', 'hook', '--event', 'user-prompt'], {
      cwd: s.dir, env: { ...process.env, CLAUDE_PROJECT_DIR: s.dir }, stdio: ['pipe', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (c) => { out += c; });
    child.stdin.end(JSON.stringify({ prompt: 'mexer no pagamento parcelado' }));
    const code = await new Promise((done) => child.on('close', done));
    assert.equal(code, 0);
    assert.match(out, /BR-X-001/);
    assert.match(out, /<\/contexto-canonico>/);
  } finally { s.cleanup(); }
});
