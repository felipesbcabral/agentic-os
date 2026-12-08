// Tests for the context engine (bin/context/*). Fixtures live in os.tmpdir().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { Readable } from 'node:stream';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { runContext } from '../context/index.mjs';
import { writeAdapters } from '../context/adapters.mjs';
import { changedFiles } from '../context/route.mjs';

// ---- helpers ----------------------------------------------------------------
const mk = () => mkdtempSync(join(tmpdir(), 'aos-ctx-'));
const put = (root, rel, content) => {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
};
const read = (root, rel) => readFileSync(join(root, rel), 'utf8');

const rule = (id, o = {}) => ({
  id,
  title: `Regra ${id}`,
  status: 'active',
  criticality: 'critical',
  statement: `Enunciado de ${id}`,
  triggers: { keywords: ['pagamento'] },
  mustNot: ['alterar parcela já paga'],
  doesNotApplyWhen: ['somente texto de tela'],
  ...o,
});

// Builds a knowledge/ fixture. `adapters: false` skips the generated blocks.
function fx({ rules = [], areas, tests = {}, config, adapters = true } = {}) {
  const root = mk();
  for (const r of rules) put(root, `knowledge/rules/${r.id}.json`, r);
  if (areas) put(root, 'knowledge/areas.json', { areas });
  if (config) put(root, 'knowledge/config.json', config);
  for (const [rel, body] of Object.entries(tests)) put(root, rel, body);
  if (adapters && rules.length) writeAdapters(root, { harness: 'claude-code' });
  return root;
}

async function run(root, args, stdin = '', extra = {}) {
  let out = '';
  let err = '';
  const sink = (kind) => ({ write: (s) => { if (kind === 'o') out += s; else err += s; return true; } });
  const code = await runContext(args, {
    ...extra,
    cwd: root,
    stdin: Readable.from(stdin === '' ? [] : [stdin]),
    stdout: sink('o'),
    stderr: sink('e'),
  });
  return { code, out, err };
}

const git = (root, ...a) =>
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', ...a], { cwd: root, encoding: 'utf8' });
const gitInit = (root) => {
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'init', '--allow-empty');
};

const billing = (gate = { build: 'node -e 0', focused: 'npm test -- billing' }) => [
  { name: 'billing', description: 'Cobrança', paths: ['src/billing/**'], gate, rules: ['BR-X-001'] },
];

// ---- Task 21: corpus, routing, pack -------------------------------------------
test('pack_roteia_keyword_sem_acento', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  const { out, code } = await run(root, ['pack', '--task', 'mexer no pagamento parcelado e na conciliação']);
  assert.equal(code, 0);
  assert.match(out, /BR-X-001/);
});

test('pack_keyword_com_acento_casa_texto_sem_acento', async () => {
  const root = fx({ rules: [rule('BR-X-001', { triggers: { keywords: ['conciliação'] } })] });
  const { out } = await run(root, ['pack', '--task', 'ajustar CONCILIACAO bancaria']);
  assert.match(out, /BR-X-001/);
});

test('pack_sem_match_nao_imprime_regra', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  const { out, code } = await run(root, ['pack', '--task', 'trocar cor do botão']);
  assert.equal(code, 0);
  assert.doesNotMatch(out, /BR-/);
});

test('pack_ignora_regra_proposed', async () => {
  const root = fx({ rules: [rule('BR-X-001', { status: 'proposed' })] });
  const { out } = await run(root, ['pack', '--task', 'pagamento']);
  assert.doesNotMatch(out, /BR-X-001/);
});

test('areas_por_glob_duplo_asterisco', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing() });
  const { out } = await run(root, ['pack', '--files', 'src/billing/a/b.ts']);
  assert.match(out, /area: billing/);
  assert.match(out, /BR-X-001/);
});

test('glob_asterisco_simples_nao_cruza_barra', async () => {
  const root = fx({
    rules: [rule('BR-X-001')],
    areas: [{ name: 'flat', paths: ['src/*.ts'], gate: { build: 'node -e 0' }, rules: ['BR-X-001'] }],
  });
  assert.match((await run(root, ['pack', '--files', 'src/a.ts'])).out, /area: flat/);
  assert.doesNotMatch((await run(root, ['pack', '--files', 'src/a/b.ts'])).out, /area: flat/);
});

