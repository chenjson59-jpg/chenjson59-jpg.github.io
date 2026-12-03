// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 个人主页仓库（user site）部署在域名根路径，base 保持默认 '/'
// sitemap 集成依赖 site 字段生成绝对地址，产物为 /sitemap-index.xml
export default defineConfig({
  site: 'https://chenjson59-jpg.github.io',
  integrations: [sitemap()],
});
