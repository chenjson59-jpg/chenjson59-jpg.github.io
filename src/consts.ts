// 站点常量集中管理。
// 日常维护内容请改 src/content/data/*.yml（阶段 2 落地），本文件只在结构性变更时修改。
export const SITE = {
  name: '你的名字',
  title: '你的名字的个人博客',
  description: '工作经历、项目作品集与学习心得',
  url: 'https://chenjson59-jpg.github.io',
  github: 'https://github.com/chenjson59-jpg',
  resumeUrl: '/assets/resume.pdf',
} as const;

// 顶部导航顺序见设计方案 3.2；简历按钮在导航右侧单独渲染
export const NAV_ITEMS = [
  { label: '首页', href: '/' },
  { label: '项目经历', href: '/projects/' },
  { label: '作品集', href: '/portfolio/' },
  { label: '工作经历', href: '/experience/' },
  { label: '文章', href: '/posts/' },
] as const;

// 统计隔离层配置（设计方案第 9 节）。换厂商只改本文件 + Analytics.astro
export const ANALYTICS = {
  provider: 'ga',
  // TODO(阶段4): 申请 GA 后替换为真实 Measurement ID；占位值期间组件不输出任何脚本
  gaMeasurementId: 'G-XXXXXXXXXX',
} as const;
