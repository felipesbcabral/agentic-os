import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'learning-law-pr.js');

function run(stdin) {
  return spawnSync(process.execPath, [HOOK], { input: stdin, encoding: 'utf8' });
}

function bash(command) {
  return JSON.stringify({ tool_name: 'Bash', tool_input: { command } });
}

function assertFires(command) {
  const r = run(bash(command));
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'PostToolUse');
  assert.match(out.hookSpecificOutput.additionalContext, /self-review/);
  assert.match(out.hookSpecificOutput.additionalContext, /extract-approach/);
}

test('pr_create_dispara (gh)', () => assertFires('gh pr create --title "x" --body "y"'));

test('glab_mr_create_dispara', () => assertFires('glab mr create --fill'));

test('az_repos_pr_create_dispara', () => assertFires('az repos pr create --source-branch a --target-branch b'));

test('pr_view_nao_dispara', () => {
  for (const cmd of ['gh pr view 12', 'gh pr list', 'glab mr view 3', 'az repos pr show --id 1', 'az repos pr update --id 1']) {
    const r = run(bash(cmd));
    assert.equal(r.status, 0, cmd);
    assert.equal(r.stdout, '', cmd);
  }
});

test('stdin_invalido_sai_0', () => {
  const r = run('not json{');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});