test('pack_inclui_proibicoes_fora_de_escopo_e_gate', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing() });
  const { out } = await run(root, ['pack', '--task', 'pagamento']);
  assert.match(out, /PROIBIDO/);
  assert.match(out, /alterar parcela já paga/);
  assert.match(out, /FORA DE ESCOPO/);
  assert.match(out, /somente texto de tela/);
  assert.match(out, /npm test -- billing/);
});

test('pack_cabe_em_2k_tokens', async () => {
  const rules = Array.from({ length: 30 }, (_, i) => rule(`BR-X-${String(i + 1).padStart(3, '0')}`));
  const root = fx({ rules });
  const { out } = await run(root, ['pack', '--task', 'pagamento']);
  assert.match(out, /BR-X-030/);
  assert.ok(out.length < 8000, `pack com ${out.length} chars`);
});

test('pack_diff_usa_git_e_arquivos_nao_rastreados', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing() });
  gitInit(root);
  put(root, 'src/billing/novo.ts', 'x');
  const { out } = await run(root, ['pack', '--diff']);
  assert.match(out, /area: billing/);
});

test('pack_exige_um_modo', async () => {
  const { code, err } = await run(mk(), ['pack']);
  assert.equal(code, 1);
  assert.match(err, /ERRO/);
});

test('subcomando_desconhecido_retorna_1', async () => {
  const { code, err } = await run(mk(), ['xyz']);
  assert.equal(code, 1);
  assert.match(err, /ERRO: subcomando/);
});

// ---- Task 22: gate ------------------------------------------------------------
test('gate_roda_na_ordem_e_imprime_veredito', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing({ build: 'node -e 0', focused: 'node -e 0' }) });
  const { out, code } = await run(root, ['gate', '--area', 'billing']);
  assert.match(out, /build: PASS[\s\S]*focused: PASS[\s\S]*GATE: PASS/);
  assert.equal(code, 0);
});

test('gate_para_no_primeiro_fail', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing({ build: 'node -e process.exit(2)', focused: 'node -e 0' }) });
  const { out, code } = await run(root, ['gate', '--area', 'billing']);
  assert.match(out, /build: FAIL/);
  assert.doesNotMatch(out, /focused:/);
  assert.match(out, /GATE: FAIL/);
  assert.equal(code, 1);
});

test('area_sem_comando_reprova', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing({}) });
  const { out, code } = await run(root, ['gate', '--area', 'billing']);
  assert.match(out, /GATE: FAIL .*sem comando/);
  assert.equal(code, 1);
});

test('diff_sem_area_avisa_e_nao_finge_verde', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing() });
  gitInit(root);
  put(root, 'README.md', 'x');
  const { out, code } = await run(root, ['gate', '--diff']);
  assert.match(out, /nenhuma área mapeada/);
  assert.equal(code, 2);
});

test('gate_diff_roda_area_tocada', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing({ build: 'node -e 0' }) });
  gitInit(root);
  put(root, 'src/billing/a.ts', 'x');
  const { out, code } = await run(root, ['gate', '--diff']);
  assert.match(out, /build: PASS[\s\S]*GATE: PASS/);
  assert.equal(code, 0);
});

test('gate_saida_grande_nao_estoura_buffer', async () => {
  const big = `node -e "process.stdout.write('x'.repeat(2000000))"`;
  const root = fx({ rules: [rule('BR-X-001')], areas: billing({ build: big }) });
  const { out, code } = await run(root, ['gate', '--area', 'billing']);
  assert.match(out, /build: PASS[\s\S]*GATE: PASS/);
  assert.equal(code, 0);
});

test('gate_areas_json_invalido_mostra_erro_real', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  put(root, 'knowledge/areas.json', '{ quebrado');
  const { out, err, code } = await run(root, ['gate', '--area', 'billing']);
  assert.match(out + err, /knowledge\/areas\.json: JSON inválido/);
  assert.equal(code, 1);
});

test('gate_area_desconhecida_retorna_2', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing() });
  const { out, code } = await run(root, ['gate', '--area', 'nope']);
  assert.match(out, /nenhuma área mapeada/);
  assert.equal(code, 2);
});

// ---- Task 23: verify ----------------------------------------------------------
const marked = { 'tests/pay.test.js': '// BR-X-001\n' };

