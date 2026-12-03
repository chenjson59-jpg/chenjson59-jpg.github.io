// verify-visual.mjs — 双视口视觉验收（无新依赖，Node 原生 + Edge headless）
// 用法：node scripts/verify-visual.mjs <preview-base-url>
// 检查：HTTP 状态、渲染后 DOM 标记、favicon/gallery 引用、SVG 静态合规、双视口截图
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.argv[2];
if (!base) {
  console.error('用法：node scripts/verify-visual.mjs <base-url>');
  process.exit(1);
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'outputs', 'screenshots');
mkdirSync(outDir, { recursive: true });

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

// 1. HTTP 状态 + content-type
const routes = [
  ['/', 'text/html'],
  ['/works/bid-multi-agent/', 'text/html'],
  ['/favicon.svg', 'image/svg+xml'],
  ['/assets/portfolio/bid-multi-agent/gallery-1.svg', 'image/svg+xml'],
];
for (const [path, wantType] of routes) {
  try {
    const r = await fetch(base + path);
    const ct = r.headers.get('content-type') ?? '';
    check(`HTTP ${path}`, r.status === 200 && ct.includes(wantType), `${r.status} ${ct}`);
  } catch (e) {
    check(`HTTP ${path}`, false, String(e.message));
  }
}

// 2. SVG 静态合规检查
function auditSvg(relPath, rules) {
  const abs = join(root, relPath);
  if (!existsSync(abs)) return check(`SVG ${relPath}`, false, '文件不存在');
  const bytes = readFileSync(abs);
  const noBom = !(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf);
  const s = bytes.toString('utf8');
  const xmlProlog = s.trimStart().startsWith('<svg');
  const forbidden = ['<script', 'placeholder', '占位图', '截图位', 'href="http', 'xlink:href="http'];
  const hits = forbidden.filter((w) => s.toLowerCase().includes(w.toLowerCase()));
  const viewbox = rules.viewBox ? s.includes(`viewBox="${rules.viewBox}"`) : true;
  const aria = rules.aria ? s.includes('aria-label=') : true;
  check(
    `SVG ${relPath} 合规`,
    noBom && xmlProlog && hits.length === 0 && viewbox && aria,
    `BOM=${!noBom} 违禁词=[${hits.join(',')}] viewBox=${viewbox} aria=${aria}`,
  );
}
auditSvg('public/favicon.svg', { viewBox: '0 0 64 64', aria: true });
auditSvg('public/assets/portfolio/bid-multi-agent/gallery-1.svg', { viewBox: '0 0 800 450', aria: true });

// 3. 渲染后 DOM 断言（Edge dump-dom）
function dumpDom(url) {
  const r = spawnSync(
    EDGE,
    ['--headless=new', '--disable-gpu', '--no-sandbox', '--dump-dom', url],
    { encoding: 'utf8', timeout: 30000 },
  );
  return r.stdout ?? '';
}
const homeDom = dumpDom(base + '/');
const detailDom = dumpDom(base + '/works/bid-multi-agent/');
check('首页 DOM 含 favicon link', homeDom.includes('rel="icon"') && homeDom.includes('/favicon.svg'));
check('作品详情 DOM 含 gallery 图', detailDom.includes('gallery-1.svg'));
check('作品详情无占位文案', !detailDom.includes('占位'));
check('首页头像仍在', homeDom.includes('/assets/avatar.jpg'));

// 4. 双视口截图
const viewports = [
  ['desktop', '1440,1000'],
  ['mobile', '375,800'],
];
const shots = [
  ['home-desktop', '1440,1000', '/'],
  ['home-mobile', '375,800', '/'],
  ['works-detail-desktop', '1440,1000', '/works/bid-multi-agent/'],
  ['works-detail-mobile', '375,800', '/works/bid-multi-agent/'],
];
for (const [name, size, path] of shots) {
  const file = join(outDir, `${name}.png`);
  const r = spawnSync(
    EDGE,
    ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
      `--window-size=${size}`, `--screenshot=${file}`, base + path],
    { encoding: 'utf8', timeout: 30000 },
  );
  check(`截图 ${name}`, existsSync(file) && r.status === 0, viewports.find((v) => v[0] === name.replace(/-(desktop|mobile)$/, ''))?.[1] ?? size);
}

// 输出汇总
let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
}
console.log(`\n${results.length - failed}/${results.length} 通过，截图目录：${outDir}`);
process.exit(failed === 0 ? 0 : 1);