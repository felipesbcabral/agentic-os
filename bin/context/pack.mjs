// Renders the task pack: matched rules (with prohibitions and out-of-scope) and the gate of linked areas.
import { sortRules } from './route.mjs';

const list = (title, items) => (items.length ? [`${title}:`, ...items.map((i) => `- ${i}`)] : []);

/** renderPack(rules, areas) -> string. Compact on purpose: it is injected in the model context. */
export function renderPack(rules, areas) {
  const lines = [];
  for (const r of sortRules(rules)) {
    lines.push(`## ${r.id} [${r.criticality}] ${r.title}`, r.statement.replace(/\s+/g, ' ').trim());
    lines.push(...list('DEVE', r.must ?? []));
    lines.push(...list('PROIBIDO', r.mustNot));
    lines.push(...list('FORA DE ESCOPO', r.doesNotApplyWhen));
    if (r.allowedException) lines.push(`EXCEÇÃO PERMITIDA: ${String(r.allowedException).replace(/\s+/g, ' ').trim()}`);
    lines.push('');
  }
  for (const a of areas) {
    lines.push(`## area: ${a.name}`);
    for (const step of ['build', 'focused', 'regression']) if (a.gate[step]) lines.push(`gate ${step}: ${a.gate[step]}`);
    if (!Object.keys(a.gate).length) lines.push('gate: sem comando');
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}
