// check-refs.mjs — 档案数据交叉引用校验，在 astro build 前执行（本地与 CI 都会跑）。
// 职责：
//   1. projects.yml 的 id 非空且唯一
//   2. portfolio.yml 每个 projectRef 能在 projects.yml 的 id 中找到
//   3. projects.yml 的 relatedPosts 指向的文章文件真实存在（posts 目录为空时只允许空数组）
// 任一失败：打印具体字段路径并以非零码退出，阻止部署。
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src/content/data');
const postsDir = join(root, 'src/content/posts');

const errors = [];
const readYaml = (name) => parse(readFileSync(join(dataDir, name), 'utf8'));

const projects = readYaml('projects.yml');
const portfolio = readYaml('portfolio.yml');
const projectItems = projects.items ?? [];
const portfolioItems = portfolio.items ?? [];

// 1. projects.id 非空且唯一
const ids = new Set();
for (const [i, p] of projectItems.entries()) {
  if (!p.id) {
    errors.push(`projects.yml items[${i}]: 缺少 id`);
    continue;
  }
  if (ids.has(p.id)) errors.push(`projects.yml: 项目 id 重复 -> "${p.id}"`);
  ids.add(p.id);
}

// 2. portfolio.projectRef 引用完整性
for (const [i, item] of portfolioItems.entries()) {
  const where = `portfolio.yml items[${i}]`;
  if (!item.projectRef) {
    errors.push(`${where}: 缺少 projectRef`);
    continue;
  }
  if (!ids.has(item.projectRef)) {
    errors.push(`${where}: projectRef="${item.projectRef}" 在 projects.yml 中找不到对应 id`);
  }
}

// 3. relatedPosts 引用的文章文件必须存在
const postSlugs = existsSync(postsDir)
  ? readdirSync(postsDir)
      .filter((f) => /\.(md|mdx)$/.test(f))
      .map((f) => f.replace(/\.(md|mdx)$/, ''))
  : [];
for (const [i, p] of projectItems.entries()) {
  for (const slug of p.relatedPosts ?? []) {
    if (!postSlugs.includes(slug)) {
      errors.push(
        `projects.yml items[${i}] (id=${p.id ?? '?'}): relatedPosts 引用的文章不存在 -> "${slug}"`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error(`check-refs 失败，共 ${errors.length} 个问题：`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `check-refs 通过：${ids.size} 个项目、${portfolioItems.length} 个作品集条目、${postSlugs.length} 篇文章，引用全部有效`,
);
