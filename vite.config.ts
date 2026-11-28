import { defineConfig, type Plugin } from 'vite';

/** The game does not need the levels' golden hashes, fingerprints or seeds (tests and tools read the file directly). */
const slimLevels = (): Plugin => ({
  name: 'crumbkins-slim-levels',
  enforce: 'pre',
  transform(code, id) {
    if (!id.replace(/\\/g, '/').endsWith('src/assets/levels/levels.json')) return null;
    const levels = JSON.parse(code) as Record<string, unknown>[];
    for (const l of levels) {
      delete l.golden;
      delete l.src;
      delete l.seed;
    }
    return { code: JSON.stringify(levels), map: null };
  },
});

// Port 8094: 8080, 8091, 8092 and 8093 belong to the other games on this PC.
// `vite build --mode app` (build-apk.cmd) leaves the asset lab out of the Android app.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [slimLevels()],
  // the GitHub build's number (KS_BUILD_NUMBER: the public repository's commit count, as the release tag build-<n>;
  // both workflows set it), shown on the map; '' for a build made on the PC
  define: { __BUILD__: JSON.stringify(process.env.KS_BUILD_NUMBER ?? '') },
  server: { host: true, port: 8094, strictPort: true },
  preview: { host: true, port: 8094, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1000,
    rollupOptions: { input: (mode === 'app' ? { main: 'index.html' } : { main: 'index.html', lab: 'lab.html' }) as Record<string, string> },
  },
}));
