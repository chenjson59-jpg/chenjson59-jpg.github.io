// 站点结构性常量。展示性内容（名字、简介、社交链接、简历地址）统一在
// src/content/data/profile.yml 维护，本文件只放导航与统计这类"结构配置"。
export const NAV_ITEMS = [
  { label: '首页', href: '/' },
  { label: '项目经历', href: '/projects/' },
  { label: '作品集', href: '/works/' },
  { label: '工作经历', href: '/experience/' },
  { label: '文章', href: '/posts/' },
  { label: '日志', href: '/journal/' },
] as const;

// 统计隔离层配置（设计方案第 9 节）。换厂商只改本文件 + Analytics.astro
export const ANALYTICS = {
  provider: 'ga',
  // 真实 GA4 Measurement ID（2026-12-05 接入 S4-02）；ID 为公网可见标识非密钥，组件仅在生产构建输出脚本
  gaMeasurementId: 'G-6X3RF04BF3',
} as const;
