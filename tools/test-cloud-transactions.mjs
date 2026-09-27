import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const migration = (name) => read(`supabase/migrations/${name}.sql`);
const container = `momentum-transactions-${process.pid}`;
const docker = (args, input) =>
  execFileSync('docker', args, {
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'inherit'],
  });
try {
  docker([
    'run',
    '--detach',
    '--rm',
    '--name',
    container,
    '--env',
    'POSTGRES_PASSWORD=test-only',
    'postgres:16-alpine',
  ]);
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      // The image's temporary initialization server only listens on a Unix socket.
      docker([
        'exec',
        container,
        'pg_isready',
        '-h',
        '127.0.0.1',
        '-U',
        'postgres',
      ]);
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  const base = [
    '20250730021823_winter_flame',
    '20250801160754_peaceful_palace',
    '20250808000000_add_group_time_limit',
    '20250808001000_add_durationless_flag',
    '20250814000000_add_soft_delete',
    '20260114000000_add_chain_repeat_and_minimum_duration',
    '20260824000000_add_daily_plans',
    '20260825000000_add_completion_history_started_at',
    '20260825010000_add_active_session_daily_plan_item_id',
  ]
    .map(migration)
    .join('\n');
  // Run the real settlement functions and guard; cron scheduling is outside this isolated fixture.
  const authority = migration('20260909000000_cloud_session_authority');
  const sessionFunctions = authority.slice(
    0,
    authority.indexOf(
      'CREATE OR REPLACE FUNCTION public.schedule_focus_resume',
    ),
  );
  const sql = [
    read('supabase/tests/transaction-bootstrap.sql'),
    base,
    read('supabase/tests/transaction-session-fixture.sql'),
    sessionFunctions,
    migration('20260926000000_apply_chain_changes'),
    migration('20260926001000_session_completion_result'),
    read('supabase/tests/cloud-transactions.sql'),
  ].join('\n');
  process.stdout.write(
    docker(
      [
        'exec',
        '-i',
        container,
        'psql',
        '-h',
        '127.0.0.1',
        '-U',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
      ],
      sql,
    ),
  );
} finally {
  docker(['rm', '--force', container]);
}
