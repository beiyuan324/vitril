import './scripts/ensure-reka.mjs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { vitrilLayers } from './scripts/reka-layer.mjs'
import vue from '@vitejs/plugin-vue'
import jsx from '@vitejs/plugin-vue-jsx'
import tailwind from '@tailwindcss/vite'

export default defineConfig({
  plugins: [vitrilLayers(), vue(), jsx(), tailwind()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { manifest: true },
  base: '/',
})
