import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The local preview sends the same headers as the live site, so a blocked script shows up here first.
// The worker has its own rule because the WOFF2 library builds small functions at run time.
const rules = JSON.parse(readFileSync('vercel.json', 'utf8')).headers;
const liveHeaders = {
  name: 'live-headers',
  configurePreviewServer(server) {
    server.middlewares.use((request, response, next) => {
      for (const { source, headers } of rules) {
        if (!new RegExp(`^${source}$`).test(request.url.split('?')[0])) continue;
        for (const { key, value } of headers) response.setHeader(key, value);
      }
      next();
    });
  },
};

export default defineConfig({
  plugins: [liveHeaders],
  worker: { format: 'es' },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1100 },
});
