#!/usr/bin/env node

import { execFileSync, spawnSync } from 'node:child_process';

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}

function emit(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function getDirtyFiles(cwd) {
  try {
    const output = execFileSync('git', ['status', '--porcelain'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    });
    return output
      .split('\n')
      .map((line) => line.slice(3).trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function main() {
  const raw = await readStdin();
  if (!raw) {
    emit({ decision: 'stop' });
    return;
  }

  const input = JSON.parse(raw);

  if (
    input?.continuationActive ||
    input?.terminationReason !== 'NO_TOOL_CALL' ||
    input?.fullyIdle === false
  ) {
    emit({ decision: 'stop' });
    return;
  }

  const cwd = input?.cwd || process.cwd();
  const dirtyFiles = getDirtyFiles(cwd);
  const touchedAppCode = dirtyFiles.some(
    (file) => file.startsWith('src/') && /\.(?:ts|tsx)$/.test(file),
  );

  if (!touchedAppCode) {
    emit({ decision: 'stop' });
    return;
  }

  const result = spawnSync('npm', ['run', 'typecheck'], {
    cwd,
    encoding: 'utf8',
    timeout: 35000,
  });

  if (result.status !== 0) {
    const combined = `${result.stdout || ''}\n${result.stderr || ''}`.trim();
    const snippet = combined.split('\n').slice(-25).join('\n');
    emit({
      decision: 'continue',
      reason: `Auto-verify Stop Hook found TypeScript errors in modified src/ files. Fix them before finishing:\n${snippet}`,
    });
    return;
  }

  emit({ decision: 'stop' });
}

main().catch(() => {
  emit({ decision: 'stop' });
});
