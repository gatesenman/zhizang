# 10 · 构建与发布

## 桌面端打包

桌面端用 electron-vite 编译（main/preload/renderer 三套），再用 electron-builder 产出安装包。

```bash
pnpm dist:desktop                              # 当前平台
pnpm --filter @zhicang/desktop dist:linux      # Linux ZIP；暂禁 AppImage
pnpm --filter @zhicang/desktop dist:win        # Windows NSIS + portable (.exe)
pnpm --filter @zhicang/desktop dist:mac        # macOS（本仓库配置为 zip；正规 .dmg 需 macOS 签名）
```

产物在 `apps/desktop/release/`：

| 平台 | 产物 | 备注 |
| --- | --- | --- |
| Windows | `ZhiCang-Setup-<version>-x64.exe`、`ZhiCang-Portable-<version>-x64.exe` | 0.4.1 未实际Windows打包/实机验收 |
| Linux | `ZhiCang-<version>-linux-<arch>.zip` | 解压运行 `@zhicangdesktop`；无 AppRun，暂不支持自动更新 |
| macOS | `ZhiCang-<version>-mac.zip` | 未签名 app 未验收；正式分发需签名/公证，不建议移除系统隔离标记 |

> **必须锁定 `electronVersion`**：`apps/desktop/package.json` 的 `build.electronVersion` 固定为 `45.4.1`。pnpm monorepo 下 electron-builder 无法从扁平 node_modules 自动推断 Electron 版本，缺失该字段会导致 `pnpm install`（含 `postinstall: electron-builder install-app-deps`）报错；显式锁定后安装与打包均干净。

## 自动更新（electron-updater）

桌面端集成 `electron-updater`（`apps/desktop/src/main/updater.ts`）。默认停用；配置真实更新源并启用后才检查。发现版本后用户明确点“下载更新”，下载完成再确认重启安装。

- **发布渠道**：0.2.0 移除原 GitHub Provider 默认配置，不连接原仓库。客户端更新默认停用；发行者需提供真实 HTTPS generic 更新目录及 `latest.yml`/安装包等正确资源，再启用客户端更新。交付未部署发布流水线。
- **触发**：仅打包版本且更新启用/源有效时启动定时检查；`autoDownload=false`、`autoInstallOnAppQuit=false`。
- **dev 无副作用**：开发模式明确返回 disabled 状态，不下载/安装。
- **容错**：错误/停用原因与进度经 `update:status` IPC 广播到设置，不吞错伪装成功；检查按钮所有分支恢复状态。
- **交付边界**：未部署实际 feed/更新包托管和签名服务，不能声称线上更新验收通过。

> 详细 IPC 与渲染层交互见 [wiki/03 · 自动更新](./03-Desktop-App.md)。

## 代码质量校验（Lint · Typecheck · Test）

全仓库统一一套校验，本地与 CI 一致：

```bash
pnpm lint        # eslint . --ext .ts,.tsx,.js,.cjs,.mjs --max-warnings 0（零警告门槛）
pnpm typecheck   # pnpm -r --if-present typecheck（各包 tsc --noEmit；Next 16 先 typegen）
pnpm test:security # 原始审计、固定版本、Linux 安全目标
pnpm test        # pnpm -r --if-present test（各包 node --test）
```

- **ESLint**：根 `.eslintrc.cjs`（ESLint 8.57 经典配置，`root:true`）+ `@typescript-eslint` v7 + `eslint-plugin-react` / `react-hooks`。根 `lint` 用 `--max-warnings 0`，任何警告即失败。
  - 关键正确性规则置为 `error`：`@typescript-eslint/no-unused-vars`（`^_` 豁免）、`prefer-const`、`no-var`、`eqeqeq`（`smart`，允许 `== null`）、`no-throw-literal`。
  - 良性提示：`@typescript-eslint` 报「TypeScript 5.9.3 未被官方支持」属警告，**不影响退出码**。
