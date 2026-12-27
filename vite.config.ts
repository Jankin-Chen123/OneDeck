import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'local-dev-server',
      apply: 'serve',
      transformIndexHtml: (html) =>
        html.replace("connect-src 'none'", "connect-src 'self' ws://127.0.0.1:*"),
    },
  ],
  server: { host: '127.0.0.1', strictPort: true },
})
