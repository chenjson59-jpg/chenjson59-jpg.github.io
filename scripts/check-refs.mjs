// check-refs.mjs — 档案数据交叉引用校验，在 astro build 前执行（本地与 CI 都会跑）。
// 职责：
//   1. projects.yml 的 id 非空且唯一
//   2. portfolio.yml 每个 projectRef 能在 projects.yml 的 id 中找到
//   3. projects.yml 的 relatedPosts 指向的文章文件真实存在（posts 目录为空时只允许空数组）
//   4. journal 文件名、frontmatter、枚举、URL 与阶段 7 红线字段校验
// 任一失败：打印具体字段路径并以非零码退出，阻止部署。
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src/content/data');
const postsDir = join(root, 'src/content/posts');
const journalDir = join(root, 'src/content/journal');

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

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const JOURNAL_KEYS = new Set(['title', 'pubDate', 'draft', 'autoWork', 'reading', 'leetcode', 'jobHunt', 'note']);
const READING_KEYS = new Set(['name', 'progress', 'thought']);
const LEETCODE_KEYS = new Set(['id', 'title', 'difficulty', 'url', 'submissionUrl']);
const JOB_HUNT_KEYS = new Set(['applications', 'hrReplies', 'interviews']);
const DIFFICULTIES = ['简单', '中等', '困难'];
// autoWork 项目归属（S7-11 / D18）：与 content.config.ts 的 JOURNAL_PROJECTS 枚举保持同步
const JOURNAL_PROJECTS = new Set([
  '个人博客',
  '标书智能编写多角色 LLM 工作流',
  '竞品独立站调研机器人',
  'Pinterest 内容运营工作流',
]);
const AUTOWORK_KEYS = new Set(['project', 'work']);

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function httpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function rejectUnknownKeys(where, obj, allowed) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) errors.push(`${where}: 出现未允许字段 "${key}"（阶段 7 schema 不得自由扩字段）`);
  }
}

// 4. journal 每日日志校验（阶段 7）：文件名即 slug，必须是真实日历日期 YYYY-MM-DD；
//    frontmatter 必填字段、leetcode 枚举与 URL、jobHunt 非负整数在此做构建前精确拦截。
const journalFiles = existsSync(journalDir)
  ? readdirSync(journalDir).filter((f) => f.endsWith('.md'))
  : [];
const seenDates = new Set();

