import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath, URL } from 'node:url';

// Build to ONE self-contained index.html (JS + CSS + fonts inlined). This is the
// reliable packaging for FiveM NUI: no external asset requests, no `crossorigin`
// module scripts (which CEF blocks → "resource has no UI frame").
export default defineConfig({
  base: './',
  plugins: [
    react(),
    viteSingleFile(),
    {
      // Strip any leftover `crossorigin` — FiveM CEF blocks it on the nui:// scheme.
      name: 'strip-crossorigin',
      enforce: 'post',
      transformIndexHtml(html: string) {
        return html.replace(/\s+crossorigin(?:="[^"]*")?/g, '');
      },
    },
  ],
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('../src/shared', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
  },
  server: {
    port: 5174,
  },
});
