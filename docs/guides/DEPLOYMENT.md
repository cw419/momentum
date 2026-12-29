# Momentum 项目部署指南

## 🚀 Web 端部署（Cloudflare Pages）

Momentum Web 端采用 **Cloudflare Pages** 托管，连接 GitHub 仓库后在推送代码时自动构建部署：

- **项目名称**: `momentum-ctdp`
- **正式版 URL**: `https://momentum-ctdp.pages.dev`（追踪 `master` 分支）
- **测试版 URL**: `https://new-feature-branch.momentum-ctdp.pages.dev`（追踪 `new-feature-branch` 分支）
- **构建命令**: `npm run build`
- **输出目录**: `dist`
- **SPA 路由**: 仓库 `public/` 下不含 `404.html`，Cloudflare Pages 原生支持所有未匹配路由自动回退到 `/index.html`。

### 手动本地验证构建

```bash
npm install
npm run build
npm run preview
```

## ⚙️ 环境变量

在 Cloudflare Pages 控制台 → **Settings → Environment variables** 中分别配置 **Production** 与 **Preview**：

- `NODE_VERSION`: `20.19.0`
- `VITE_APP_ENV`: Production 设为 `production`，Preview 设为 `staging`
- `VITE_SUPABASE_URL`: 正式库 / 测试库 Supabase URL
- `VITE_SUPABASE_ANON_KEY`: 正式库 / 测试库 Supabase 匿名密钥

## 🧪 正式版与测试版双环境隔离

为了让未合并到 `master` 的改动停留在独立测试站上、不干扰日常使用：

1. **分支预览部署**：在 Cloudflare Pages → **Settings → Builds & deployments → Preview deployments** 中开启非生产分支自动部署。推送 `new-feature-branch` 后会自动部署到 `https://new-feature-branch.momentum-ctdp.pages.dev`，页面左下角自动展示 `测试环境 · db:xnrfop` 徽标，标签页标题自动带有 `[TEST]` 前缀，并禁用 PWA Service Worker 防止缓存旧版本。
2. **隔离测试数据库**：
   - **Production（`master`）**：连接正式 Supabase 项目（`gtgnzcjurmtdnzsivgfo`）
   - **Preview（`new-feature-branch`）**：连接测试 Supabase 项目（`xnrfoprxgxdkkpjjautp`，`src/utils/supabaseConfig.ts` 内置防误连保护，阻止测试站误连正式库）
3. **Supabase 回调地址**：需在两个 Supabase 项目的 **Authentication → URL Configuration** 中将 `https://momentum-ctdp.pages.dev/**` 与 `https://*.momentum-ctdp.pages.dev/**` 加入 Redirect URLs。

## 📝 部署检查清单

- [x] 本地 `npm run build` 构建成功
- [x] Cloudflare Pages 已绑定 GitHub 仓库并配置 `master` 为生产分支
- [x] Production 与 Preview 环境变量已分别配置
- [x] Supabase Redirect URLs 与 Site URL 已更新
- [x] 正式站与测试站均可正常访问与登录

## 🖥️ Tauri 桌面端构建

### 前置条件

- Rust stable 工具链（[rustup.rs](https://rustup.rs/)）
- Node.js 20.19+
- 平台特定依赖：
  - **Windows**：Visual Studio Build Tools（C++ 桌面开发）
  - **macOS**：Xcode Command Line Tools
  - **Linux**：`libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev`

### 开发模式

```bash
npm run tauri dev
```

### 生产构建

```bash
npm run tauri build
```

构建产物位于 `src-tauri/target/release/bundle/`：

| 平台    | 产物格式             |
| ------- | -------------------- |
| Windows | `.msi` / `.exe`      |
| macOS   | `.dmg` / `.app`      |
| Linux   | `.deb` / `.AppImage` |

### Tauri 配置

- 应用配置：`src-tauri/tauri.conf.json`
- Rust 依赖：`src-tauri/Cargo.toml`
- 权限配置：`src-tauri/capabilities/`

### 自动更新

Tauri updater 插件已集成（`tauri-plugin-updater`）。生产环境需要：

1. 在 `tauri.conf.json` 的 `plugins.updater.endpoints` 中配置更新端点
2. 配置 `plugins.updater.pubkey` 用于签名验证
3. 代码签名（Windows: Authenticode, macOS: Apple Developer ID）

---

## 🐛 常见问题

### 构建失败

- 检查 Node.js 版本是否为 20.19+
- 确保所有依赖已正确安装
- 检查 TypeScript 编译错误

### 部署失败

- 检查 Cloudflare Pages 构建日志与分支设置
- 验证 Production / Preview 环境变量配置

### 网站无法访问或登录回调失败

- 检查 Cloudflare Pages 部署状态与域名配置
- 确认 Supabase Authentication → URL Configuration 中已加入 `*.momentum-ctdp.pages.dev`
