// new-post.mjs — 文章脚手架，生成带完整 frontmatter 的草稿模板。
// 用法：npm run new:post -- <english-slug> "中文标题"
// 契约：
//   1. 两个参数缺一即报错退出（码 1）并打印用法
//   2. slug 只允许小写字母、数字、连字符，防止中文文件名进入 URL
//   3. 目标文件已存在则报错，绝不覆盖
//   4. 生成 src/content/posts/YYYY-MM-DD-<slug>.md，draft 必须为 true
//   5. sourceLogs 的日期显式加引号，规避 YAML 把日期解析成 Date 对象的陷阱
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [slug, ...titleParts] = process.argv.slice(2);
const title = titleParts.join(' ');

function fail(message) {
  console.error(`new-post 失败：${message}`);
  console.error('用法：npm run new:post -- <english-slug> "中文标题"');
  console.error('示例：npm run new:post -- rag-notes "RAG 检索优化笔记"');
  process.exit(1);
}

if (!slug || !title) fail('缺少参数，需要 slug 和标题两个参数。');
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  fail('slug 只能包含小写字母、数字和连字符，且不能以连字符开头或结尾。');
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const fileName = `${dateStr}-${slug}.md`;
const postsDir = join(root, 'src/content/posts');
const target = join(postsDir, fileName);

if (existsSync(target)) fail(`文件已存在：src/content/posts/${fileName}，换一个 slug 或手动改名。`);

const template = `---
title: "${title.replace(/"/g, '\\"')}"
description: "请补充 160 字以内的摘要，同时用于 SEO。"
pubDate: ${dateStr}
tags: []
draft: true
sourceLogs: []
---

## 背景

在这里写这篇文章要解决的问题。

## 正文

从每日日志中提炼的事实与过程放在这里。日志里没有的技术细节不要编造，
需要补充的背景知识先标注【待作者核实：……】，发布前逐条处理。

## 复盘与结论

可复用的经验和结论。
`;

mkdirSync(postsDir, { recursive: true });
writeFileSync(target, template, 'utf8');
console.log(`已生成草稿：src/content/posts/${fileName}`);
console.log('下一步：补全正文后把 frontmatter 的 draft 改为 false 即可发布。');
