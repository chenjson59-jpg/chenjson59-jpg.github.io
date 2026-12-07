// new-journal-draft.mjs —— 每日日志草稿脚手架（阶段 7，零依赖）。
// 用法：
//   node scripts/new-journal-draft.mjs [YYYY-MM-DD]   缺省=昨天
//   node scripts/new-journal-draft.mjs --catchup       补建最近 3 天（昨天起往前）缺失草稿，幂等
// 契约：
//   1. 日期必须是真实日历日 YYYY-MM-DD，非法即退出码 1
//   2. 目标文件已存在则跳过，绝不覆盖
//   3. 素材取自白名单（D4，D19 扩展）：本仓库 git log、docs/任务台账.md、docs/开发日志.md，
//      以及 configs/journal-repos.local.json 允许清单内兄弟仓库的 git log（含本机路径，不入库）；
//      写入 HTML 注释区供人工核实，不直接生成 autoWork，无痕工作不自动收录
//   4. 草稿固定 draft:true，手动字段为空数组，pubDate 带引号
import { writeFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const journalDir = join(root, 'src/content/journal');
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function fail(message) {
  console.error(`new-journal 失败：${message}`);
  process.exit(1);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// 严格校验：形态 + 真实日历日
function parseDate(input) {
  const m = input.match(DATE_RE);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== mo - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return { str: input, date };
}

function dateToLocalString(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function yesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dateToLocalString(d);
}

// autoWork 项目枚举（S7-11 / D18）：须与 content.config.ts、check-refs.mjs 保持同步（三处无共享常量）
const JOURNAL_PROJECTS = new Set([
  '个人博客',
  '标书智能编写多角色 LLM 工作流',
  '竞品独立站调研机器人',
  'Pinterest 内容运营工作流',
]);

// D19 跨仓库允许清单路径：默认 gitignored 本地文件；JOURNAL_REPOS_CONFIG 可覆盖（供测试，不碰真实配置）
const repoConfigPath =
  process.env.JOURNAL_REPOS_CONFIG || join(root, 'configs', 'journal-repos.local.json');

// 采集指定仓库当天窗口 git log（本地时区）。日期已严格校验，参数数组化避免 shell 注入。
function runGitLog(cwd, dateStr) {
  try {
    const out = execFileSync(
      'git',
      [
        'log',
        `--since=${dateStr} 00:00:00`,
        `--until=${dateStr} 23:59:59`,
        '--pretty=format:- %h %s',
      ],
      { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    return out.trim() ? out.trim().split('\n') : [];
  } catch {
    return [];
  }
}

// 本仓库 git log（D4 原有数据源）
function gitClue(dateStr) {
  return runGitLog(root, dateStr);
}

function isGitRepo(dir) {
  try {
    const out = execFileSync('git', ['-C', dir, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.trim() === 'true';
  } catch {
    return false;
  }
}

// 读取 D19 跨仓库允许清单。任何异常都降级为空清单，保证本仓库草稿流程不被阻断。
function loadRepoConfig() {
  if (!existsSync(repoConfigPath)) return [];
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(repoConfigPath, 'utf8'));
  } catch (error) {
    console.warn(`跨仓库配置解析失败，已忽略：${error.message}`);
    return [];
  }
  if (!parsed || !Array.isArray(parsed.repos)) {
    console.warn('跨仓库配置缺少 repos 数组，已忽略');
    return [];
  }
  return parsed.repos;
}

// 采集允许清单内兄弟仓库 git log，逐条做仓库可达性、枚举、红线词校验。
// 返回带 project 标记的素材行；不可达/非法项跳过并 warn，绝不抛错影响草稿生成。
function crossRepoClues(dateStr) {
  const lines = [];
  for (const entry of loadRepoConfig()) {
    const label = `跨仓库配置项 ${JSON.stringify(entry?.project ?? '?')}`;
    if (!entry || typeof entry.path !== 'string' || typeof entry.project !== 'string') {
      console.warn(`${label}：结构非法（需 {path, project} 字符串），跳过`);
      continue;
    }
    if (!JOURNAL_PROJECTS.has(entry.project)) {
      console.warn(`${label}：project 不在 schema 枚举内，跳过`);
      continue;
    }
    if (!existsSync(entry.path) || !isGitRepo(entry.path)) {
      console.warn(`${label}：路径不存在或非 git 仓库（${entry.path}），跳过`);
      continue;
    }
    const raw = runGitLog(entry.path, dateStr);
    const safe = raw.filter(isSafeClue);
    const dropped = raw.length - safe.length;
    if (dropped > 0) console.warn(`${label}：${dropped} 条提交命中红线词已过滤`);
    for (const line of safe) {
      lines.push(`  - [project=${entry.project}] ${line.replace(/^-\s*/, '')}`);
    }
  }
  return lines;
}

const CLUE_BLOCKED_PATTERNS = [
  /公司/, /有限公司/, /科大讯飞/, /数浪/, /HR姓名/, /岗位JD/, /JD细节/, /手机号/, /身份证/, /微信/,
  /邮箱/, /BOSS直聘/i, /猎聘/, /拉勾/, /实习僧/, /脉脉/,
];

function isSafeClue(line) {
  return !CLUE_BLOCKED_PATTERNS.some((pattern) => pattern.test(line));
}

function docClues(dateStr) {
  const ledgerFile = join(root, 'docs/任务台账.md');
  const devLogFile = join(root, 'docs/开发日志.md');
  const ledger = existsSync(ledgerFile)
    ? readFileSync(ledgerFile, 'utf8')
        .split(/\r?\n/)
        .filter((line) => line.startsWith('|') && line.includes(dateStr) && !line.includes('S7-'))
        .filter(isSafeClue)
        .map((line) => `- 任务台账：${line.trim()}`)
    : [];
  const devLog = existsSync(devLogFile)
    ? readFileSync(devLogFile, 'utf8')
        .split(/\r?\n/)
        .filter((line) => line.startsWith('## ') && line.includes(dateStr))
        .filter(isSafeClue)
        .map((line) => `- 开发日志：${line.replace(/^##\s*/, '').trim()}`)
    : [];
  return [...ledger, ...devLog];
}

function buildTemplate(dateStr) {
  const git = gitClue(dateStr);
  const docs = docClues(dateStr);
  const cross = crossRepoClues(dateStr);
  const clueBlock = [
    '<!--',
    '素材采集（自动生成，仅供参考；发布前人工核实，无仓库痕迹的工作不要补）：',
    ...(git.filter(isSafeClue).length ? git.filter(isSafeClue) : ['- git log：当天无安全可用提交记录']),
    ...(docs.length ? docs : ['- 任务台账/开发日志：当天无安全可用匹配条目']),
    ...(cross.length
      ? ['- 跨仓库 git log（D19 允许清单；润色 autoWork 时 project 照抄方括号内枚举值）：', ...cross]
      : []),
    '-->',
  ].join('\n');

  return `---
title: '${dateStr} 每日日志'
pubDate: '${dateStr}'
draft: true
autoWork: []
reading: []
leetcode: []
---

${clueBlock}

## 当日工作

（从上方素材挑选有仓库痕迹的事实改写进 frontmatter 的 autoWork，每条必须是对象：
  - project: 个人博客      # 只能用 schema 枚举内的项目名，禁止自造
    work: 具体做了什么      # 一句话事实，只写有仓库痕迹的工作
叙事性复盘写在本正文区）

## 手动字段填写说明

- reading：读书/课程，每项 { name, progress, thought? }
- leetcode：每项 { id(正整数), title, difficulty(简单|中等|困难), url, submissionUrl? }
- jobHunt（可选）：三个字段均为非负整数，禁止任何自由文本
- note：一句话总结（可选）
`;
}

function createOne(dateStr) {
  if (!parseDate(dateStr)) {
    fail(`非法日期 "${dateStr}"，必须是真实日历日 YYYY-MM-DD。`);
  }
  mkdirSync(journalDir, { recursive: true });
  const target = join(journalDir, `${dateStr}.md`);
  if (existsSync(target)) {
    console.log(`跳过（已存在）：src/content/journal/${dateStr}.md`);
    return false;
  }
  writeFileSync(target, buildTemplate(dateStr), 'utf8');
  console.log(`已生成草稿：src/content/journal/${dateStr}.md（draft:true，需人工确认后改 draft:false 发布）`);
  return true;
}

const args = process.argv.slice(2);
if (args.includes('--catchup')) {
  // 最近 3 天：昨天、前天、大前天（今天尚未结束，不自动建）
  const dates = [];
  for (let back = 1; back <= 3; back += 1) {
    const d = new Date();
    d.setDate(d.getDate() - back);
    dates.push(dateToLocalString(d));
  }
  let created = 0;
  for (const ds of dates) {
    if (createOne(ds)) created += 1;
  }
  console.log(`catchup 完成：扫描 ${dates.length} 天，新建 ${created} 篇，其余已存在或跳过。`);
} else {
  const dateStr = args[0] ?? yesterdayStr();
  createOne(dateStr);
}