- **测试**：使用 Node 内置 `node --test` + `ts-node/register`（无 vitest/jest），经跨平台运行器 `scripts/run-tests.mjs` 调度。用例以当前测试输出为准；另有真实 HTTP 后端/桌面账号同步 E2E。
  - 桌面端测试需 `apps/desktop/tsconfig.test.json`（CommonJS + esModuleInterop）供 ts-node 加载。
  - **跨平台**：`scripts/run-tests.mjs` 用 Node 自行发现 `<dir>/*.test.ts` 再交给 `node --test`，规避 `test/*.test.ts` glob 在 Windows/cmd 下不展开的问题；可选 `--project tsconfig.test.json` 跨平台替代内联 `TS_NODE_PROJECT` 环境变量（桌面端用）。

## CI 校验（ci.yml）

仓库附 `.github/workflows/ci.yml`：每次 push / PR 在 `ubuntu-latest` 上跑完整校验链（不打包、不发布）：

```
pnpm install --frozen-lockfile
pnpm --filter @zhicang/shared build   # 先产出 shared/dist 供其余包消费
pnpm lint → pnpm typecheck → pnpm -r test
pnpm --filter @zhicang/{backend,portal,desktop,extension} build  # desktop 仅编译不打包
```

> 与下方「CI 发布」分工：`ci.yml` 负责每次提交的质量门禁；`release.yml` 负责打 tag 后的三端打包/签名/发布。

## 依赖打包策略（重要）

本项目是 **pnpm monorepo**，electron-builder 在收集运行时依赖时对 pnpm 的符号链接 node_modules 处理不完整，曾导致打包产物启动即崩溃。最终采用两条措施保证产物可用：

1. **根 `.npmrc` 设 `node-linker=hoisted`**：让 node_modules 扁平化，electron-builder 能正确收集原生依赖（`better-sqlite3` 及其 `bindings` 子依赖）。
2. **主进程内联打包纯 JS 依赖**（`apps/desktop/electron.vite.config.ts`）：
   ```ts
   externalizeDepsPlugin({ exclude: ['cheerio', 'yaml', '@zhicang/shared'] })
   ```
   - `cheerio` / `yaml` / `@zhicang/shared`被打进 `out/main/index.js`，不再依赖 node_modules 解析。
   - 只有原生模块 `better-sqlite3` 保持 external（无法 bundle），由 electron-builder 解包到 asar 外。
3. **HTML 解析使用 `cheerio/slim`**：沿用 `cheerio/slim` 的精简入口，避免无用 undici/node:sqlite 依赖；原 Electron 31 / Node 20 的缺失模块问题属于历史原因。

### 踩坑记录（回归用）

| 现象 | 根因 | 修复 |
| --- | --- | --- |
| 批量粘贴导入后渲染层白屏「Rendered more hooks」 | 右键菜单 hook 在列表 `.map()` 内调用，收藏数变化导致 hook 数不一致 | 改为纯函数 `contextMenuItems(b, categories, isTrash)`，hook 调用上移到组件顶层 |
| 打包产物启动报 `Cannot find module 'domutils'` | cheerio 的传递依赖未进 asar | 内联打包 cheerio（slim） |
| `No such built-in module: node:sqlite` | bundle 引入 undici | 改用 `cheerio/slim` |
| `Cannot find module 'jws'` | `@zhicang/shared`→jsonwebtoken 依赖链未进 asar | 内联打包 `@zhicang/shared` |
| `Cannot find module 'bindings'` | better-sqlite3 原生子依赖未进 asar | `.npmrc` 改 hoisted 后重装 |
| `pnpm install --frozen-lockfile` 退出 1（postinstall 阶段） | `electron-builder install-app-deps` 在 pnpm 扁平 node_modules 下推断不出 Electron 版本 | `apps/desktop/package.json` 加 `build.electronVersion: "45.4.1"` |
| 知识图谱本地模型加载被 CSP 拦截 | 默认 CSP 不允许 CDN 脚本 / WASM eval | `renderer/index.html` 的 `script-src` 增加 `'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net`，transformers.js 与模型按需在线加载、之后浏览器缓存离线可用 |
| 新增收藏富化报 `fetch failed`、favicon 抓不到（dev 正常、打包 / 代理环境失败） | `enrich.ts` 用 Node `undici` fetch，不复用系统代理与 OS 证书库 | 全部对外请求改用 Electron `net.fetch`（Chromium 网络栈）；favicon 渲染层再加逐级回退。详见 [wiki/05](./05-AI-Enrichment.md) |
| 新增重复 URL 报 `Error invoking remote method 'bookmarks:create'` | 重复时 `createBookmark` 抛异常，IPC 拒绝并把原始错误透传到渲染层 | handler 捕获后返回 `{ bookmark, duplicate:true }`，前端友好提示并定位现有收藏。详见 [wiki/03](./03-Desktop-App.md) |
| 右侧预览空白、无任何提示 | 站点拒绝被嵌入 / 网络 / 证书错误时 webview 静默失败 | 监听 `did-fail-load` 显示可读提示 + 外部打开 / 阅读模式兜底；webview 用标准 Chrome UA + 持久分区 |

