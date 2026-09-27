# 应用数据库迁移

发布新客户端前，先将目标 Supabase 数据库迁移到对应版本。

## 2026-09-26 事务写入与结算结果

在已应用此前迁移的数据库中，按顺序执行：

1. `supabase/migrations/20260926000000_apply_chain_changes.sql`
2. `supabase/migrations/20260926001000_session_completion_result.sql`

第一项新增按字段比较并写入的批量命令；第二项返回服务端实际结算结果。
两项都是新增函数，旧客户端仍可运行。新客户端依赖这些函数，必须在迁移成功后发布；
缺少函数时会明确报错，不会回退为全表保存。RSIP 原子操作同时要求此前的
`20260716000000_add_atomic_rsip_intents.sql` 已应用。

可先运行 `npm run test:cloud-transactions` 在临时 PostgreSQL 容器中验证事务、
账号隔离和结算重试。该命令需要 Docker，不会连接线上数据库，也不会自动部署迁移。

## 2026-02-11 QA 热修复（Netlify 线上库 schema 漂移）

当你在线上看到以下报错时，先执行这组热修复：

- `active_sessions.is_forward_timer does not exist`
- `group_repeat_count` 缺失
- `relation "public.rsip_groups" does not exist`
- `completion_history` `ON CONFLICT` 缺少唯一索引

推荐执行顺序：

1. 通过 CLI 推送迁移（推荐）
   - `npx --yes supabase link --project-ref <your-project-ref>`
   - `npx --yes supabase db push --linked --include-all`
2. 验证修复结果
   - 执行 `reports/qa/sql/momentumctdp_2026-02-11_verify.sql`
3. 清理本次 QA 测试数据（可选）
   - 执行 `reports/qa/sql/momentumctdp_2026-02-11_cleanup.sql`

如果 CLI 无法直连，可在 Dashboard SQL Editor 执行：

- `reports/qa/sql/momentumctdp_2026-02-11_apply.sql`
- `reports/qa/sql/momentumctdp_2026-02-11_verify.sql`

## 方法1: 使用 Supabase CLI（推荐）

如果你已经安装了 Supabase CLI：

```bash
# 应用所有待处理的迁移
supabase db push

# 或者只应用特定的迁移
supabase migration up
```

## 方法2: 手动在 Supabase Dashboard 中执行

1. 打开你的 Supabase 项目 Dashboard
2. 进入 "SQL Editor"
3. 复制并执行以下 SQL 代码：

```sql
-- 添加软删除字段
DO $
BEGIN
  -- 添加 deleted_at 字段（软删除时间戳）
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'chains' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE chains ADD COLUMN deleted_at timestamp with time zone DEFAULT NULL;
  END IF;
END $;

-- 创建索引提升查询性能
CREATE INDEX IF NOT EXISTS idx_chains_deleted_at ON chains(deleted_at);
CREATE INDEX IF NOT EXISTS idx_chains_user_deleted ON chains(user_id, deleted_at);

-- 添加注释说明字段用途
COMMENT ON COLUMN chains.deleted_at IS '软删除时间戳，NULL表示未删除，有值表示已删除';

-- 更新 RLS 策略以处理软删除
DO $
BEGIN
  -- 允许用户查看自己已删除的链条（用于回收箱功能）
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'chains' AND policyname = 'Users can view their deleted chains'
  ) THEN
    CREATE POLICY "Users can view their deleted chains" ON chains
      FOR SELECT USING (auth.uid() = user_id);
  END IF;

  -- 允许用户更新自己链条的 deleted_at 字段
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'chains' AND policyname = 'Users can soft delete their chains'
  ) THEN
    CREATE POLICY "Users can soft delete their chains" ON chains
      FOR UPDATE USING (auth.uid() = user_id);
  END IF;
END $;
```

## 验证迁移是否成功

执行以下查询来验证 `deleted_at` 字段是否已添加：

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'chains' AND column_name = 'deleted_at';
```

如果返回结果显示 `deleted_at` 字段存在，说明迁移成功。

## 注意事项

- 应用迁移后，现有的链条会继续正常显示（因为它们的 `deleted_at` 字段为 NULL）
- 新的删除操作会使用软删除功能
- 回收箱功能将完全可用
- 自动清理功能会在30天后永久删除回收箱中的链条

## 如果遇到问题

如果在应用迁移时遇到权限问题，请确保：

1. 你有数据库的管理员权限
2. 在 Supabase Dashboard 的 SQL Editor 中执行，而不是通过应用程序

应用迁移后，重新加载应用程序，所有功能应该都能正常工作。
