import { copyFileSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';
// GitHub Pages can't route a single-page site, so the page is also saved under its fixed paths, and as 404.html for /r/12.
const pages = { name: 'pages', apply: 'build', closeBundle() {
  copyFileSync('dist/index.html', 'dist/404.html');
  for (const p of ['app', 'privacy', 'deploy', 'r/sample', 'c/sample']) { mkdirSync(`dist/${p}`, { recursive: true }); copyFileSync('dist/index.html', `dist/${p}/index.html`); }
} };
export default defineConfig({ base: process.env.BASE ?? '/', plugins: [pages], build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
