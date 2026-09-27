# Chains 领域文档

本文档描述 Momentum 的任务链 CRUD 操作，包括创建、编辑、保存和类型处理。

---

## 概述

任务链（Chain）是 Momentum 的核心数据结构，代表一个需要培养的习惯或任务。链条系统支持多种类型，包括普通单元链和任务组。

### 核心特性

- **类型区分**：UnitChain（单元链）和 GroupChain（任务组）
- **层级结构**：支持父子关系（parentId）
- **类型转换**：编辑时可在类型间转换
- **复制功能**：支持复制链条

---

## 关键文件

| 文件                                     | 职责                                              |
| ---------------------------------------- | ------------------------------------------------- |
| `src/types/index.ts`                     | Chain, UnitChain, GroupChain, ChainDraft 类型定义 |
| `src/hooks/domains/useChainsDomain.ts`   | 链条 CRUD 业务逻辑 Hook                           |
| `src/hooks/domains/useSafeSaveChains.ts` | 安全保存工具 Hook                                 |
| `src/components/chain-editor/`           | 链条编辑器组件                                    |
| `src/components/TaskGroupEditor.tsx`     | 任务组编辑器组件                                  |

---

## 数据模型

### 核心类型

```typescript
// 基础链条记录
interface ChainRecord {
  id: string;
  name: string;
  trigger: string; // 神圣座位触发条件
  duration: number; // 任务时长（分钟）
  description: string;
  currentStreak: number; // 当前连胜
  auxiliaryStreak: number; // 辅助链连胜
  totalCompletions: number; // 总完成次数
  totalFailures: number; // 总失败次数
  auxiliaryFailures: number; // 辅助链失败次数
  exceptions: string[]; // 例外规则
  auxiliaryExceptions: string[];
  auxiliarySignal: string; // 预约信号
  auxiliaryDuration: number; // 预约时长
  auxiliaryCompletionTrigger: string;
  createdAt: Date;
  lastCompletedAt?: Date;
  parentId?: string; // 父任务组 ID
  sortOrder?: number; // 排序
  deletedAt?: Date; // 软删除时间戳
  taskDirection?: 'periodic' | 'goal'; // 周期性或目标性任务
  goalCompletedAt?: Date; // 目标任务手动完成并归档的时间

  // 任务组相关
  timeLimitHours?: number;
  groupStartedAt?: Date;
  groupExpiresAt?: Date;
  isTaskGroup?: boolean;
  taskRepeatCount?: number;
  groupRepeatCount?: number;

  // 无时长任务
  isDurationless?: boolean;
  minimumDuration?: number;
}

// 单元链类型
type ChainType =
  | 'unit' // 基础单元
  | 'assault' // 突击单元（学习、实验）
  | 'recon' // 侦查单元（信息搜集）
  | 'command' // 指挥单元（制定计划）
  | 'special_ops' // 特勤单元（处理杂事）
  | 'engineering' // 工程单元（运动锻炼）
  | 'quartermaster' // 炊事单元（备餐做饭）
  | 'group'; // 任务组

// 单元链
type UnitChain = ChainRecord & {
  type:
    | 'unit'
    | 'assault'
    | 'recon'
    | 'command'
    | 'special_ops'
    | 'engineering'
    | 'quartermaster';
};

// 任务组链
type GroupChain = Omit<ChainRecord, 'type'> & {
  type: 'group';
};

// 链条联合类型
type Chain = UnitChain | GroupChain;

// 表单草稿类型（排除系统字段）
type ChainDraft = DistributiveOmit<Chain, ChainSystemFields>;
```

### 系统字段

以下字段由系统自动管理，不在表单中编辑：

```typescript
type ChainSystemFields =
  | 'id'
  | 'currentStreak'
  | 'auxiliaryStreak'
  | 'totalCompletions'
  | 'totalFailures'
  | 'auxiliaryFailures'
  | 'createdAt'
  | 'lastCompletedAt'
  | 'deletedAt';
```

