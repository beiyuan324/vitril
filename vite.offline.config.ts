import './scripts/ensure-reka.mjs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import jsx from '@vitejs/plugin-vue-jsx'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
 plugins:[vue(),jsx(),tailwind()],
 publicDir:false,base:'./',
 build:{outDir:'dist-offline',cssCodeSplit:false,modulePreload:false,assetsInlineLimit:1e7,
 rollupOptions:{input:'demo-offline.html',output:{inlineDynamicImports:true}}},
})