> 知识图谱前端用纯 JS 的 `react-force-graph-2d`（canvas 力导向，无原生依赖），可正常被 vite 打包；transformers.js 与嵌入模型**不打进安装包**，运行时从 CDN 动态加载并缓存（控制安装包体积、首次需联网）。

> 修改桌面依赖后必须解压当前 Linux ZIP，隔离数据目录后以普通用户启动 `@zhicangdesktop`，不能仅测 dev；确认 SQLite、桥接及模块解析。不要以 root 运行日常应用。

## 浏览器插件打包

```bash
pnpm build:extension   # → apps/extension/dist/zhicang-chrome.zip, zhicang-firefox.zip
```

`apps/extension/build.mjs` 为**自包含跨平台打包器**：复制用 `fs.cpSync`，压缩用内置 `zlib` 自写 ZIP（local/central/EOCD 头 + CRC32），**始终用正斜杠路径**，不依赖系统 `zip`/`cp`/PowerShell，CI 与 Windows / macOS / Linux 产物一致（早期用 `cp`/`zip` 在 Windows 下打包失败，用 PowerShell `Compress-Archive` 又会产生反斜杠路径导致 Chrome 加载异常）。

## CI 发布（推荐三端签名）

仓库的 `.github/workflows/release.yml` 在 `macos-latest`、`windows-2022` 和 `ubuntu-latest` 构建安装包。推送版本标签会运行预览打包。构建产物保存在 Actions，发布前从实际下载链接做安装验证。

### macOS Developer ID 签名与公证

将发布者的 Apple 凭据配置到仓库的 GitHub Actions Secrets，然后指定包含签名流程的发布分支。例：

```bash
gh workflow run release.yml --ref feat/open-source-edition -f sign_macos=true
```

| Secret | 内容 |
| --- | --- |
| `MACOS_CSC_LINK` | 包含私钥的 Developer ID Application `.p12` 的 Base64 内容 |
| `MACOS_CSC_KEY_PASSWORD` | 导出 `.p12` 时设置的密码 |
| `MACOS_APPLE_ID` | 有公证权限的 Apple 账户 |
| `MACOS_APPLE_APP_SPECIFIC_PASSWORD` | 该账户为公证生成的 App 专用密码 |
| `MACOS_APPLE_TEAM_ID` | Apple Developer 团队 ID |

签名构建缺少凭据时失败。工作流验证应用的 Developer ID 签名和公证票据，再公证 DMG、附加票据并检查 Gatekeeper 判定。校验通过后上传 `zhicang-macos-latest-signed` 构建产物。发布前用浏览器下载最终 DMG，在默认安全设置下走完 Finder 安装和首次启动。

## 0.4.4 预览版

发布工作流构建 Windows x64 安装版和便携版、macOS arm64 DMG 及 Linux x64 ZIP。Windows 保留 NSIS 模板校验与 Electron / SQLite 启动测试，macOS 校验磁盘映像及包内应用版本、架构，Linux ZIP 需解包验证 Electron 和 SQLite。