---

## 业务流程

### 创建链条流程

```mermaid
sequenceDiagram
    participant User
    participant Dashboard
    participant useChainsDomain
    participant ChainEditor
    participant Storage

    User->>Dashboard: 点击"新建链"
    Dashboard->>useChainsDomain: handleCreateChain()
    useChainsDomain->>ChainEditor: 打开编辑器
    User->>ChainEditor: 填写链条信息
    User->>ChainEditor: 点击保存
    ChainEditor->>useChainsDomain: handleSaveChain(draft)
    useChainsDomain->>useChainsDomain: 生成 ID 和时间戳
    useChainsDomain->>Storage: applyChainChanges(previous, next)
    Storage-->>Dashboard: 返回仪表板
```

### 编辑链条流程

```mermaid
sequenceDiagram
    participant User
    participant Dashboard
    participant useChainsDomain
    participant ChainEditor
    participant Storage

    User->>Dashboard: 点击编辑链条
    Dashboard->>useChainsDomain: handleEditChain(chainId)
    useChainsDomain->>useChainsDomain: 查找链条
    useChainsDomain->>ChainEditor: 打开编辑器（预填数据）
    User->>ChainEditor: 修改信息
    User->>ChainEditor: 点击保存
    ChainEditor->>useChainsDomain: handleSaveChain(draft)
    useChainsDomain->>useChainsDomain: 处理类型转换
    useChainsDomain->>Storage: applyChainChanges(previous, next)
    Storage-->>Dashboard: 返回仪表板
```

---

## API 参考

### useChainsDomain Hook

| 方法                        | 参数               | 说明                                         |
| --------------------------- | ------------------ | -------------------------------------------- |
| `handleCreateChain`         | `(parentId?)`      | 打开创建链条编辑器                           |
| `handleCreateChainForToday` | -                  | 新建链条并在保存后加入今日计划               |
| `handleCreateTaskGroup`     | -                  | 打开创建任务组编辑器                         |
| `handleEditChain`           | `(chainId)`        | 打开编辑链条编辑器                           |
| `handleSaveChain`           | `(draft, isCopy?)` | 保存链条                                     |
| `handleCompleteGoalChain`   | `(chainId)`        | 归档目标任务；若今日计划仍有未完成单元则拒绝 |
| `handleCopyChain`           | `(chainId)`        | 复制链条                                     |

### SafelySaveChains

```typescript
type SafelySaveChains = (
  updatedActiveChains: Chain[],
  previousChains: Chain[],
) => Promise<void>;
```

---

## 类型转换

### UnitChain → GroupChain

```typescript
if (chainData.type === 'group') {
  if (chain.type !== 'group') {
    // 从 UnitChain 转换为 GroupChain
    const updated: GroupChain = {
      ...chain,
      ...chainData,
      type: 'group',
    };
    return updated;
  }
}
```

### GroupChain → UnitChain

```typescript
if (chainData.type !== 'group') {
  if (chain.type === 'group') {
    // 从 GroupChain 转换为 UnitChain
    // 移除任务组特有字段
    const {
      timeLimitHours,
      groupStartedAt,
      groupExpiresAt,
      isTaskGroup,
      groupRepeatCount,
      ...rest
    } = chain;
    const updated: UnitChain = {
      ...rest,
      ...chainData,
    };
    return updated;
  }
}
```

---

## 创建新链条

### 创建 UnitChain

```typescript
const newChain: UnitChain = {
  id: crypto.randomUUID(),
  type: chainData.type, // 'unit', 'assault', etc.
  name: chainData.name,
  trigger: chainData.trigger,
  duration: chainData.duration,
  description: chainData.description,
  auxiliarySignal: chainData.auxiliarySignal,
  auxiliaryDuration: chainData.auxiliaryDuration,
  auxiliaryCompletionTrigger: chainData.auxiliaryCompletionTrigger,
  exceptions: [],
  auxiliaryExceptions: [],
  currentStreak: 0,
  auxiliaryStreak: 0,
  totalCompletions: 0,
  totalFailures: 0,
  auxiliaryFailures: 0,
  createdAt: new Date(),
  parentId: normalizedParentId,
};
```