test('regra_critica_sem_teste_reprova', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR BR-X-001: sem teste marcado/);
  assert.match(out, /VERIFY: FAIL \(1 erros\)/);
  assert.equal(code, 1);
});

test('regra_critica_com_teste_marcado_passa', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /VERIFY: PASS/);
  assert.equal(code, 0);
});

test('teste_marcador_respeita_config_testglobs', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: { 'spec/pay.txt': 'BR-X-001' } });
  assert.equal((await run(root, ['verify'])).code, 1);
  const root2 = fx({ rules: [rule('BR-X-001')], tests: { 'spec/pay.txt': 'BR-X-001' }, config: { testGlobs: ['spec/**'] } });
  assert.equal((await run(root2, ['verify'])).code, 0);
});

test('regra_proposed_sem_teste_so_avisa', async () => {
  const root = fx({ rules: [rule('BR-X-002', { status: 'proposed' })] });
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /WARN BR-X-002/);
  assert.equal(code, 0);
});

test('json_invalido_reprova_com_nome_do_arquivo', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  put(root, 'knowledge/rules/BR-X-003.json', '{ quebrado');
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR knowledge\/rules\/BR-X-003\.json: JSON inválido/);
  assert.equal(code, 1);
});

test('claude_md_sem_bloco_so_avisa_fora_do_harness_claude', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  put(root, 'CLAUDE.md', '# time\n');
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /WARN CLAUDE\.md: sem bloco gerado/);
  assert.equal(code, 0);
});

test('claude_md_sem_bloco_reprova', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  put(root, '.agentic-os/manifest.json', { harness: 'claude-code' });
  put(root, 'CLAUDE.md', '# time\n');
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR CLAUDE\.md: sem bloco gerado/);
  assert.equal(code, 1);
});

test('corpus_vazio_passa_e_diz', async () => {
  const { out, code } = await run(mk(), ['verify']);
  assert.match(out, /corpus vazio/);
  assert.match(out, /VERIFY: PASS/);
  assert.equal(code, 0);
});

// Codex review on PR #2: an empty corpus still runs the integrity checks.
test('corpus_vazio_teste_cita_regra_apagada_reprova', async () => {
  const root = fx({ tests: marked });
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR tests\/pay\.test\.js: cita BR-X-001 sem regra correspondente/);
  assert.equal(code, 1);
});

test('corpus_vazio_area_aponta_regra_inexistente_reprova', async () => {
  const root = fx({ areas: billing() });
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR knowledge\/areas\.json: área billing aponta para regra inexistente BR-X-001/);
  assert.equal(code, 1);
});

test('corpus_vazio_base_inexistente_reprova', async () => {
  const root = mk();
  gitInit(root);
  const { out, code } = await run(root, ['verify', '--base', 'origin/main']);
  assert.match(out, /ref origin\/main não encontrada/);
  assert.doesNotMatch(out, /VERIFY: PASS/);
  assert.equal(code, 1);
});

test('teste_cita_regra_inexistente_reprova', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: { ...marked, 'tests/b.test.js': '// BR-Z-999\n' } });
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR tests\/b\.test\.js: cita BR-Z-999 sem regra correspondente/);
  assert.equal(code, 1);
});

test('area_aponta_regra_inexistente_reprova', async () => {
  const root = fx({
    rules: [rule('BR-X-001')],
    tests: marked,
    areas: [{ name: 'a', paths: ['a/**'], gate: { build: 'node -e 0' }, rules: ['BR-NOPE-001'] }],
  });
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR knowledge\/areas\.json: área a aponta para regra inexistente BR-NOPE-001/);
  assert.equal(code, 1);
});

test('verify_diff_regra_nova_exige_teste_no_mesmo_diff', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  gitInit(root);
  put(root, 'knowledge/rules/BR-X-009.json', rule('BR-X-009'));
  writeAdapters(root, { harness: 'claude-code' });
  const first = await run(root, ['verify', '--diff']);
  assert.match(first.out, /ERROR BR-X-009/);
  assert.equal(first.code, 1);
  put(root, 'tests/new.test.js', '// BR-X-009\n');
  const second = await run(root, ['verify', '--diff']);
  assert.match(second.out, /VERIFY: PASS/);
  assert.equal(second.code, 0);
});

