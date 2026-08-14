import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// base: './' — чтобы собранный dist открывался и из файла (Electron), и на Vercel.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});