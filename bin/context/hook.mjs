// Harness hook: injects matched rules into the model context. Reads only knowledge/*.json
// (no git, no code scan) and ALWAYS returns exit code 0, printing nothing on any problem.
import { loadCorpus } from './corpus.mjs';
import { routeByText, areasForRules, sortRules } from './route.mjs';
import { renderPack } from './pack.mjs';

const STDIN_TIMEOUT_MS = 1500;

async function readStdin(stdin) {
  if (!stdin || stdin.isTTY) return '';
  const chunks = [];
  const reader = (async () => { for await (const c of stdin) chunks.push(Buffer.from(c)); })().catch(() => {});
  let timer;
  const timeout = new Promise((res) => { timer = setTimeout(res, STDIN_TIMEOUT_MS); });
  try { await Promise.race([reader, timeout]); } finally { clearTimeout(timer); }
  // Release the pipe handle so a never-closed stdin cannot keep the process alive.
  try { stdin.destroy?.(); } catch { /* ignore */ }
  return Buffer.concat(chunks).toString('utf8');
}

const parseObject = (raw) => {
  try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
};

const wrap = (body) => `<contexto-canonico>\n${body}\n</contexto-canonico>\n`;

function sessionStart(corpus) {
  const active = corpus.rules.filter((r) => r.status === 'active');
  if (!active.length) return '';
  const lines = [`Contexto do projeto: ${active.length} regras ativas em knowledge/rules.`];
  const critical = sortRules(active.filter((r) => r.criticality === 'critical'));
  if (critical.length) {
    lines.push('Invariantes críticas:');
    for (const r of critical) lines.push(`- ${r.id}: ${r.title}`);
  }
  lines.push('Antes de alterar código: context pack --task "<tarefa>". Antes do PR: context gate --diff e context verify --diff.');
  return wrap(lines.join('\n'));
}

function userPrompt(corpus, payload) {
  const prompt = payload.prompt;
  if (typeof prompt !== 'string' || !prompt.trim()) return '';
  const rules = routeByText(corpus, prompt);
  if (!rules.length) return '';
  return wrap(renderPack(rules, areasForRules(corpus, rules)));
}

/** runHook(event, io) -> 0 always. */
export async function runHook(event, io) {
  try {
    const payload = parseObject(await readStdin(io.stdin));
    // The harness cwd follows the agent's `cd`; the project dir is the stable anchor.
    const root = io.env?.CLAUDE_PROJECT_DIR || (typeof payload.cwd === 'string' && payload.cwd) || io.cwd;
    const corpus = loadCorpus(root);
    let text = '';
    if (event === 'session-start') text = sessionStart(corpus);
    else if (event === 'user-prompt') text = userPrompt(corpus, payload);
    if (text) io.stdout.write(text);
  } catch { /* a hook must never break the harness */ }
  return 0;
}
