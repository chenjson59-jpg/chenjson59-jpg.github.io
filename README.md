# 个人博客（Astro + GitHub Pages）

静态个人博客，承载工作经历、项目经历、作品集与学习心得文章。
完整设计见 `docs/设计方案.md`，开发过程见 `docs/开发日志.md`。

## 本地开发

要求 Node.js >= 22.23.4（Astro 7 的引擎下限，建议装 22 LTS 最新版）。

```bash
npm install        # 安装依赖
npm run check:refs # 档案数据交叉引用校验（构建前自动跑，也可手动）
npm run dev        # 本地预览 http://localhost:4321
npm run build      # 类型检查 + 生产构建，产物在 dist/
npm run preview    # 本地预览构建产物
npm run new:post -- my-slug "中文标题"  # 生成带 frontmatter 的文章草稿
```

视觉改动的双视口验收（无头 Edge，无需装依赖；先 `npm run preview` 再执行）：

```bash
node scripts/verify-visual.mjs http://localhost:4321
# 14 项断言：HTTP 状态、SVG 合规（无 BOM/脚本/占位图元描述）、DOM 引用、1440/375 双视口截图
# 截图产物在 outputs/screenshots/，该目录已 gitignore，不入库
```

## 发布文章

推荐用脚手架生成，避免手写 frontmatter 出错：

```bash
npm run new:post -- rag-notes "RAG 检索优化笔记"
# 生成 src/content/posts/YYYY-MM-DD-rag-notes.md，draft 默认为 true
```

写完正文后把 frontmatter 的 `draft` 改为 `false` 即参与发布。规则：

- 文件名即 URL，slug 只能用小写字母、数字、连字符，发布后不要改名（外链会失效）
- `draft: true` 的文章不会出现在线上页面、RSS 和 sitemap 中，本地 dev 可见
- `tags` 写中文标签即可，标签页自动生成；`sourceLogs` 里的日期**必须加引号**
  （写 `['2026-12-01']` 不要写 `[2026-12-01]`，否则 YAML 会解析成日期对象导致构建失败）
- 文章配图放 `public/assets/posts/<slug>/`，frontmatter 的 `cover` 填 `/assets/posts/<slug>/xxx.svg`
- 订阅地址 `/rss.xml`，站点地图 `/sitemap-index.xml`，均自动生成无需手改


## 日常内容维护（不需要写代码）

所有档案内容在 `src/content/data/` 四个 YAML 文件里。在 GitHub 仓库网页端
打开文件点编辑（或按 `.` 键打开网页版 VS Code），改完提交，Actions 自动部署。

| 你想做的事 | 改哪个文件 | 怎么改 |
|---|---|---|
| 改名字、简介、邮箱、GitHub | `profile.yml` | 直接改字段值 |
| 新增/删除一段工作经历 | `experience.yml` | 复制一个 `- company:` 条目块，改内容；删除整块即可 |
| 新增项目记录 | `projects.yml` | 加一个条目，`id` 用英文 slug 且全站唯一，发布后不要改 |
| 作品集上架/下架 | `portfolio.yml` | 加/删条目；`projectRef` 必须等于某个项目的 `id` |
| 换简历 PDF | 上传覆盖 `public/assets/resume.pdf` | 文件名保持不变，链接就不会变；改文字内容优先编辑 `scripts/resume/gen_resume.py` 后用 Python 重新生成（reportlab，需 Windows 中文字体），不要把含手机号等敏感信息的 PDF 直接入库 |
| 换头像 | 上传正方形图片覆盖 `public/assets/avatar.jpg` | 建议 ≥256×256，文件名不变则无需改配置；想换路径才改 `profile.yml` 的 `avatar` |
| 作品集配图 | 传到 `public/assets/portfolio/<项目id>/` | YAML 里写 `/assets/portfolio/<id>/xxx.svg` |

两道安全网：字段缺失或类型错误会被 schema 拦截、引用了不存在的项目会被
`check:refs` 拦截，两种情况都会让构建失败，**线上旧版本不受影响**，
去仓库 Actions 页看报错修正后重新提交即可。

## 目录约定

- `src/pages/` 路由页面；`src/layouts/` 布局；`src/components/` 组件
- `src/content.config.ts` 五个内容集合的 zod schema（改字段结构才动它）
- `src/content/data/` 四个档案 YAML（日常维护只动这里）
- `src/content/posts/` 文章目录（Markdown，文件名即 slug）
- `src/pages/rss.xml.js` RSS 输出；sitemap 由 astro.config 的集成自动生成
- `public/` 原样拷贝的静态资源；图片放 `public/assets/`
- `scripts/check-refs.mjs` 交叉引用校验；`scripts/new-post.mjs` 文章脚手架；`scripts/resume/gen_resume.py` 脱敏简历 PDF 生成器（默认输出到 `public/assets/resume.pdf`）
- `.github/workflows/deploy.yml` 部署流水线
- `dist/`、`.astro/`、`node_modules/` 为本地产物，已 gitignore，不入库

## 路由约定（改动前必读）

作品集页面路由是 `/works/`，不是直觉上的 `/portfolio/`：本 GitHub 账号下同名项目仓库 `portfolio`（另一个 React 站点）也开启了 Pages，项目站固定挂载在 `用户名.github.io/portfolio/`，会整体遮蔽本仓库的同路径路由（2026-12-03 实测：线上 `/portfolio/` 返回对方 SPA、详情页 404，本地构建完全正常）。

- 数据集合名 `portfolio`、`src/content/data/portfolio.yml`、资源目录 `public/assets/portfolio/` 不产生页面 URL，保持原名不要改
- 新增任何一级页面前，先确认账号下没有同名仓库开启 Pages
- 若 `portfolio` 仓库改名或关停 Pages，可把 `src/pages/works/` 改回 `portfolio/` 并替换全站 5 处 `/works/` 链接；完整背景见 `docs/设计方案.md` 3.1 节

## 首次上线清单（阶段 0–1，已完成留档）

1. GitHub 创建公开仓库，仓库名为 `用户名.github.io`
2. 替换占位用户名（`astro.config.mjs` 的 site；如更换用户名再改）
3. git init / commit / remote / push
4. 仓库 Settings → Pages → Source 选择 GitHub Actions
5. Actions 绿灯后访问 `https://用户名.github.io`
