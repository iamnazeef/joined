import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build` makes the normal site (Vercel serves dist/ with no extra setup).
// `vite build --mode singlefile` packs everything into one HTML file for quick previews.
export default defineConfig(({ mode }) => {
  const single = mode === 'singlefile';
  return {
    base: './',
    plugins: single ? [viteSingleFile()] : [],
    build: { outDir: single ? 'dist-preview' : 'dist', target: 'es2022', chunkSizeWarningLimit: 1200 },
  };
});