CI 继续执行全依赖审计。pnpm 锁定已修复的 `cross-spawn` 7.x，并将 `tar` 8.x 限定到当前 `app-builder-lib` 和 `node-gyp`。Electron Rebuild 固定使用 node-gyp 12，补丁移植 [node-gyp 13.2.0 的流式解包调用](https://github.com/nodejs/node-gyp/blob/v13.2.0/lib/install.js)，保留完整下载校验。

## 相关源码

- `apps/desktop/electron.vite.config.ts`、`apps/desktop/package.json`（build 配置 + `electronVersion` + `publish`）
- `apps/desktop/src/main/updater.ts`（electron-updater 集成）
- 根 `.npmrc`
- 根 `.eslintrc.cjs`、根 `package.json`（`lint`/`typecheck`/`test` 脚本）
- `apps/desktop/tsconfig.test.json`（桌面端测试 ts-node 配置）
- `.github/workflows/ci.yml`（每次提交质量门禁）
- `.github/workflows/release.yml`（打 tag 三端发布）
- `scripts/run-tests.mjs`（跨平台测试运行器）
- `apps/extension/build.mjs`（自包含跨平台 zip 打包器）


## 历史 0.2/0.3 本地交付补充（非本轮验收）

以下仅保存旧版记录。旧版新增 `scripts/run-desktop-tests.mjs`：桌面测试用 Electron 的 Node 运行时，匹配 postinstall 的 SQLite ABI。`pnpm test:backend:e2e` 使用标准 Node 启动临时后端，测试数据结束清理，仅 mock 支付与 console 邮件。测试/构建日志见 docs/verification，完整命令见交付说明。本次已生成未签名 Windows x64 NSIS/portable EXE，并验证 PE/ASAR/原生模块/归档完整性；未在 Windows 实机安装运行，未发布。GUI 已通过父会话 computerUse 完成隔离库中的核心流程验收，见 docs/verification/GUI-ACCEPTANCE.md；普通/最大化布局通过，任意尺寸未验证。GUI 或构建通过均不等于安装包及商业发布验收。原 build.publish 默认已移除，新源须由发行者正确配置。

Windows 0.2.0 安装/使用/构建与验证边界见根目录 `Windows使用说明.md`、`交付说明.md` 以及 `docs/功能覆盖与验证矩阵.md`。


## 0.4.0 开源版

构建不再注入 ZHICANG_LICENSE_PUBLIC_KEY；shared 无 jsonwebtoken 依赖，后端仍保留账号 JWT。部署不生成或挂载许可证密钥。CI 增加 edition 边界与后端账号同步 E2E；实际验证及未测项见 docs/OPEN-SOURCE-0.4.0.md。旧版产物名和踩坑表仅是历史记录，不是 0.4.0 验收结论。

Docker 构建复制 .npmrc 与 patches，保证 frozen-lockfile 可重现补丁；不再复制不存在的 portal/public。根 .dockerignore 排除凭据、用户数据、依赖与产物。PostgreSQL 仅 DB_SYNC=true 时自动同步 schema；新空库可临时启用初始化，现有生产库先备份审查。未在 Docker 引擎中实际构建，见验证记录边界。

## 0.4.0 有边界的安全依赖整改

Node 24、Electron 45.4.1 / SQLite 13.2.0 Node-API、Next 16 Webpack、Nest 11；Windows 打包补丁保留。Linux ZIP 替代 AppImage，beforePack 钩子拒绝 AppImage，即使手动传入该 target 也会失败。旧打包器及 Vite 工具链仍需后续专门迁移，不能宣称全部安全。本段是0.4.0历史状态，当前已迁移builder26/Vite7，见 [0.4.1当前安全报告](../docs/SECURITY-DEPENDENCIES-0.4.1.md)。

## 0.4.1 当前工具链/CI
builder26.18.0的NSIS上游修复精确SHA守卫，旧24补丁仅历史；electron-vite6/Vite7.3.8/plugin-react5.2.0。packaging/rebuild-native.cjs显式限定桌面SQLite13与目标平台/架构，postinstall+beforePack执行；npmRebuild=false避免跨工作区误重建后端optional12，不是跳过原生检查。Linux继续ZIP并解包启动；AppImage需独立产物验收后再开放。Windows/macOS未实测，不从Linux结果推断。
CI统一Node24，串行按文件测试；缺失/空目录失败，shared只有类型无伪单测入口；edition/packaging/security/tooling、实际同步E2E、各构建及live high审计门槛。中危完整保留，不把high门槛说成零漏洞。当前交付/人工截图需求见 docs/DELIVERY-0.4.1.md；源码ZIP由git archive产出，不包含.git/env/node_modules/out/.next/release或用户数据库。

PR2 CI收尾：集成脚本等待真实桌面子进程必须异步spawn/await close，禁止阻塞父HTTP keep-alive事件循环。保留180s超时/退出码/全部HTTP断言，不重试POST掩盖失败；Node24.22.3真实延迟对照及后续见十轮记录。最后commit的push与PR事件检查都须分别核对。
