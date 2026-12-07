// verify-visual.mjs — 双视口视觉验收（无新依赖，Node 原生 + Edge headless + CDP）
// 用法：node scripts/verify-visual.mjs <preview-base-url>
// 检查：HTTP 状态、渲染后 DOM 标记、favicon/gallery/封面引用、SVG 静态合规、
//       封面体积上限（单图 <300KB）、journal 几何/样式断言、双视口截图
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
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
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 作品集 slug 与封面路径的唯一清单，新增作品时在这里登记即可联动全部断言
const WORKS = [
  { slug: 'bid-multi-agent', cover: '/assets/portfolio/bid-multi-agent/cover.svg' },
  { slug: 'competitor-research-bot', cover: '/assets/portfolio/competitor-research-bot/cover.svg' },
  { slug: 'pinterest-content-workflow', cover: '/assets/portfolio/pinterest-content-workflow/cover.svg' },
];
const MAX_COVER_BYTES = 300 * 1024; // 台账 S6-02 验收：单图 <300KB

// 1. HTTP 状态 + content-type
const routes = [
  ['/', 'text/html'],
  ['/works/', 'text/html'],
  ...WORKS.flatMap((w) => [[`/works/${w.slug}/`, 'text/html'], [w.cover, 'image/svg+xml']]),
  ['/favicon.svg', 'image/svg+xml'],
  ['/assets/portfolio/bid-multi-agent/gallery-1.svg', 'image/svg+xml'],
  ['/journal/', 'text/html'],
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
for (const w of WORKS) {
  const rel = `public${w.cover}`;
  auditSvg(rel, { viewBox: '0 0 800 450', aria: true });
  if (existsSync(join(root, rel))) {
    const size = statSync(join(root, rel)).size;
    check(`封面体积 ${rel}`, size > 0 && size < MAX_COVER_BYTES, `${size} 字节（上限 ${MAX_COVER_BYTES}）`);
  }
}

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
const worksDom = dumpDom(base + '/works/');
const bidDetailDom = dumpDom(base + '/works/bid-multi-agent/');
check('首页 DOM 含 favicon link', homeDom.includes('rel="icon"') && homeDom.includes('/favicon.svg'));
check('首页头像仍在', homeDom.includes('/assets/avatar.jpg'));
check('首页精选作品 3 张封面齐全', WORKS.every((w) => homeDom.includes(w.cover)));
check('作品集列表卡片数 = 3', (worksDom.match(/class="pf-card"/g) ?? []).length === WORKS.length);
check('作品集列表 3 张封面齐全', WORKS.every((w) => worksDom.includes(w.cover)));
for (const w of WORKS) {
  const dom = dumpDom(base + `/works/${w.slug}/`);
  check(`详情页 ${w.slug} 含封面`, dom.includes(w.cover));
  check(`详情页 ${w.slug} 无占位文案`, !dom.includes('占位'));
}
check('bid 详情 DOM 含 gallery 图', bidDetailDom.includes('gallery-1.svg'));

// 3.5 journal 日志板块（自适应：从列表页发现实际详情链接，空集合也能跑）
const journalListDom = dumpDom(base + '/journal/');
check('日志列表 DOM 含导航项「日志」', journalListDom.includes('href="/journal/"'));
const journalLinks = [...new Set([...journalListDom.matchAll(/href="(\/journal\/\d{4}-\d{2}-\d{2}\/?)"/g)].map((m) => m[1]))];
if (journalLinks.length === 0) {
  check('日志空集合显示占位文案', journalListDom.includes('journal-empty'));
} else {
  check('日志列表按月分组', journalListDom.includes('journal-month-title'));
  check('日志列表 DOM 含项目徽章 journal-project', journalListDom.includes('journal-project'));
  for (const link of journalLinks) {
    const dom = dumpDom(base + link);
    check(`日志详情 ${link} 含 journal-day`, dom.includes('journal-day'));
    check(`日志详情 ${link} 含面包屑`, dom.includes('href="/journal/"'));
    check(`日志详情 ${link} 含项目徽章与项目名`, dom.includes('journal-project') && dom.includes('个人博客'));
  }
}

// 3.6 journal 双视口几何/样式断言：通过 CDP 读取真实布局，不做截图语义猜测。
function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function launchCdp() {
  const port = await getFreePort();
  const child = spawn(
    EDGE,
    [
      '--headless=new', '--disable-gpu', '--no-sandbox',
      `--remote-debugging-port=${port}`, '--remote-allow-origins=*', 'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let target = null;
  for (let i = 0; i < 40 && !target; i += 1) {
    try {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
      target = list.find((page) => page.type === 'page' && page.webSocketDebuggerUrl);
    } catch {
      await sleep(250);
    }
  }
  if (!target) {
    child.kill();
    throw new Error('Edge CDP 启动超时');
  }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');

  async function navigate(path, width, height) {
    await send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: width < 500,
    });
    await send('Page.navigate', { url: base + path });
    for (let i = 0; i < 40; i += 1) {
      const ready = await evaluate('document.readyState');
      const hasContent = await evaluate('Boolean(document.querySelector(".page-title") || document.querySelector(".journal-day"))');
      if (ready !== 'loading' && hasContent) return;
      await sleep(250);
    }
    throw new Error(`页面加载超时：${path} @ ${width}x${height}`);
  }

  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(JSON.stringify(result.exceptionDetails));
    }
    return result.result.value;
  }

  return {
    navigate,
    evaluate,
    async close() {
      ws.close();
      child.kill();
      await new Promise((resolve) => child.once('exit', resolve));
    },
  };
}

