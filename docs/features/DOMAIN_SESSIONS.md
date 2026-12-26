# Sessions 领域文档

本文档描述 Momentum 的任务会话生命周期管理，包括预约、执行、完成和中断流程。

---

## 概述

会话系统管理任务的完整生命周期，从预约到完成，支持暂停、恢复、中断等操作，并与赌注和宠物系统集成。

### 核心特性

- **全局预约会话**：统一通过主页全局「预约任务」入口必选目标任务与缓冲时长（`5/10/15/30 min`）；预约倒计时结束后提供 30 秒高醒目缓冲提醒，超时未点击「立即开始任务」自动判定失败并清零全局预约连击（不弹出下必为例判定框）。不再要求在每条任务链或卡片上单独配置辅助链指令。
- **活动会话**：管理正在执行的任务
- **暂停/恢复**：支持任务中途暂停
- **超时自动完成**：固定时长任务在计划时长结束 30 分钟后自动完成
- **后台工作台**：可在计时继续运行时返回工作台编辑当天计划和其他任务
- **完成记录修订**：可从任务链历史编辑完成记录的描述和备注
- **任务组集成**：支持循环执行任务组
- **系统集成**：与赌注、宠物系统联动

---

## 关键文件

| 文件                                     | 职责                                     |
| ---------------------------------------- | ---------------------------------------- |
| `src/types/index.ts`                     | ScheduledSession, ActiveSession 类型定义 |
| `src/hooks/domains/useSessionsDomain.ts` | 会话业务逻辑 Hook                        |
| `src/services/SessionService.ts`         | 会话服务                                 |
| `src/utils/timeLimit.ts`                 | 时间限制工具                             |
| `src/utils/forwardTimer.ts`              | 正向计时器                               |
| `src/utils/chainTree.ts`                 | 任务组导航                               |
| `src/components/focus-mode/`             | 专注模式组件                             |

---

## 数据模型

### 预约会话

```typescript
interface ScheduledSession {
  chainId: string; // 关联链条 ID
  scheduledAt: Date; // 预约时间
  expiresAt: Date; // 过期时间
  auxiliarySignal: string; // 预约信号
}
```

### 活动会话

```typescript
interface ActiveSession {
  id: string;
  chainId: string; // 关联链条 ID
  dailyPlanItemId?: string; // 若从今日计划启动，关联的计划单元 ID
  startedAt: Date; // 开始时间
  duration: number; // 任务时长（分钟）
  isPaused: boolean; // 是否暂停
  pausedAt?: Date; // 暂停时间
  totalPausedTime: number; // 总暂停时长（毫秒）
  autoResumeAt?: Date; // 服务端自动恢复时刻
  autoCompleteAt?: Date; // 服务端自动完成时刻
  isForwardTimer?: boolean; // 是否正向计时
  forwardElapsedTime?: number; // 正向计时已用时间（秒）
}
```

### 数据库表

#### scheduled_sessions

```sql
id: uuid PRIMARY KEY
user_id: uuid NOT NULL
chain_id: uuid NOT NULL
scheduled_at: timestamptz DEFAULT now()
expires_at: timestamptz NOT NULL
auxiliary_signal: text NOT NULL
```

#### active_sessions

```sql
id: uuid PRIMARY KEY
user_id: uuid NOT NULL
chain_id: uuid NOT NULL
daily_plan_item_id: text
started_at: timestamptz DEFAULT now()
duration: integer NOT NULL
is_paused: boolean DEFAULT false
paused_at: timestamptz
total_paused_time: integer DEFAULT 0
is_forward_timer: boolean
forward_elapsed_time: integer
auto_resume_at: timestamptz
auto_complete_at: timestamptz
```

---

## 业务流程

### 预约流程

```mermaid
sequenceDiagram
    participant User
    participant Dashboard
    participant useSessionsDomain
    participant Storage

    User->>Dashboard: 点击预约
    Dashboard->>useSessionsDomain: handleScheduleChain(chainId)
    useSessionsDomain->>useSessionsDomain: 创建 ScheduledSession
    useSessionsDomain->>Storage: saveScheduledSessions()
    useSessionsDomain->>Storage: saveChains() (增加 auxiliaryStreak)
    Storage-->>Dashboard: 显示预约状态
    Note over Dashboard: 倒计时开始
```

### 开始任务流程

```mermaid
sequenceDiagram
    participant User
    participant Dashboard
    participant useSessionsDomain
    participant Storage
    participant FocusMode

    User->>Dashboard: 点击开始任务
    useSessionsDomain->>useSessionsDomain: 检查赌注模式

    alt 赌注模式开启
        useSessionsDomain->>Storage: createBettingSession()
        useSessionsDomain-->>User: 显示下注对话框
    end

    alt 任务组
        useSessionsDomain->>useSessionsDomain: 检查时间限制
        useSessionsDomain->>useSessionsDomain: getNextUnitInGroup()
    end

    opt 从今日计划单元启动
        useSessionsDomain->>useSessionsDomain: 写入 dailyPlanItemId 并标记单元已开始
    end

    useSessionsDomain->>useSessionsDomain: 创建 ActiveSession
    useSessionsDomain->>Storage: saveActiveSession()
    useSessionsDomain->>FocusMode: 进入专注模式
```

