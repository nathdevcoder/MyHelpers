import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'MyHelpers',
  description: 'Small, typed DOM helpers for Shopify themes and plain sites.',
  // GitHub Pages serves the repo at /MyHelpers/. Change to '/' for a custom domain.
  base: '/MyHelpers/',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', href: '/MyHelpers/favicon.ico', sizes: '32x32' }],
    ['link', { rel: 'icon', href: '/MyHelpers/favicon.svg', type: 'image/svg+xml' }],
    ['link', { rel: 'apple-touch-icon', href: '/MyHelpers/apple-touch-icon.png' }],
  ],
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'API', link: '/api/listener' },
      { text: 'Demo store', link: '/examples/store' },
    ],
    sidebar: [
      { text: 'Guide', items: [{ text: 'Getting started', link: '/guide/getting-started' }] },
      { text: 'Example', items: [{ text: 'Demo store', link: '/examples/store' }] },
      {
        text: 'API',
        items: [
          { text: 'Listener', link: '/api/listener' },
          { text: 'Setter', link: '/api/setter' },
          { text: 'Observer', link: '/api/observer' },
          { text: 'Keeper', link: '/api/keeper' },
          { text: 'Formatter', link: '/api/formatter' },
          { text: 'TaskQueue', link: '/api/task-queue' },
          { text: 'Data structures', link: '/api/structures' },
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/nathdevcoder/MyHelpers' }],
    search: { provider: 'local' },
    editLink: { pattern: 'https://github.com/nathdevcoder/MyHelpers/edit/main/docs/:path' },
    footer: { message: 'Released under the ISC License.' },
  },
  vite: {
    // Docs import the library by its package name and run straight from src/.
    resolve: {
      alias: [
        { find: /^@nathdevcoder\/myhelpers$/, replacement: fileURLToPath(new URL('../../src/index.ts', import.meta.url)) },
        { find: /^@nathdevcoder\/myhelpers\/structures$/, replacement: fileURLToPath(new URL('../../src/structures/index.ts', import.meta.url)) },
      ],
    },
  },
})