test('verify_base_compara_contra_ref', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  gitInit(root);
  put(root, 'knowledge/rules/BR-X-009.json', rule('BR-X-009', { status: 'proposed' }));
  const { out, code } = await run(root, ['verify', '--base', 'HEAD']);
  assert.match(out, /WARN BR-X-009/);
  assert.equal(code, 0);
});

test('claude_md_com_marcador_quebrado_reprova_sem_manifest', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  put(root, 'CLAUDE.md', '<!-- AGENTIC-OS-CONTEXT -->\nsem fim\n');
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR CLAUDE\.md: sem bloco gerado/);
  assert.equal(code, 1);
});

test('verify_base_inexistente_vira_erro_nao_pass', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  gitInit(root);
  const { out, code } = await run(root, ['verify', '--base', 'origin/main']);
  assert.match(out, /ref origin\/main não encontrada/);
  assert.doesNotMatch(out, /VERIFY: PASS/);
  assert.equal(code, 1);
});

test('changed_files_preserva_acento_e_espaco_no_nome', () => {
  const root = mk();
  put(root, 'src/Orçamento x/a.ts', '1');
  gitInit(root);
  put(root, 'src/Orçamento x/a.ts', '2');
  put(root, 'src/Orçamento x/novo é.ts', '3');
  assert.deepEqual(changedFiles(root), ['src/Orçamento x/a.ts', 'src/Orçamento x/novo é.ts']);
});

test('changed_files_relativo_quando_projeto_e_subpasta', () => {
  const top = mk();
  const sub = join(top, 'pkg');
  put(sub, 'src/billing/a.ts', '1');
  put(top, 'outro/b.ts', '1');
  gitInit(top);
  put(sub, 'src/billing/a.ts', '2');
  put(top, 'outro/b.ts', '2');
  put(sub, 'src/billing/novo.ts', '3');
  assert.deepEqual(changedFiles(sub), ['src/billing/a.ts', 'src/billing/novo.ts']);
});

// ---- Task 24: adapters --------------------------------------------------------
test('adapters_skip_nao_toca_arquivo_listado', () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  put(root, 'CLAUDE.md', 'regra do time\n');
  const { changed } = writeAdapters(root, { harness: 'claude-code', skip: ['CLAUDE.md'] });
  assert.equal(read(root, 'CLAUDE.md'), 'regra do time\n');
  assert.deepEqual(changed, ['AGENTS.md']);
});

const BEGIN = '<!-- AGENTIC-OS-CONTEXT -->';
const END = '<!-- /AGENTIC-OS-CONTEXT -->';
const block = (t) => t.slice(t.indexOf(BEGIN), t.indexOf(END) + END.length);

test('adapters_insere_bloco_no_topo_quando_falta', () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  put(root, 'CLAUDE.md', 'minha regra do time\n');
  writeAdapters(root, {});
  assert.match(read(root, 'CLAUDE.md'), /^<!-- AGENTIC-OS-CONTEXT -->/);
  assert.match(read(root, 'AGENTS.md'), /^<!-- AGENTIC-OS-CONTEXT -->/);
});

test('adapters_preserva_texto_fora_do_bloco', () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  put(root, 'CLAUDE.md', 'antes\n');
  writeAdapters(root, {});
  put(root, 'CLAUDE.md', read(root, 'CLAUDE.md') + '\nminha regra do time\n');
  writeAdapters(root, {});
  const t = read(root, 'CLAUDE.md');
  assert.match(t, /minha regra do time/);
  assert.match(t, /antes/);
});

test('adapters_idempotente', () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  const first = writeAdapters(root, { harness: 'claude-code' });
  assert.deepEqual(first.changed.sort(), ['AGENTS.md', 'CLAUDE.md']);
  const a = read(root, 'AGENTS.md');
  const c = read(root, 'CLAUDE.md');
  const second = writeAdapters(root, { harness: 'claude-code' });
  assert.deepEqual(second.changed, []);
  assert.equal(read(root, 'AGENTS.md'), a);
  assert.equal(read(root, 'CLAUDE.md'), c);
});

