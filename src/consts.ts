// 站点结构性常量。展示性内容（名字、简介、社交链接、简历地址）统一在
// src/content/data/profile.yml 维护，本文件只放导航与统计这类"结构配置"。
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
