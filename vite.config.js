import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
// PWA: 홈 화면 설치 + 오프라인 실행 (앱 화면 · 3D · 모델 파일을 기기에 저장)
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate', // 새 배포가 있으면 다음 실행 때 자동 교체
      includeAssets: ['favicon.svg', 'icon.svg', 'logo.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '배탈방지위원회 · 기관실 예방정비',
        short_name: '배탈방지위원회',
        description: '소형 선박 기관실 증상 진단 · 3D 부품 안내 · 정비소 의뢰',
        lang: 'ko',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#141b25',
        theme_color: '#141b25',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 앱 화면(JS/CSS/HTML) + 아이콘 + 3D 모델(.glb) 전부 미리 저장
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,glb,gltf,woff2}'],
        maximumFileSizeToCacheInBytes: 30 * 1024 * 1024, // three.js 번들 · glb 대비
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // 나중에 추가되는 모델 파일도 한 번 열면 기기에 저장
            urlPattern: ({ url }) => url.pathname.startsWith('/models/'),
            handler: 'CacheFirst',
            options: { cacheName: 'models', expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
})
