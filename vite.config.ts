import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { visualizer } from 'rollup-plugin-visualizer';

const isTauri = !!process.env.TAURI_ENV_PLATFORM;
const netlifyContext = process.env.CONTEXT;
const isCloudflarePreviewBuild =
  process.env.CF_PAGES === '1' && process.env.CF_PAGES_BRANCH !== 'master';
const isStagingBuild =
  process.env.VITE_APP_ENV === 'staging' ||
  netlifyContext === 'branch-deploy' ||
  netlifyContext === 'deploy-preview' ||
  isCloudflarePreviewBuild;

function stagingServiceWorkerKillSwitch() {
  const selfDestructSw = `self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((clients) => { clients.forEach((client) => client.navigate(client.url)); })
  );
});
`;
  return {
    name: 'staging-sw-kill-switch',
    generateBundle(this: {
      emitFile: (file: {
        type: 'asset';
        fileName: string;
        source: string;
      }) => void;
    }) {
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: selfDestructSw,
      });
      this.emitFile({
        type: 'asset',
        fileName: 'registerSW.js',
        source: '',
      });
    },
  };
}

// 自定义插件：性能优化（预连接 + 首屏样式）
function performanceOptimizations() {
  let supabaseUrl: string | undefined;
  return {
    name: 'performance-optimizations',
    configResolved(config: { env: Record<string, string> }) {
      supabaseUrl = config.env.VITE_SUPABASE_URL;
    },
    transformIndexHtml(html: string) {
      // 1. 预连接放到 <head> 最前面
      const preconnect = supabaseUrl
        ? `<link rel="preconnect" href="${supabaseUrl}" crossorigin>\n    <link rel="dns-prefetch" href="${supabaseUrl}">\n    `
        : '';

      // 2. 首屏背景色 - 根据系统主题自动切换
      const criticalBg = `<style>
      @media(prefers-color-scheme:dark){html,body{background:#0F0F12}}
      @media(prefers-color-scheme:light){html,body{background:#f8fafc}}
    </style>\n    `;

      // 插入到 <meta charset> 之后
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    ${preconnect}${criticalBg}`,
      );
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  ...(isStagingBuild
    ? {
        define: {
          'import.meta.env.VITE_APP_ENV': JSON.stringify('staging'),
        },
      }
    : {}),
  plugins: [
    performanceOptimizations(),
    react(),
    ...(isStagingBuild ? [stagingServiceWorkerKillSwitch()] : []),
    // Tauri 及 Staging 测试构建时禁用 PWA（避免 Tauri 冲突或测试网址被 Service Worker 缓存旧版本）
    ...(!isTauri && !isStagingBuild
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: [
              'favicon.svg',
              'apple-touch-icon.png',
              'icons/icon-192.png',
              'icons/icon-512.png',
            ],
            manifest: {
              name: 'Momentum - 心理学驱动的专注力应用',
              short_name: 'Momentum',
              description:
                '帮助您建立高效的工作习惯，通过任务链和专注模式提升生产力',
              lang: 'zh-CN',
              theme_color: '#6366F1',
              background_color: '#0F0F12',
              display: 'standalone',
              start_url: '/',
              scope: '/',
              icons: [
                {
                  src: 'icons/icon-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'any maskable',
                },
                {
                  src: 'icons/icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'any maskable',
                },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
              runtimeCaching: [
                {
                  urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
                  handler: 'NetworkFirst',
                  options: {
                    cacheName: 'supabase-api',
                    expiration: { maxEntries: 50, maxAgeSeconds: 300 },
                  },
                },
              ],
            },
          }),
        ]
      : []),
    // Bundle 分析工具 - 运行 npm run build 后查看 stats.html
    visualizer({
      filename: 'stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  server: {
    host: isTauri ? '0.0.0.0' : undefined,
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      // 优化 lucide-react barrel file 导入
      // 将 import { X } from 'lucide-react' 转换为直接导入
      'lucide-react': 'lucide-react/dist/esm/lucide-react',
    },
  },
  optimizeDeps: {
    include: ['lucide-react'],
    // 强制预构建以避免开发时的延迟
    force: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          // 核心 React 库 - 首屏必需
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/')
          ) {
            return 'vendor-react';
          }
          // Supabase 客户端 - 延迟加载
          if (
            id.includes('@supabase/supabase-js') ||
            id.includes('@supabase/')
          ) {
            return 'vendor-supabase';
          }
          // 图标库 - 单独分块以便tree-shaking
          if (id.includes('lucide-react')) {
            return 'vendor-icons';
          }
        },
      },
    },
    // 调整警告阈值
    chunkSizeWarningLimit: 500,
    // 使用esbuild压缩，比terser更快
    minify: 'esbuild',
    // 禁用源码映射以减小体积
    sourcemap: false,
    // 启用CSS代码分割
    cssCodeSplit: true,
    // 设置目标浏览器以减少polyfill
    target: 'es2020',
    // 资源内联阈值 - 小于4KB的资源内联
    assetsInlineLimit: 4096,
    // 启用 modulePreload polyfill
    modulePreload: {
      polyfill: true,
    },
  },
  // 预构建优化
  esbuild: {
    drop: process.env.NODE_ENV === 'production' ? ['console', 'debugger'] : [],
    legalComments: 'none',
  },
});
