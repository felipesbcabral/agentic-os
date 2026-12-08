// Entry point of the context engine: `agentic-os context <sub> ...` dispatches here.
import { loadCorpus } from './corpus.mjs';
import { routeByText, areasForFiles, areasForRules, rulesForFiles, changedFiles } from './route.mjs';
import { renderPack } from './pack.mjs';
import { runGate } from './gate.mjs';
import { runVerify } from './verify.mjs';
import { writeAdapters } from './adapters.mjs';
import { runHook } from './hook.mjs';

/** Minimal flag parser: `--k v` becomes { k: 'v' }, a flag followed by another flag or nothing becomes true. */
function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) continue;
    const k = args[i].slice(2);
    const next = args[i + 1];
    if (next !== undefined && !next.startsWith('--')) { flags[k] = next; i++; } else flags[k] = true;
  }
  return flags;
}

function pack(corpus, f, io) {
  let rules;
  let files = [];
  if (typeof f.task === 'string') {
    rules = routeByText(corpus, f.task);
  } else if (typeof f.files === 'string') {
    files = f.files.split(',').map((s) => s.trim().replace(/\\/g, '/')).filter(Boolean);
    rules = rulesForFiles(corpus, files);
  } else if (f.diff) {
    files = changedFiles(corpus.root);
    if (files === null) { io.stderr.write('ERRO: --diff exige um repositório git\n'); return 1; }
    rules = rulesForFiles(corpus, files);
  } else {
    io.stderr.write('ERRO: uso: context pack --task "<texto>" | --files <a,b> | --diff\n');
    return 1;
  }
  const areas = [...new Set([...areasForFiles(corpus, files), ...areasForRules(corpus, rules)])];
  const text = renderPack(rules, areas);
  io.stdout.write(text ? `${text}\n` : 'Nenhuma regra casou com a tarefa.\n');
  return 0;
}

/** runContext(args, io) -> exit code. `args` is argv after the word `context`. */
export async function runContext(args, io = { cwd: process.cwd(), stdin: process.stdin, stdout: process.stdout, stderr: process.stderr }) {
  const [sub, ...rest] = args;
  const f = parseFlags(rest);
  try {
    switch (sub) {
      case 'pack': return pack(loadCorpus(io.cwd), f, io);
      case 'gate':
        return runGate(loadCorpus(io.cwd), { diff: !!f.diff, area: typeof f.area === 'string' ? f.area : null }, io);
      case 'verify':
        return runVerify(loadCorpus(io.cwd), { diff: !!f.diff, base: typeof f.base === 'string' ? f.base : undefined }, io);
      case 'adapters': {
        const { changed, skipped } = writeAdapters(io.cwd, { harness: typeof f.harness === 'string' ? f.harness : 'any' });
        for (const s of skipped) io.stdout.write(`pulado: ${s}\n`);
        io.stdout.write(changed.length ? `atualizado: ${changed.join(', ')}\n` : 'adapters: sem mudanças\n');
        return 0;
      }
      case 'hook': return await runHook(f.event, io);
      default:
        io.stderr.write(`ERRO: subcomando desconhecido: ${sub ?? '(nenhum)'}. Use pack, gate, verify, adapters ou hook.\n`);
        return 1;
    }
  } catch (e) {
    if (sub === 'hook') return 0;
    io.stderr.write(`ERRO: ${e.message}\n`);
    return 1;
  }
}