test('regra_critica_aparece_no_bloco', () => {
  const root = fx({
    rules: [rule('BR-X-001'), rule('BR-X-002', { criticality: 'normal' }), rule('BR-X-003', { status: 'proposed' })],
    adapters: false,
  });
  writeAdapters(root, {});
  const b = block(read(root, 'AGENTS.md'));
  assert.match(b, /- \*\*BR-X-001\*\*: Enunciado de BR-X-001/);
  assert.doesNotMatch(b, /BR-X-002/);
  assert.doesNotMatch(b, /BR-X-003/);
  assert.match(b, /knowledge\/START-HERE\.md/);
  assert.match(b, /node \.agentic-os\/bin\/agentic-os\.mjs context pack --task "<tarefa>"/);
  assert.match(b, /context gate --diff/);
  assert.match(b, /context verify --diff/);
  assert.match(b, /Regra de negócio não mora aqui: edite knowledge\/ e rode `context adapters`\./);
});

test('adapters_claude_md_so_com_harness_ou_se_existe', () => {
  const root = fx({ rules: [], adapters: false });
  writeAdapters(root, { harness: 'codex' });
  assert.ok(existsSync(join(root, 'AGENTS.md')));
  assert.ok(!existsSync(join(root, 'CLAUDE.md')));
  writeAdapters(root, { harness: 'claude-code' });
  assert.ok(existsSync(join(root, 'CLAUDE.md')));
});

test('adapters_cli_imprime_alterados', async () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  const { out, code } = await run(root, ['adapters', '--harness', 'claude-code']);
  assert.equal(code, 0);
  assert.match(out, /AGENTS\.md/);
  assert.match(out, /CLAUDE\.md/);
});

// One home per fact: a CLAUDE.md that imports @AGENTS.md already loads the block from there.
test('adapters_nao_duplica_bloco_em_claude_que_importa_agents', () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  put(root, 'CLAUDE.md', '@AGENTS.md\n\n# time\n');
  const { changed } = writeAdapters(root, { harness: 'claude-code' });
  assert.deepEqual(changed, ['AGENTS.md']);
  assert.equal(read(root, 'CLAUDE.md'), '@AGENTS.md\n\n# time\n');
});

test('adapters_remove_bloco_duplicado_de_claude_que_importa_agents', () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  put(root, 'CLAUDE.md', `${BEGIN}\nvelho\n${END}\n\n@AGENTS.md\n\n# time\n`);
  writeAdapters(root, { harness: 'claude-code' });
  assert.equal(read(root, 'CLAUDE.md'), '@AGENTS.md\n\n# time\n');
});

test('adapters_cria_claude_md_so_com_import', () => {
  const root = fx({ rules: [rule('BR-X-001')], adapters: false });
  writeAdapters(root, { harness: 'claude-code' });
  assert.equal(read(root, 'CLAUDE.md'), '@AGENTS.md\n');
});

test('verify_claude_que_importa_agents_dispensa_bloco', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  put(root, '.agentic-os/manifest.json', { harness: 'claude-code' });
  put(root, 'CLAUDE.md', '@AGENTS.md\n\n# time\n');
  const { out, code } = await run(root, ['verify']);
  assert.doesNotMatch(out, /CLAUDE\.md/);
  assert.equal(code, 0);
});

test('verify_bloco_duplicado_em_claude_que_importa_agents_avisa', async () => {
  const root = fx({ rules: [rule('BR-X-001')], tests: marked });
  put(root, 'CLAUDE.md', `${read(root, 'AGENTS.md')}\n@AGENTS.md\n`);
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /WARN CLAUDE\.md: bloco duplicado/);
  assert.equal(code, 0);
});

test('import_de_agents_em_bloco_de_codigo_nao_conta', async () => {
  // A documented example is not an import: the block must stay, and verify must still require it.
  const example = '# time\n\n```\n@AGENTS.md\n```\n';
  const root = fx({ rules: [rule('BR-X-001')], tests: marked, adapters: false });
  put(root, 'CLAUDE.md', example);
  writeAdapters(root, { harness: 'claude-code' });
  assert.match(read(root, 'CLAUDE.md'), /^<!-- AGENTIC-OS-CONTEXT -->/);
  put(root, '.agentic-os/manifest.json', { harness: 'claude-code' });
  put(root, 'CLAUDE.md', example);
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR CLAUDE\.md: sem bloco gerado/);
  assert.equal(code, 1);
});