### 后台工作台与编辑保护

活动会话默认仍进入专注模式。用户可点击“返回工作台”，此操作不暂停、不完成、
也不重置会话；所有非专注页面会显示活动会话条，可查看当前任务与实时计时，并
暂停/恢复或回到专注模式。

计时期间可以创建、编辑和排序其他任务，以及调整当天计划。当前正在计时的任务
不能删除，也不能变更任务类型、所属任务组、固定/无时长模式、时长或最小时长。
这些约束同时在编辑界面和领域写入层执行，以避免过期界面或并发写入破坏结算依据。

创建全新的任务链不会被视为正在计时；只有正在编辑的既有链条与活动会话的
`chainId` 相同，才会启用上述限制。

### 启动恢复与残留会话清理

应用启动时会读取持久化的活动会话。若会话数据损坏、对应链条已不存在，或完成历史
已包含同一链条和同一实际开始时间的完成/中断记录，应用会将其视为残留会话：不恢复到
界面，并尝试删除持久化记录。这样可避免已结束会话在重启后错误进入专注模式或锁定编辑器。

仍能关联到有效链条、且尚无对应完成记录的会话会照常恢复；系统不会仅因用户返回工作台
而中断计时。

### 固定时长任务的自动完成上限

固定时长任务的最长有效计时时间为“计划时长 + 30 分钟”。到达该上限后，即使完成
对话框仍未确认，应用也会按成功完成执行正常结算、清除活动会话并写入完成历史。暂停
期间不消耗计划时长或 30 分钟宽限期；恢复后截止时刻会相应顺延。

Supabase 中每分钟运行一次到期处理。即使应用退出、电脑休眠或浏览器冻结，到期任务也会
由数据库按成功完成结算；客户端恢复后通过 Realtime 或前台刷新读取结果。记录的
`completedAt` 使用原本的截止时刻，`actualDuration` 使用计划专注时长，30 分钟确认宽限
不计入专注统计。无时长的正向计时任务不应用这一上限。

开始、暂停、恢复和完成都会先写入 Supabase 事务，再更新客户端界面。每次活动会话有稳定
UUID，完成历史以该 UUID 去重，从而防止桌面端和网页端同时确认时生成两条记录。

### 完成任务流程

```mermaid
sequenceDiagram
    participant User
    participant FocusMode
    participant useSessionsDomain
    participant Storage

    User->>FocusMode: 完成任务
    FocusMode->>useSessionsDomain: handleCompleteSession()
    useSessionsDomain->>Storage: finishSession() RPC
    Storage->>Storage: 原子更新任务、历史、计划和赌注

    alt 任务组任务
        useSessionsDomain->>useSessionsDomain: incrementGroupCompletionCount()
        alt 任务组未完成
            useSessionsDomain->>useSessionsDomain: 获取下一个单元
        end
    end

    Storage-->>useSessionsDomain: 重新读取云端快照

    opt 宠物系统
        useSessionsDomain->>useSessionsDomain: onPetTaskCompleted()
    end

    Storage-->>FocusMode: 返回仪表板
```

---

## API 参考

### 完成记录修订流程

任务链详情中的历史记录可打开编辑对话框。提交后，更新会通过
`useCompletionHistoryDomain` 写入 `MomentumStorage`；本地存储、Supabase、
导入导出和序列化路径使用同一完成记录模型，确保离线和云端行为一致。

编辑完成记录不会改变任务完成时间、成功状态或链条统计，只更新用户补充的
描述和备注。

### useSessionsDomain Hook

| 方法                                        | 说明     |
| ------------------------------------------- | -------- |
| `handleScheduleChain(chainId)`              | 预约任务 |
| `handleStartChain(chainId)`                 | 开始任务 |
| `handleCompleteSession(isSuccess, reason?)` | 完成任务 |
| `handleInterruptSession(reason)`            | 中断任务 |
| `handlePauseSession(rule, options)`         | 暂停任务 |
| `handleResumeSession()`                     | 恢复任务 |
| `handleCancelSchedule(chainId)`             | 取消预约 |

---

## 任务组集成

### 获取下一个单元

```typescript
import {
  getNextUnitInGroup,
  isGroupFullyCompleted,
} from '../../utils/chainTree';

// 完成当前单元后
if (chain.parentId) {
  const parentGroup = chains.find((c) => c.id === chain.parentId);

  if (parentGroup && parentGroup.type === 'group') {
    // 增加完成计数
    const updated = incrementGroupCompletionCount(chains, chain.id);

    // 检查是否全部完成
    if (isGroupFullyCompleted(updated, parentGroup.id)) {
      // 任务组完成
      notificationManager.notifyTaskCompleted(parentGroup.name);
    } else {
      // 获取下一个单元
      const nextUnit = getNextUnitInGroup(updated, parentGroup.id);
      if (nextUnit) {
        // 继续执行下一个
        await handleStartChain(nextUnit.id);
      }
    }
  }
}
```

