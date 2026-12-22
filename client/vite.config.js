import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false, // Keep source maps off in production builds
    chunkSizeWarningLimit: 700,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});