/** Makes `dir` case-sensitive where the OS allows (Linux already is). False when it cannot. */
const caseSensitive = (dir) => process.platform === 'linux'
  || (process.platform === 'win32' && spawnSync('fsutil.exe', ['file', 'setCaseSensitiveInfo', dir, 'enable']).status === 0);

test('adapters_nao_cria_agents_ao_lado_de_agents_minusculo', (t) => {
  const root = mk();
  if (!caseSensitive(root)) { t.skip('sem pasta sensível a caixa neste sistema'); return; }
  put(root, 'agents.md', '# time\n');
  const { changed } = writeAdapters(root, { harness: 'any' });
  assert.deepEqual(changed, []);
  assert.deepEqual(readdirSync(root), ['agents.md']);
});

// ---- structure: the walk test made mechanical (links resolve, entry stays short) ----
test('verify_link_quebrado_em_knowledge_reprova', async () => {
  const root = fx();
  put(root, 'knowledge/modules/a.md', '# A\n\nVeja [b](b.md).\n');
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR knowledge\/modules\/a\.md: link quebrado -> b\.md/);
  assert.equal(code, 1);
});

test('verify_links_ignora_web_ancora_placeholder_e_codigo', async () => {
  const root = fx();
  put(root, 'knowledge/modules/b.md', '# B\n');
  put(root, 'knowledge/modules/a.md', [
    '# A',
    '[b](b.md) [b2](./b.md#sec) [web](https://example.test/x) [ancora](#a) [ph](<caminho>)',
    '`[cod](nao-existe.md)`',
    '```',
    '[bloco](nao-existe.md)',
    '```',
    '',
  ].join('\n'));
  const { out, code } = await run(root, ['verify']);
  assert.doesNotMatch(out, /link quebrado/);
  assert.equal(code, 0);
});

test('verify_link_com_parenteses_balanceados_no_destino', async () => {
  // CommonMark keeps balanced parentheses in a link destination.
  const root = fx();
  put(root, 'knowledge/modules/guide(v2).md', '# Guia\n');
  put(root, 'knowledge/modules/a.md', '# A\n\n[guia](guide(v2).md) e [falta](nao(v2).md).\n');
  const { out, code } = await run(root, ['verify']);
  assert.doesNotMatch(out, /link quebrado -> guide/);
  assert.match(out, /ERROR knowledge\/modules\/a\.md: link quebrado -> nao\(v2\)\.md/);
  assert.equal(code, 1);
});

test('verify_import_quebrado_em_claude_reprova', async () => {
  const root = fx();
  put(root, 'CLAUDE.md', '@docs/time.md\n');
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /ERROR CLAUDE\.md: link quebrado -> docs\/time\.md/);
  assert.equal(code, 1);
});

test('verify_entrada_longa_avisa_fora_do_bloco_e_respeita_config', async () => {
  const lines = (n) => Array.from({ length: n }, (_, i) => `linha ${i}`).join('\n');
  const root = fx();
  put(root, 'AGENTS.md', `${lines(61)}\n`);
  const { out, code } = await run(root, ['verify']);
  assert.match(out, /WARN AGENTS\.md: 61 linhas fora do bloco gerado \(limite 60\)/);
  assert.equal(code, 0);
  put(root, 'knowledge/config.json', { entryMaxLines: 80 });
  assert.doesNotMatch((await run(root, ['verify'])).out, /linhas fora do bloco/);
  // The generated block does not count: it grows with the corpus, not with hand-written text.
  const root2 = fx({ rules: [rule('BR-X-001')], tests: marked });
  put(root2, 'AGENTS.md', `${read(root2, 'AGENTS.md')}\n${lines(50)}\n`);
  assert.doesNotMatch((await run(root2, ['verify'])).out, /linhas fora do bloco/);
});

// ---- Task 25: hook ------------------------------------------------------------
test('hook_injeta_regra_que_casou', async () => {
  const root = fx({ rules: [rule('BR-X-001')], areas: billing() });
  const { out, code } = await run(root, ['hook', '--event', 'user-prompt'], JSON.stringify({ prompt: 'vou mexer no pagamento' }));
  assert.equal(code, 0);
  assert.match(out, /<contexto-canonico>[\s\S]*BR-X-001[\s\S]*<\/contexto-canonico>/);
  assert.match(out, /PROIBIDO/);
  assert.match(out, /FORA DE ESCOPO/);
  assert.match(out, /npm test -- billing/);
});

