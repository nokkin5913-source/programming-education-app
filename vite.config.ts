import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  base: '/programming-education-app/',
  plugins: [react()],
  resolve: {
    alias: {
      stream: fileURLToPath(new URL('./src/shims/stream.ts', import.meta.url)),
      util: fileURLToPath(new URL('./src/shims/util.ts', import.meta.url)),
    },
  },
})
