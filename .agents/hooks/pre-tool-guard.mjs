#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import path from 'node:path';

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

function getCurrentBranch(cwd) {
  try {
    return execFileSync('git', ['branch', '--show-current'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    }).trim();
  } catch {
    return '';
  }
}

function isProtectedEnvFile(filePath) {
  const base = path.basename(filePath);
  return (
    base === '.env' ||
    (base.startsWith('.env.') &&
      base !== '.env.example' &&
      base !== '.env.sample')
  );
}

function evaluateFileTool(toolName, args) {
  const targetPath = String(args?.Path ?? args?.path ?? '');
  if (!targetPath) {
    return { decision: 'allow' };
  }

  if (isProtectedEnvFile(targetPath)) {
    return {
      decision: 'force_ask',
      reason: `Modifying ${path.basename(targetPath)} requires explicit user confirmation.`,
    };
  }

  const normalized = targetPath.replaceAll('\\', '/');
  if (
    toolName === 'edit_file' &&
    normalized.includes('/supabase/migrations/') &&
    normalized.endsWith('.sql')
  ) {
    return {
      decision: 'force_ask',
      reason:
        'AGENTS.md forbids editing existing Supabase migrations in-place. Create a new migration file instead, or confirm explicitly.',
    };
  }

  return { decision: 'allow' };
}

function evaluateCommand(command, cwd) {
  if (!command) {
    return { decision: 'allow' };
  }

  const hardDenyRules = [
    {
      pattern:
        /(?:^|[;&|]\s*)rm\s+-[a-zA-Z]*r[a-zA-Z]*f[a-zA-Z]*\s+(?:\/|~|\$HOME)(?:\s|$|\/\*)/,
      reason:
        'Blocked destructive recursive delete targeting root or home directory.',
    },
    {
      pattern: /\bsupabase\s+db\s+reset\b/,
      reason: 'Blocked destructive `supabase db reset` command.',
    },
    {
      pattern: /\bgit\s+push\b[^\n]*(?:--force|-f)\b[^\n]*\b(?:main|master)\b/,
      reason: 'Blocked force-push to main/master branch.',
    },
    {
      pattern:
        /\b(?:cat|less|more|head|tail|sed|awk|bat)\b[^\n]*?[\s/'"]\.env(?:\.local|\.production)?(?:[\s'"]|$)/,
      reason: 'Blocked reading secret .env file contents via shell command.',
    },
  ];

  for (const rule of hardDenyRules) {
    if (rule.pattern.test(command)) {
      return { decision: 'deny', reason: rule.reason };
    }
  }

  const forceAskRules = [
    {
      pattern: /\bgit\s+push\b[^\n]*(?:--force|--force-with-lease|-f)\b/,
      reason: 'Force-pushing a branch requires explicit confirmation.',
    },
    {
      pattern: /\bsupabase\s+(?:db\s+push|migration\s+up|functions\s+deploy)\b/,
      reason:
        'Mutating remote Supabase database or edge functions requires explicit confirmation.',
    },
    {
      pattern: /\bgit\s+reset\s+--hard\b/,
      reason:
        '`git reset --hard` discards uncommitted work and requires explicit confirmation.',
    },
  ];

  for (const rule of forceAskRules) {
    if (rule.pattern.test(command)) {
      return { decision: 'force_ask', reason: rule.reason };
    }
  }

  if (/\bgit\s+(?:commit|push)\b/.test(command)) {
    const branch = getCurrentBranch(cwd);
    if (branch === 'main' || branch === 'master') {
      return {
        decision: 'force_ask',
        reason: `Currently on protected branch '${branch}'. Switch to a feature branch or confirm explicitly.`,
      };
    }
  }

  return { decision: 'allow' };
}

async function main() {
  const raw = await readStdin();
  if (!raw) {
    emit({ decision: 'allow' });
    return;
  }

  const input = JSON.parse(raw);
  const toolName = input?.toolCall?.name ?? '';
  const args = input?.toolCall?.args ?? {};
  const cwd = input?.cwd || process.cwd();

  if (toolName === 'write_file' || toolName === 'edit_file') {
    emit(evaluateFileTool(toolName, args));
    return;
  }

  if (toolName === 'run_command') {
    const command = String(args?.CommandLine ?? args?.commandLine ?? '');
    emit(evaluateCommand(command, cwd));
    return;
  }

  emit({ decision: 'allow' });
}

main().catch(() => {
  emit({ decision: 'allow' });
});
