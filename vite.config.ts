import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Maakt `sw.js` met de lijst van alle bestanden, zodat de app compleet op het apparaat staat. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const names = Object.keys(bundle), main = Object.values(bundle).find((x) => x.type === 'chunk' && x.isEntry)!.fileName;
        const files = [...names.filter((x) => x.startsWith('assets/')), ...readdirSync('public').filter((x) => /\.(png|webmanifest)$/.test(x))].sort();
        const source = readFileSync('src/sw.js', 'utf8');
        const version = createHash('sha256').update(source + files.join() + readdirSync('public').filter((x) => /\./.test(x)).map((x) => readFileSync(`public/${x}`, 'base64')).join()).digest('hex').slice(0, 12);
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)).replace('__MAIN__', main) });
      },
    },
  };
}

// Relatieve paden, zodat de app ook werkt in de submap van GitHub Pages.
export default defineConfig({ base: './', plugins: [serviceWorker()] });
