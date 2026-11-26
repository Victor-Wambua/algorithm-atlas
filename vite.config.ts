import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/**
 * Production-only: add a strict Content-Security-Policy, and write a service worker that
 * precaches every built file, so the whole app works offline after the first visit.
 */
function offlineAndCsp(): Plugin {
  let outDir = 'dist';
  return {
    name: 'atlas-offline-and-csp',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="utf-8" />',
        `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
    closeBundle() {
      const files = walk(outDir).filter((f) => !f.endsWith('sw.js'));
      const hash = createHash('sha256');
      for (const f of files.sort()) hash.update(relative(outDir, f)).update(readFileSync(f));
      const assets = ['./', ...files.map((f) => `./${relative(outDir, f)}`)];
      const template = readFileSync('scripts/sw.template.js', 'utf8');
      writeFileSync(
        join(outDir, 'sw.js'),
        template
          .replace('__CACHE__', `atlas-${hash.digest('hex').slice(0, 12)}`)
          .replace('__ASSETS__', JSON.stringify(assets, null, 2)),
      );
    },
  };
}

export default defineConfig({
  // Relative base: the same build works at / and at /algorithm-atlas/ (GitHub Pages).
  base: './',
  plugins: [offlineAndCsp()],
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 200 },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'src/core/**',
        'src/algos/**',
        'src/domains/**',
        'src/ui/hash.ts',
        'src/ui/captions.ts',
        'src/ui/gridConfig.ts',
      ],
    },
  },
});
