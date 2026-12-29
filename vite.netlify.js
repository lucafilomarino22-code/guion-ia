import adsense from './vite-adsense.js'
import classifier from './vite-classifier.js'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// Only the six neutral timing rows are needed for in-browser planning.
const reference = readFileSync('server/motion-retention/SKILL.md', 'utf8')
  .split('\n')
  .filter((line) => /^\| \d+–\d+ s ·/.test(line))
  .map((line) => line.split('|').slice(0, 3).join('|') + ' |')
  .join('\n')
if (reference.split('\n').length !== 6) throw Error('Tabla de guion incompleta')
export default defineConfig({
  build: {
    outDir: 'dist-netlify',
    assetsInlineLimit: 4096,
    cssCodeSplit: false,
    reportCompressedSize: true,
  },
  resolve: {
    alias: [
      { find: 'react-dom/client', replacement: 'preact/compat/client' },
      { find: 'react-dom', replacement: 'preact/compat' },
      { find: 'react', replacement: 'preact/compat' },
    ],
  },
  plugins: [
    classifier,
    adsense(),
    {
      name: 'guion-estatico',
      enforce: 'pre',
      transform(text, id) {
        if (!id.endsWith('/server/retention.js')) return
        return (
          'const skill = ' +
          JSON.stringify(reference) +
          '\n' +
          text
            .slice(text.indexOf('export const keys'))
            .replaceAll('athanor', 'estudio creativo')
            .replaceAll('chakana', 'asesoría médica')
            .replaceAll('grupo dc', 'danza contemporánea')
        )
      },
      generateBundle() {
        for (const fileName of ['_headers', '_redirects'])
          this.emitFile({
            type: 'asset',
            fileName,
            source: readFileSync('netlify-static/' + fileName),
          })
      },
    },
  ],
})
