# Momentum 项目部署指南

## 🚀 快速部署

### 方法1：使用部署脚本（推荐）

```powershell
# 在项目根目录运行
.\deploy.ps1
```

### 方法2：手动部署

1. **安装依赖**

   ```bash
   npm install
   ```

2. **构建项目**

   ```bash
   npm run build
   ```

3. **安装 Netlify CLI**

   ```bash
   npm install -g netlify-cli
   ```

4. **登录 Netlify**

   ```bash
   netlify login
   ```

5. **链接到项目**

   ```bash
   netlify link --id 93d9da45-3df8-4a14-b24b-e4462436c75e
   ```

6. **部署到生产环境**
   ```bash
   netlify deploy --prod --dir=dist
   ```

## 📋 项目信息

- **项目名称**: momentumctdp
- **生产环境URL**: https://momentumctdp.netlify.app
- **管理面板**: https://app.netlify.com/projects/momentumctdp
- **GitHub仓库**: https://github.com/KenXiao1/momentum

## ⚙️ 环境变量

项目已配置以下环境变量：

- `VITE_SUPABASE_URL`: Supabase 项目URL
- `VITE_SUPABASE_ANON_KEY`: Supabase 匿名密钥
- `VITE_APP_ENV`: 自动由 `netlify.toml` 按部署上下文注入（`production` / `staging`）
- `NODE_VERSION`: 20.19.0

## 🧪 Netlify 正式版与测试版双环境隔离

为了让未合并到 `main` 的改动停留在独立测试 APP 上、不干扰日常使用：

1. **开启测试分支部署**：在 Netlify 控制台 → `Site configuration` → `Build & deploy` → `Continuous deployment` → `Branches and deploy contexts`，将 `Branch deploys` 设为指定分支（例如 `new-feature-branch` 或 `staging`）。推送该分支后会自动部署到独立网址 `https://<branch>--<site>.netlify.app`，顶部自动展示 `测试环境 (Staging)` 标识条，标签页标题自动带有 `[TEST]` 前缀。
2. **隔离测试数据库（推荐）**：在 Supabase 免费额度内创建第二个测试项目，并在 Netlify `Environment variables` 中按 Deploy Context 分别配置 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_ANON_KEY`：
   - **Production**：指向正式 Supabase 项目
   - **Branch deploys / Deploy previews**：指向测试 Supabase 项目（并同步 migrations）
   - 若暂不建第二个库，也可在测试网址登录独立测试账号（不同子域名天然隔离浏览器 `localStorage`）。

## 🔧 配置文件

### netlify.toml

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[build.environment]
  NODE_VERSION = "18"
```

## 📝 部署检查清单

- [x] 项目构建成功
- [x] Netlify CLI 已安装
- [x] 已登录 Netlify 账户
- [x] 已链接到正确的项目
- [x] 环境变量已配置
- [x] 部署成功
- [x] 网站可访问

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

- 检查 Node.js 版本是否为 18+
- 确保所有依赖已正确安装
- 检查 TypeScript 编译错误

### 部署失败

- 确认已正确登录 Netlify
- 检查项目链接是否正确
- 验证环境变量配置

### 网站无法访问

- 检查 Netlify 部署日志
- 确认域名配置正确
- 验证重定向规则