### 创建 GroupChain

```typescript
const newChain: GroupChain = {
  id: crypto.randomUUID(),
  type: 'group',
  name: chainData.name,
  description: chainData.description,
  trigger: chainData.trigger,
  auxiliarySignal: chainData.auxiliarySignal,
  auxiliaryDuration: chainData.auxiliaryDuration,
  auxiliaryCompletionTrigger: chainData.auxiliaryCompletionTrigger,
  duration: chainData.duration,
  timeLimitHours: chainData.timeLimitHours,
  isTaskGroup: true,
  groupRepeatCount: chainData.groupRepeatCount ?? 1,
  exceptions: [],
  auxiliaryExceptions: [],
  currentStreak: 0,
  auxiliaryStreak: 0,
  totalCompletions: 0,
  totalFailures: 0,
  auxiliaryFailures: 0,
  createdAt: new Date(),
  parentId: normalizedParentId,
};
```

---

## 复制链条

```typescript
const handleCopyChain = async (chainId: string) => {
  const original = chains.find((c) => c.id === chainId);
  if (!original) return;

  // 构建复制草稿
  const copyDraft: ChainDraft = {
    ...original,
    name: `${original.name} (副本)`,
  };

  // 保存为新链条
  await handleSaveChain(copyDraft, true);
};
```

---

## 事件参数处理

React 事件处理器会将事件对象作为第一个参数传入，需要正确处理：

```typescript
const handleCreateChain = (parentId?: unknown) => {
  // React 事件处理器传入事件对象时，不应作为 parentId 使用
  const normalizedParentId = typeof parentId === 'string' ? parentId : null;

  setState((prev) => ({
    ...prev,
    currentView: 'editor',
    editingChain: null,
    viewingChainId: normalizedParentId,
  }));
};
```

---

## 安全保存

普通编辑通过 `applyChainChanges(previous, next)` 提交意图：新增链条携带完整记录，已有
链条只携带发生变化的字段及这些字段编辑前的值。`apply_chain_changes` 在一个数据库
事务内写入整批变更；未提交的链条和未改变的字段保持原值。

服务端锁住当前用户的写入并校验字段基线。修改名称不会重置另一设备更新的完成次数；
同一字段已被另一设备改动时返回冲突，整批回滚。已删除的链条不能通过普通编辑复活。
运行中会话的计时参数与所属任务组也在事务内保护。新建父子节点作为一批插入，支持
子节点排在父节点之前的导入顺序。

`useSafeSaveChains` 只转交这一个命令，不再读取全部链条、拼接回收箱、叠加重试或通过
第二个同步服务再次读取数据。删除、恢复和永久删除分别使用显式接口；软删除失败不会
降级成永久删除。读失败直接抛出，不能伪装成空列表触发会话清理。

底层 `saveChains` / `upsertChain` 保留批量合并语义供维护和兼容入口使用，不会删除列表外
的记录；普通编辑必须使用字段变更接口。云端写入要求数据库具备当前字段与 RPC，缺失
迁移时明确失败，不会丢弃新字段后报告保存成功。

任务卡片使用自然高度的响应式网格，以链条 ID 为稳定 key，并通过 CSS `content-visibility`
跳过屏幕外的布局与绘制。不再以 280px 固定行高截取卡片或建立第二个滚动区域。

---

## 相关文档

- `docs/guides/ARCHITECTURE.md` - 整体架构
- `docs/api/DATABASE_SCHEMA.md` - 数据库结构
- `docs/features/DOMAIN_GROUPS.md` - 任务组
- `docs/features/DOMAIN_SESSIONS.md` - 会话管理
- `docs/features/DOMAIN_RECYCLE_BIN.md` - 回收箱
