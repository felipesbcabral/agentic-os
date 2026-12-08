// Gate: runs the shell commands of the matched areas in order (build, focused, regression).
// Exit codes: 0 PASS, 1 FAIL, 2 nothing to verify.
import { spawnSync } from 'node:child_process';
import { areasForFiles, changedFiles } from './route.mjs';

const STEPS = ['build', 'focused', 'regression'];
const NO_AREA = 'GATE: nenhuma área mapeada (nada a verificar)\n';

/** runGate(corpus, { diff, area }, io) -> exit code */
export function runGate(corpus, { diff = false, area = null, base = 'HEAD' } = {}, io) {
  // A broken areas.json must not look like "no area mapped".
  const areasError = corpus.errors.find((e) => e.file === 'knowledge/areas.json');
  if (areasError) { io.stderr.write(`ERRO ${areasError.file}: ${areasError.why}\n`); return 1; }
  let areas;
  if (area) {
    areas = corpus.areas.filter((a) => a.name === area);
    if (!areas.length) { io.stdout.write(`nenhuma área mapeada: ${area}\n`); return 2; }
  } else if (diff) {
    let files;
    try { files = changedFiles(corpus.root, base); } catch (e) { io.stderr.write(`ERRO: ${e.message}\n`); return 1; }
    if (files === null) { io.stderr.write('ERRO: --diff exige um repositório git\n'); return 1; }
    areas = areasForFiles(corpus, files);
    if (!areas.length) { io.stdout.write('nenhuma área mapeada para o diff\n' + NO_AREA); return 2; }
  } else {
    io.stderr.write('ERRO: uso: context gate --diff | --area <nome>\n');
    return 1;
  }

  for (const a of areas) {
    io.stdout.write(`area: ${a.name}\n`);
    const steps = STEPS.filter((s) => a.gate[s]);
    if (!steps.length) {
      io.stdout.write(`GATE: FAIL (área ${a.name} sem comando de gate)\n`);
      return 1;
    }
    for (const s of steps) {
      // Large maxBuffer: verbose builds must not die with ENOBUFS and read as a false FAIL.
      const r = spawnSync(a.gate[s], { shell: true, cwd: corpus.root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
      const ok = r.status === 0;
      io.stdout.write(`${s}: ${ok ? 'PASS' : 'FAIL'}\n`);
      if (!ok) {
        if (r.status === null) io.stdout.write(`encerrado sem código de saída: ${r.error?.code ?? r.signal ?? 'desconhecido'}\n`);
        const tail = `${r.stdout ?? ''}${r.stderr ?? ''}`.trimEnd();
        if (tail) io.stdout.write(`${tail}\n`);
        io.stdout.write('GATE: FAIL\n');
        return 1;
      }
    }
  }
  io.stdout.write('GATE: PASS\n');
  return 0;
}
