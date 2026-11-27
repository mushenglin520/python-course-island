import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    // 課程資料 JSON 以獨立檔案輸出，方便部署後直接替換
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
  },
  worker: {
    // Pyodide Worker 使用 importScripts，需維持傳統（iife）格式
    format: 'iife',
  },
});