test('hook_usa_claude_project_dir_quando_cwd_e_subpasta', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  const sub = join(root, 'src', 'deep');
  mkdirSync(sub, { recursive: true });
  const stdin = JSON.stringify({ prompt: 'vou mexer no pagamento' });
  const viaEnv = await run(sub, ['hook', '--event', 'user-prompt'], stdin, { env: { CLAUDE_PROJECT_DIR: root } });
  assert.match(viaEnv.out, /BR-X-001/);
  const viaStdin = await run(sub, ['hook', '--event', 'user-prompt'],
    JSON.stringify({ prompt: 'vou mexer no pagamento', cwd: root }), { env: {} });
  assert.match(viaStdin.out, /BR-X-001/);
});

test('hook_nao_prende_o_processo_com_stdin_aberto', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  const script = join(root, 'run-hook.mjs');
  const idx = pathToFileURL(join(import.meta.dirname, '..', 'context', 'index.mjs')).href;
  put(root, 'run-hook.mjs',
    `import { runContext } from ${JSON.stringify(idx)};\n` +
    `await runContext(['hook', '--event', 'user-prompt'], { cwd: process.argv[2], stdin: process.stdin, stdout: process.stdout, stderr: process.stderr });\n`);
  const t0 = Date.now();
  const child = spawn(process.execPath, [script, root], { stdio: ['pipe', 'ignore', 'ignore'] });
  const exited = await new Promise((res) => {
    const timer = setTimeout(() => { child.kill(); res(false); }, 3000);
    child.on('exit', () => { clearTimeout(timer); res(true); });
  });
  assert.ok(exited, 'processo do hook não encerrou com stdin aberto');
  assert.ok(Date.now() - t0 < 3000);
});

test('hook_sem_match_nao_imprime_nada', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  const { out, code } = await run(root, ['hook', '--event', 'user-prompt'], JSON.stringify({ prompt: 'trocar cor do botão' }));
  assert.equal(out, '');
  assert.equal(code, 0);
});

test('hook_corpus_quebrado_sai_0_sem_saida', async () => {
  const root = mk();
  put(root, 'knowledge/rules/BR-X-001.json', '{ quebrado');
  const { out, code } = await run(root, ['hook', '--event', 'user-prompt'], JSON.stringify({ prompt: 'pagamento' }));
  assert.equal(code, 0);
  assert.equal(out, '');
});

test('hook_stdin_invalido_sai_0_sem_saida', async () => {
  const root = fx({ rules: [rule('BR-X-001')] });
  for (const bad of ['nao eh json', '[1,2]', '{"prompt":42}']) {
    const { out, code } = await run(root, ['hook', '--event', 'user-prompt'], bad);
    assert.equal(code, 0);
    assert.equal(out, '');
  }
  const none = await run(root, ['hook', '--event', 'user-prompt']);
  assert.equal(none.code, 0);
  assert.equal(none.out, '');
});

test('hook_session_start_resume_invariantes', async () => {
  const root = fx({ rules: [rule('BR-X-001'), rule('BR-X-002', { criticality: 'normal' })] });
  const { out, code } = await run(root, ['hook', '--event', 'session-start'], 'lixo');
  assert.equal(code, 0);
  assert.match(out, /2 regras/);
  assert.match(out, /BR-X-001/);
  assert.doesNotMatch(out, /BR-X-002/);
});

test('hook_session_start_corpus_vazio_nao_imprime', async () => {
  const { out, code } = await run(mk(), ['hook', '--event', 'session-start']);
  assert.equal(out, '');
  assert.equal(code, 0);
});

test('hook_200_regras_abaixo_de_300ms', async () => {
  const rules = Array.from({ length: 200 }, (_, i) =>
    rule(`BR-X-${String(i + 1).padStart(3, '0')}`, { triggers: { keywords: [`topico${i}`, 'pagamento'] } }));
  const root = fx({ rules: rules.slice(0, 200), adapters: false });
  const t0 = performance.now();
  const { out, code } = await run(root, ['hook', '--event', 'user-prompt'], JSON.stringify({ prompt: 'topico57 sem acento' }));
  const ms = performance.now() - t0;
  assert.equal(code, 0);
  assert.match(out, /BR-X-058/);
  assert.ok(ms < 300, `hook levou ${ms.toFixed(1)} ms`);
});
