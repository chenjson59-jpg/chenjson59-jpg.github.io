# 个人博客（Astro + GitHub Pages）

静态个人博客，承载工作经历、项目经历、作品集与学习心得文章。
完整设计见 `docs/设计方案.md`，开发过程见 `docs/开发日志.md`。

## 本地开发

要求 Node.js >= 22.23.4（Astro 7 的引擎下限，建议装 22 LTS 最新版）。

```bash
npm install        # 安装依赖
npm run dev        # 本地预览 http://localhost:4321
npm run build      # 类型检查 + 生产构建，产物在 dist/
npm run preview    # 本地预览构建产物
```

## 首次上线清单（阶段 0–1）

1. 在 GitHub 创建**公开**仓库，仓库名必须为 `你的用户名.github.io`
2. 全局替换占位用户名 `your-github-username`，共两处：
   - `astro.config.mjs` 的 `site`
   - `src/consts.ts` 的 `SITE.url` 与 `SITE.github`
3. 初始化并推送：

```bash
git init
git add .
git commit -m "chore: Astro 骨架与 Pages 部署流水线（阶段1）"
git branch -M main
git remote add origin https://github.com/你的用户名/你的用户名.github.io.git
git push -u origin main
```

4. 仓库 Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**
5. 打开 Actions 页确认 Deploy 工作流成功，访问 `https://你的用户名.github.io`

## 内容维护（阶段 2 之后）

档案类内容（经历/作品集/个人资料）只改 `src/content/data/*.yml`，
在 GitHub 网页端按 `.` 键即可编辑，提交后 Actions 自动部署，无需本地环境。
字段写错会导致构建失败，线上旧版本不受影响。

## 目录约定

- `src/pages/` 路由页面；`src/layouts/` 布局；`src/components/` 组件
- `src/content/` 文章与档案数据（阶段 2 落地）
- `public/` 原样拷贝的静态资源；图片放 `public/assets/`
- `.github/workflows/` 部署流水线