const journalMetricsExpression = `(() => {
  const box = (selector) => {
    const el = document.querySelector(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
  };
  const style = (selector, prop) => {
    const el = document.querySelector(selector);
    return el ? getComputedStyle(el).getPropertyValue(prop) : null;
  };
  const visible = (b) => Boolean(b && b.width > 0 && b.height > 0);
  return {
    viewport: { width: innerWidth, height: innerHeight },
    overflow: document.documentElement.scrollWidth - innerWidth,
    title: box('.page-title'),
    nav: [...document.querySelectorAll('.nav-links a')].find((a) => a.textContent.trim() === '日志')?.getBoundingClientRect().toJSON() ?? null,
    month: box('.journal-month-title'),
    card: box('.journal-day'),
    empty: box('.journal-empty'),
    breadcrumb: box('.breadcrumb'),
    detailTitle: box('.journal-title'),
    pill: box('.lc-pill'),
    pillBg: style('.lc-pill', 'background-color'),
    jobStat: box('.jobhunt-stat'),
    cardRadius: style('.journal-day', 'border-radius'),
    project: box('.journal-project'),
    projectBg: style('.journal-project', 'background-color'),
    projectCount: document.querySelectorAll('.journal-project').length,
  };
})()`;

const visible = (box) => Boolean(box && box.width > 0 && box.height > 0);

const cdp = await launchCdp();
try {
  for (const [width, height] of [[1440, 1000], [375, 800]]) {
    await cdp.navigate('/journal/', width, height);
    const metrics = await cdp.evaluate(journalMetricsExpression);
    const coreOk =
      metrics.viewport.width === width &&
      metrics.viewport.height === height &&
      metrics.overflow <= 2 &&
      visible(metrics.title) &&
      visible(metrics.nav) &&
      metrics.nav.right <= width + 2;
    const stateOk = journalLinks.length === 0 ? visible(metrics.empty) : visible(metrics.card) && visible(metrics.month);
    check(
      `journal 列表几何 ${width}x${height} 无横向溢出且状态块可见`,
      coreOk && stateOk,
      `overflow=${metrics.overflow}, card=${JSON.stringify(metrics.card)}, empty=${JSON.stringify(metrics.empty)}`,
    );
    if (journalLinks.length > 0) {
      check(
        `journal 卡片样式 ${width}x${height} 宽度在视口内且圆角生效`,
        metrics.card.right <= width + 2 && metrics.card.x >= 0 && metrics.cardRadius === '12px',
        `radius=${metrics.cardRadius}, right=${metrics.card.right}`,
      );
      check(
        `journal 列表项目徽章 ${width}x${height} 可见且在视口内、有背景色`,
        metrics.projectCount > 0 &&
          visible(metrics.project) &&
          metrics.project.right <= width + 2 &&
          Boolean(metrics.projectBg) &&
          metrics.projectBg !== 'rgba(0, 0, 0, 0)',
        `count=${metrics.projectCount}, box=${JSON.stringify(metrics.project)}, bg=${metrics.projectBg}`,
      );
    }
  }

  if (journalLinks.length > 0) {
    const detailPath = journalLinks[0];
    for (const [width, height] of [[1440, 1000], [375, 800]]) {
      await cdp.navigate(detailPath, width, height);
      const metrics = await cdp.evaluate(journalMetricsExpression);
        check(
        `journal 详情几何 ${width}x${height} 面包屑/标题/正文可见且无横向溢出`,
        metrics.viewport.width === width &&
          metrics.overflow <= 2 &&
          visible(metrics.breadcrumb) &&
          visible(metrics.detailTitle) &&
          visible(metrics.card),
        `overflow=${metrics.overflow}, breadcrumb=${JSON.stringify(metrics.breadcrumb)}`,
      );
      if (metrics.pill) {
        check(
          `journal 力扣 pill 样式 ${width}x${height} 有背景色`,
          visible(metrics.pill) && Boolean(metrics.pillBg) && metrics.pillBg !== 'rgba(0, 0, 0, 0)',
          `bg=${metrics.pillBg}`,
        );
      }
      if (metrics.jobStat) check(`journal 求职统计块 ${width}x${height} 可见`, visible(metrics.jobStat));
      check(
        `journal 详情项目徽章 ${width}x${height} 可见且在视口内、有背景色`,
        metrics.projectCount > 0 &&
          visible(metrics.project) &&
          metrics.project.right <= width + 2 &&
          Boolean(metrics.projectBg) &&
          metrics.projectBg !== 'rgba(0, 0, 0, 0)',
        `count=${metrics.projectCount}, box=${JSON.stringify(metrics.project)}, bg=${metrics.projectBg}`,
      );
    }
  }
} finally {
  await cdp.close();
}

// 4. 双视口截图
const viewports = [
  ['desktop', '1440,1000'],
  ['mobile', '375,800'],
];
const shots = [
  ['home-desktop', '1440,1000', '/'],
  ['home-mobile', '375,800', '/'],
  ['works-list-desktop', '1440,1000', '/works/'],
  ['works-list-mobile', '375,800', '/works/'],
  ['works-detail-desktop', '1440,1000', '/works/bid-multi-agent/'],
  ['works-detail-mobile', '375,800', '/works/bid-multi-agent/'],
  ['journal-list-desktop', '1440,1000', '/journal/'],
  ['journal-list-mobile', '375,800', '/journal/'],
];
// 有公开日志时追加首个详情页双视口截图
if (journalLinks.length > 0) {
  const first = journalLinks[0];
  shots.push(['journal-detail-desktop', '1440,1000', first]);
  shots.push(['journal-detail-mobile', '375,800', first]);
}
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
