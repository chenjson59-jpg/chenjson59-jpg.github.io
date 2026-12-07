import { defineCollection } from 'astro:content';
import { z } from 'zod';
import { glob } from 'astro/loaders';

// 文章集合：Markdown/MDX。阶段 2 目录为空（.gitkeep 占位），阶段 3 开始放文章。
const posts = defineCollection({
  loader: glob({ pattern: 'posts/**/*.{md,mdx}', base: './src/content' }),
  schema: z.object({
    title: z.string(),                          // 文章标题
    description: z.string().max(160),           // 摘要，同时用于 SEO meta
    pubDate: z.coerce.date(),                   // 发布日期
    updatedDate: z.coerce.date().optional(),    // 修订日期
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),          // true 不参与生产构建
    sourceLogs: z.array(z.string()).default([]), // 溯源日志日期，如 '2026-11-28'
    topicId: z.string().optional(),             // 对应私有仓库选题 ID
    cover: z.string().optional(),               // /assets/posts/<slug>/ 下的图片
  }),
});

// 个人资料：单文件集合
const profile = defineCollection({
  loader: glob({ pattern: 'data/profile.yml', base: './src/content' }),
  schema: z.object({
    name: z.string(),
    tagline: z.string(),                        // 一句话职业定位
    bio: z.string(),                            // 个人简介，多行用 YAML 块标量，页面 pre-line 渲染
    location: z.string().optional(),
    email: z.email().optional(),
    github: z.url().optional(),
    resumeUrl: z.string().optional(),           // 简历 PDF，约定 /assets/resume.pdf
    avatar: z.string().optional(),              // 头像，约定 /assets/avatar.jpg
  }),
});

// 工作经历：简历式完整履历
const experience = defineCollection({
  loader: glob({ pattern: 'data/experience.yml', base: './src/content' }),
  schema: z.object({
    items: z.array(z.object({
      company: z.string(),
      logo: z.string().optional(),
      title: z.string(),                        // 职位
      location: z.string().optional(),
      start: z.string(),                        // 'YYYY-MM'
      end: z.string(),                          // 'YYYY-MM' 或 'present'
      current: z.boolean().default(false),
      summary: z.string(),
      highlights: z.array(z.string()),          // 业绩要点，每条一句话
      techStack: z.array(z.string()).default([]),
      url: z.url().optional(),
    }))
  }),
});

// 项目经历：所有项目的完整时间线
const projects = defineCollection({
  loader: glob({ pattern: 'data/projects.yml', base: './src/content' }),
  schema: z.object({
    items: z.array(z.object({
      id: z.string(),                           // 全局唯一 slug，如 'bid-multi-agent'
      name: z.string(),
      type: z.enum(['工作项目', '个人项目', '课程项目']),
      role: z.string(),
      start: z.string(),                        // 'YYYY-MM'
      end: z.string(),                          // 'YYYY-MM' 或 'present'
      status: z.enum(['进行中', '已完成', '已归档']),
      summary: z.string(),                      // 两句话以内概述
      details: z.array(z.string()),             // 做了什么、难点、结果
      techStack: z.array(z.string()).default([]),
      repoUrl: z.url().optional(),
      demoUrl: z.url().optional(),
      relatedPosts: z.array(z.string()).default([]), // 文章 slug 引用，阶段 3 启用
    }))
  }),
});

// 作品集：精选代表作，通过 projectRef 引用 projects，不重复基础信息
const portfolio = defineCollection({
  loader: glob({ pattern: 'data/portfolio.yml', base: './src/content' }),
  schema: z.object({
    items: z.array(z.object({
      projectRef: z.string(),                   // 必须等于 projects.yml 中某个 id
      oneLiner: z.string(),                     // 卡片上的一句话
      cover: z.string(),                        // /assets/portfolio/<ref>/ 下的图片
      gallery: z.array(z.string()).default([]),
      myContribution: z.array(z.string()),      // "我具体做了什么"，面试官最关心
      sortOrder: z.number().int().positive(),   // 数字越小越靠前
    }))
  }),
});

// 每日日志 autoWork 项目归属枚举（S7-11 / D18）：新增项目时同步此清单与 check-refs.mjs
const JOURNAL_PROJECTS = [
  '个人博客',
  '标书智能编写多角色 LLM 工作流',
  '竞品独立站调研机器人',
  'Pinterest 内容运营工作流',
] as const;

// 公开每日日志（阶段 7）：src/content/journal/YYYY-MM-DD.md，文件名即 slug。
// 红线：求职只有非负整数，禁止公司名/HR/JD 等自由文本；草稿 draft:true 不进生产构建。
const journal = defineCollection({
  loader: glob({ pattern: 'journal/**/*.md', base: './src/content' }),
  schema: z.object({
    title: z.string(),                          // 'YYYY-MM-DD 每日日志'
    pubDate: z.coerce.date(),                   // YAML 中必须写引号 '2026-12-04'
    draft: z.boolean().default(true),
    autoWork: z.array(z.object({                        // 自动区：每条工作标注所属项目（S7-11）
      project: z.enum(JOURNAL_PROJECTS),
      work: z.string().min(1),
    })).default([]),
    reading: z.array(z.object({
      name: z.string(),
      progress: z.string(),
      thought: z.string().optional(),
    })).default([]),
    leetcode: z.array(z.object({
      id: z.number().int().positive(),
      title: z.string(),
      difficulty: z.enum(['简单', '中等', '困难']),
      url: z.url(),
      submissionUrl: z.url().optional(),
    })).default([]),
    jobHunt: z.object({
      applications: z.number().int().nonnegative(),
      hrReplies: z.number().int().nonnegative(),
      interviews: z.number().int().nonnegative(),
    }).optional(),
    note: z.string().optional(),                // 一句话总结
  }),
});

export const collections = { posts, profile, experience, projects, portfolio, journal };