for (const file of journalFiles) {
  const where = `journal/${file}`;
  const slug = file.replace(/\.md$/, '');
  const m = slug.match(DATE_RE);
  if (!m) {
    errors.push(`${where}: 文件名必须是 YYYY-MM-DD.md（真实日历日期），当前 -> "${file}"`);
    continue;
  }

  const [, y, mo, d] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  const isRealDate =
    date.getFullYear() === Number(y) &&
    date.getMonth() === Number(mo) - 1 &&
    date.getDate() === Number(d);
  if (!isRealDate) {
    errors.push(`${where}: 日期不是合法日历日 -> "${slug}"`);
    continue;
  }
  if (seenDates.has(slug)) errors.push(`${where}: 日期 slug 重复 -> "${slug}"`);
  seenDates.add(slug);

  const raw = readFileSync(join(journalDir, file), 'utf8');
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) {
    errors.push(`${where}: 缺少 YAML frontmatter（--- 包裹块）`);
    continue;
  }

  let data;
  try {
    data = parse(fmMatch[1]);
  } catch (e) {
    errors.push(`${where}: frontmatter YAML 解析失败 -> ${e.message}`);
    continue;
  }
  if (!isPlainObject(data)) {
    errors.push(`${where}: frontmatter 为空或结构非法`);
    continue;
  }
  rejectUnknownKeys(`${where} frontmatter`, data, JOURNAL_KEYS);

  if (!nonEmptyString(data.title)) {
    errors.push(`${where}: 缺少非空 title`);
  } else if (data.title !== `${slug} 每日日志`) {
    errors.push(`${where}: title 必须等于 "${slug} 每日日志"，当前 -> "${data.title}"`);
  }

  const pubDateLine = fmMatch[1].match(/^pubDate:\s*(.*)$/m);
  if (data.pubDate === undefined || data.pubDate === null || !pubDateLine) {
    errors.push(`${where}: 缺少 pubDate（YAML 中需加引号 '${slug}'）`);
  } else if (!/^['"].*['"]$/.test(pubDateLine[1].trim())) {
    errors.push(`${where}: pubDate 必须写成带引号的字符串 '${slug}'，不要裸写日期`);
  } else if (data.pubDate !== slug) {
    errors.push(`${where}: pubDate(${data.pubDate}) 与文件名日期(${slug})不一致`);
  }

  if (data.draft !== undefined && typeof data.draft !== 'boolean') {
    errors.push(`${where}: draft 必须是布尔值`);
  }

  if (data.autoWork !== undefined) {
    if (!Array.isArray(data.autoWork)) {
      errors.push(`${where}: autoWork 必须是 {project, work} 对象数组`);
    } else {
      data.autoWork.forEach((item, i) => {
        const at = `${where} autoWork[${i}]`;
        if (!isPlainObject(item)) {
          errors.push(`${at}: 必须是 {project, work} 对象，不接受裸字符串`);
          return;
        }
        rejectUnknownKeys(at, item, AUTOWORK_KEYS);
        if (!nonEmptyString(item.project) || !JOURNAL_PROJECTS.has(item.project)) {
          errors.push(`${at}: project 不在允许清单内 -> ${JSON.stringify(item.project)}`);
        }
        if (!nonEmptyString(item.work)) errors.push(`${at}: work 必须是非空字符串`);
      });
    }
  }

  if (data.reading !== undefined) {
    if (!Array.isArray(data.reading)) {
      errors.push(`${where}: reading 必须是对象数组`);
    } else {
      data.reading.forEach((item, i) => {
        const at = `${where} reading[${i}]`;
        if (!isPlainObject(item)) {
          errors.push(`${at}: 必须是对象`);
          return;
        }
        rejectUnknownKeys(at, item, READING_KEYS);
        if (!nonEmptyString(item.name)) errors.push(`${at}: 缺少非空 name`);
        if (!nonEmptyString(item.progress)) errors.push(`${at}: 缺少非空 progress`);
        if (item.thought !== undefined && typeof item.thought !== 'string') {
          errors.push(`${at}: thought 必须是字符串`);
        }
      });
    }
  }

  if (data.leetcode !== undefined) {
    if (!Array.isArray(data.leetcode)) {
      errors.push(`${where}: leetcode 必须是对象数组`);
    } else {
      data.leetcode.forEach((item, i) => {
        const at = `${where} leetcode[${i}]`;
        if (!isPlainObject(item)) {
          errors.push(`${at}: 必须是对象`);
          return;
        }
        rejectUnknownKeys(at, item, LEETCODE_KEYS);
        if (!Number.isInteger(item.id) || item.id <= 0) errors.push(`${at}: id 必须是正整数`);
        if (!nonEmptyString(item.title)) errors.push(`${at}: 缺少非空 title`);
        if (!DIFFICULTIES.includes(item.difficulty)) {
          errors.push(`${at}: difficulty 非法 -> "${item.difficulty}"（允许 简单/中等/困难）`);
        }
        if (!httpUrl(item.url)) errors.push(`${at}: url 必须是 http(s) 链接 -> "${item.url}"`);
        if (item.submissionUrl !== undefined && !httpUrl(item.submissionUrl)) {
          errors.push(`${at}: submissionUrl 必须是 http(s) 链接 -> "${item.submissionUrl}"`);
        }
      });
    }
  }

  if (data.jobHunt !== undefined) {
    if (!isPlainObject(data.jobHunt)) {
      errors.push(`${where}: jobHunt 必须是对象，或整段省略`);
    } else {
      rejectUnknownKeys(`${where} jobHunt`, data.jobHunt, JOB_HUNT_KEYS);
      for (const key of JOB_HUNT_KEYS) {
        const v = data.jobHunt[key];
        if (!Number.isInteger(v) || v < 0) {
          errors.push(`${where}: jobHunt.${key} 必须是非负整数 -> "${v}"`);
        }
      }
    }
  }

  if (data.note !== undefined && typeof data.note !== 'string') {
    errors.push(`${where}: note 必须是字符串`);
  }
}

if (errors.length > 0) {
  console.error(`check-refs 失败，共 ${errors.length} 个问题：`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `check-refs 通过：${ids.size} 个项目、${portfolioItems.length} 个作品集条目、${postSlugs.length} 篇文章、${journalFiles.length} 篇日志，引用全部有效`,
);
