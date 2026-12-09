import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// 文档：https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Markdown Capture',
    description: '捕获当前页面，自动识别 text/markdown 并渲染为 Markdown 视图。',
    permissions: ['tabs', 'storage'],
    host_permissions: ['<all_urls>'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
