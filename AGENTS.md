# AGENTS.md

本文件是所有工作台（不同电脑、不同 AI 工具、不同会话）接手本仓库时的统一入口。
任何 AI 代理或人类协作者开工前必须通读本文件，并按其中的顺序读取文档。

## 项目一句话

个人博客静态站：Astro 7 静态生成，GitHub Pages 托管，内容用 Markdown + YAML 维护，
文章源自私有日志仓库的 AI 提炼（阶段 5 建设）。公开仓库，**假设全世界都能看到**。

## 开工必读（按顺序，约 5 分钟恢复全部上下文）

1. 本文件 `AGENTS.md`——协作规则与红线
2. `docs/任务台账.md`——只看顶部「当前焦点」和 `[~]`/`[!]` 任务，确定本次会话边界
3. `docs/开发日志.md`——最新 1–2 个条目，了解最近改动与遗留坑
4. 涉及具体设计时再查 `docs/设计方案.md` 对应章节（带小节号引用，不要通读）
5. 用户另有私有记忆系统，但**不保证在当前工作台可用**；仓库内三份文档才是可靠事实源

## 收工必做（顺序不能反）

1. 跑验证（见下方「验证标准」），全绿才允许进入下一步
2. 更新 `docs/任务台账.md`：任务状态、证据指针；刷新顶部「当前焦点」
3. 按六段式追加 `docs/开发日志.md` 条目（目标/环境/文件清单/命令证据/坑/待办）
4. 代码、台账、日志在**同一个 commit** 提交并 push；commit message 用 `类型: 摘要（阶段N）`
5. 不得把未验证的工作标成 `[x]`；未验证项必须在台账与日志中显式标注「未验证」

## 验证标准（交付前强制）

- `npm run check:refs` 与 `npm run build` 必须 0 errors、0 warnings
- 前端改动：无头 Chromium 双视口 1440×1000 与 375×800 做几何/样式断言，
  断言脚本放 outputs 或独立测试目录，截图存档；本环境无法做图像内容解析时明确声明
- 数据校验类改动必须配负向测试（坏引用/缺字段/草稿过滤），并还原现场后复验
- 新增依赖后执行 `npm audit`，0 漏洞才允许提交；审计发现漏洞时先隔离副本验证升级路径

## 硬约定（踩过的坑，违反必返工）

- Node 引擎 `>=22.23.4`（Astro 7 要求），CI 与本地版本对齐
- 作品集页面路由是 `/works/`，**禁止改回 `/portfolio/`**：同账号 React 项目仓库
  `portfolio` 的 Pages 挂载会遮蔽该路径，背景见开发日志 2026-12-03 补丁条目。
  集合名/数据文件名 `portfolio` 不产生 URL，保持原名
- YAML 中日期形态的字符串必须加引号：`sourceLogs: ['2026-12-01']`，
  裸写会被解析成 Date 对象导致 zod 校验失败
- zod 从 `'zod'` 直接 `import { z }`，不要用 `astro:content` re-export 的弃用版本；
  邮箱/URL 用 zod 4 顶层 `z.email()`/`z.url()`；zod 是显式 devDependency
- Astro 7 rest 路由 `getStaticPaths` 的 params 只收字符串，不收数组
- `draft: true` 的文章在生产构建中不出现在页面、RSS、sitemap；测试草稿
  `2026-12-03-draft-fixture.md` 是回归夹具，未经用户同意不得删除
- 统计组件 `Analytics.astro` 是唯一允许接触统计厂商代码的位置，
  Measurement ID 走 `src/consts.ts`，占位 ID 时组件零输出
- 静态资源约定：简历 `public/assets/resume.pdf`、头像 `public/assets/avatar.jpg`、
  作品图 `public/assets/portfolio/<id>/`、文章图 `public/assets/posts/<slug>/`

## git 协作协议（跨工作台不乱的关键）

- 开工第一件事 `git pull`；收工最后一件事 `git push`，不允许长期本地积压
- 台账同一时刻只允许一个 `[~]` 任务，owner 写工作台名（如 `工作台A`、`本机`）
- 切换工作台前必须保证工作区干净（全部提交或 stash），新工作台 pull 后先核对
  台账「当前焦点」与本地 HEAD 一致
- 仅改 YAML/Markdown 内容也走完整 commit；不得在网页端改完不验证（CI 会兜底，
  但作者应先本地 build）
- `.env`、密钥、`node_modules/`、`dist/`、`.astro/` 永不入库

## 红线

- 公开仓库禁止出现：API 密钥、公司内部系统名、未公开求职信息、个人敏感信息
- AI 生成文章在阶段 5 工作流中必须保留人工审核环节，任何脚本不得自动 publish+push
- 不擅自重构用户已提交的改动；发现用户改动先 diff 盘点、兼容构建，有分歧先问
- 沙箱环境禁止对挂载目录执行 git 写命令（会残留无权限删除的 index.lock）

## 目录地图

```
AGENTS.md                  本文件
docs/设计方案.md           13 节完整设计与变更记录（决策层）
docs/任务台账.md           任务状态唯一事实源（状态层）
docs/开发日志.md           六段式过程流水与证据（过程层）
src/content.config.ts      五集合 zod schema
src/content/data/*.yml     四个档案数据（日常维护主要改这里）
src/content/posts/         Markdown 文章，文件名即 slug
src/pages/                 路由：works/ projects/ experience/ posts/ tags/
scripts/check-refs.mjs     交叉引用校验
scripts/new-post.mjs       发文脚手架
.github/workflows/deploy.yml  check:refs → build → Pages 部署
```

## 工作台署名约定

每个工作台首次接手时，在任务台账「当前焦点」用固定名称自称（用户在各工作台自行约定，
如 `工作台A`/`工作台B`/`本机`），所有 `[~]` 任务的 owner 与开发日志条目均署该名，
便于跨工作台追溯谁做了什么。
