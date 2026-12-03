---
title: "这是一篇不应上线的草稿"
description: "阶段 3 草稿过滤机制的测试夹具，draft 为 true 时不应出现在生产构建、列表页和 RSS 中。"
pubDate: 2026-12-03
tags: [测试]
draft: true
sourceLogs: []
---

## 草稿的用途

这篇文章是测试夹具，用来验证 `draft: true` 的文章在生产构建中被正确过滤：

- 不出现在 `/posts/` 列表页
- 不生成可访问的详情页
- 不进入 RSS feed
- 不进入 sitemap

如果你能在正式网站上访问到这个页面，说明草稿过滤机制失效了。
