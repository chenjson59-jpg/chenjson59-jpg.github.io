// check-journal-safety.mjs —— 每日日志发布前安全闸门（阶段 7，零新增依赖）。
// 只检查 publish-journal.bat 已暂存的 journal 文件；防止 draft、个人敏感信息和求职自由文本误入公开仓库。
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const staged = execFileSync(
  'git',
  ['diff', '--cached', '--name-only', '--diff-filter=AM', '--', 'src/content/journal'],
  { cwd: root, encoding: 'utf8' },
)
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean);

const fail = (messages) => {
  console.error('journal 安全扫描失败，已阻断发布：');
  for (const message of messages) console.error(`  - ${message}`);
  console.error('请修复后重新运行发布脚本；本次不会提交。');
  process.exit(1);
};

if (staged.length === 0) {
  fail(['暂存区没有 src/content/journal/ 下的新增/修改 Markdown 文件。']);
}
if (staged.length > 1) {
  fail(['一次只允许发布一篇日志，当前暂存了多篇：', ...staged.map((f) => `  - ${f}`)]);
}

const relPath = staged[0].replaceAll('\\\\', '/');
const file = join(root, relPath);
const slug = basename(file, '.md');
if (!/^\d{4}-\d{2}-\d{2}$/.test(slug)) {
  fail([`文件名必须是 YYYY-MM-DD.md，当前为 ${basename(file)}`]);
}

const raw = readFileSync(file, 'utf8');
const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
if (!fmMatch) fail([`${relPath} 缺少 YAML frontmatter`]);

let data;
try {
  data = parse(fmMatch[1]);
} catch (error) {
  fail([`${relPath} frontmatter YAML 解析失败：${error.message}`]);
}
if (!data || typeof data !== 'object') fail([`${relPath} frontmatter 结构非法`]);

const errors = [];
if (data.draft !== false) {
  errors.push(`${relPath} 仍为 draft:true（或缺少 draft:false），人工确认前禁止发布。`);
}
if (data.pubDate !== slug) {
  errors.push(`${relPath} pubDate 必须等于文件名日期 "${slug}"。`);
}

// 不回显具体手机号/证件号，避免把敏感值再次写进终端日志。
const patterns = [
  ['中国大陆手机号', /(?<!\d)1[3-9]\d{9}(?!\d)/],
  ['身份证号', /(?<!\d)\d{17}[0-9Xx](?!\d)/],
  ['邮箱地址', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
];
for (const [label, pattern] of patterns) {
  if (pattern.test(raw)) errors.push(`${relPath} 命中敏感信息规则：${label}`);
}

const blockedKeywords = [
  '手机号', '身份证', '护照', '银行卡', '电话号码', '微信', 'QQ号', '邮箱',
  '公司', '有限公司', '有限责任公司', 'HR姓名', '联系人', '内部系统',
  'BOSS直聘', '猎聘', '拉勾', '实习僧', '脉脉', '岗位JD', 'JD细节',
];
const lowerRaw = raw.toLowerCase();
for (const keyword of blockedKeywords) {
  if (lowerRaw.includes(keyword.toLowerCase())) {
    errors.push(`${relPath} 命中关键词黑名单：${keyword}`);
  }
}

if (errors.length > 0) fail(errors);
console.log(`journal 安全扫描通过：${relPath} 可发布。`);