### 时间限制检查

```typescript
import {
  isGroupExpired,
  resetGroupProgress,
  startGroupTimer,
} from '../../utils/timeLimit';

// 开始任务组前检查
if (chain.type === 'group') {
  if (isGroupExpired(chain)) {
    // 重置进度
    const reset = resetGroupProgress(chain);
    await saveChains(chains.map((c) => (c.id === chain.id ? reset : c)));
    toast.warning('任务组已超时，进度已重置');
    return;
  }

  // 首次开始时启动计时
  if (!chain.groupStartedAt) {
    const started = startGroupTimer(chain);
    await saveChains(chains.map((c) => (c.id === chain.id ? started : c)));
  }
}
```

---

## 赌注系统集成

### 开始任务时

```typescript
if (storage.kind === 'supabase') {
  const isGamblingEnabled = await storage.isGamblingModeEnabled();

  if (isGamblingEnabled.ok && isGamblingEnabled.value) {
    // 创建赌注会话
    const sessionId = await storage.createBettingSession(
      chainId,
      chain.duration,
    );

    // 显示下注对话框
    setPendingChainId(chainId);
    setCurrentSessionId(sessionId.value);
    setShowBettingModal(true);
    return; // 等待用户下注后再继续
  }
}
```

### 完成任务时

```typescript
if (storage.kind === 'supabase' && currentBetId) {
  // 结算赌注
  await storage.completeTaskWithBetting(activeSession.id, isSuccess, reason);
}
```

---

## 宠物系统集成

### 任务完成回调

```typescript
// 任务完成后通知宠物系统
if (onPetTaskCompleted) {
  const actualDuration = calculateActualDuration(activeSession);
  onPetTaskCompleted(actualDuration, isSuccess);
}
```

---

## 正向计时器

### 无时长任务

对于 `isDurationless: true` 的任务，使用正向计时器：

```typescript
import { forwardTimerManager } from '../../utils/forwardTimer';

// 开始正向计时
if (chain.isDurationless) {
  forwardTimerManager.start(activeSession.id);
}

// 获取已用时间
const elapsed = forwardTimerManager.getElapsedTime(activeSession.id);

// 停止计时
forwardTimerManager.stop(activeSession.id);
```

---

## 暂停机制

### 暂停选项

```typescript
interface PauseOptions {
  duration?: number; // 暂停时长（秒），undefined = 无限
  autoResume?: boolean; // 是否自动恢复
}
```

### 暂停流程

```typescript
const handlePauseSession = async (
  rule: ExceptionRule,
  options: PauseOptions,
) => {
  // 记录暂停时间
  const pausedSession: ActiveSession = {
    ...activeSession,
    isPaused: true,
    pausedAt: new Date(),
  };

  await storage.saveActiveSession(pausedSession);

  // 如果有时长限制，设置自动恢复
  if (options.duration && options.autoResume) {
    setTimeout(() => {
      handleResumeSession();
    }, options.duration * 1000);
  }
};
```

### 恢复流程

```typescript
const handleResumeSession = async () => {
  const pauseDuration = Date.now() - activeSession.pausedAt!.getTime();

  const resumedSession: ActiveSession = {
    ...activeSession,
    isPaused: false,
    pausedAt: undefined,
    totalPausedTime: activeSession.totalPausedTime + pauseDuration,
  };

  await storage.saveActiveSession(resumedSession);
};
```

---

## 云端结算结果与界面联动（2026-09-26）

客户端调用 `finish_focus_session_with_result`，取得已提交的历史记录、是否本次新结算、
以及本次完成的任务组 ID。同一用户的并发确认在数据库中串行化；重复请求返回历史结果，
`newly_completed=false`。即使用户点击中断，服务端判定已超过截止时刻时，界面也按
返回记录中的成功结果处理。

本次新结算成功后恢复任务通知、设备本地宠物奖励、积分刷新，以及任务/任务群生命周期
事件。失败不发送成功反馈；并发点击与重复 RPC 不重复触发。计时提醒按会话 ID 和开始
时间戳重置，云端刷新产生新的 Date 对象不会重复播放到时提示。

这些界面联动由发起结算并收到新结果的客户端执行。后台 cron 的业务结算仍可靠地落库，
但离线期间的通知、宠物奖励及 RSIP 生命周期事件尚无持久化投递队列；不能声称这些
客户端副作用已经实现跨设备的恰好一次投递。

## 相关文档

- `docs/guides/ARCHITECTURE.md` - 整体架构
- `docs/api/DATABASE_SCHEMA.md` - 数据库结构
- `docs/features/DOMAIN_BETTING.md` - 赌注系统
- `docs/features/DOMAIN_GROUPS.md` - 任务组
- `docs/features/DOMAIN_RULES.md` - 例外规则
- `docs/features/PET_FEATURE.md` - 宠物系统
