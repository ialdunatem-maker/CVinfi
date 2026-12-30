import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import { mkdirSync, copyFileSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import { windowsGroq } from './scripts/local-groq.ts'

// Serve all OCR assets locally. Only load them when an image is selected.
const requireHere = createRequire(import.meta.url)
const core = dirname(createRequire(requireHere.resolve('tesseract.js')).resolve('tesseract.js-core'))
mkdirSync('public/ocr', { recursive: true })
function syncOcr(source: string, target: string) {
  if (existsSync(target) && readFileSync(source).equals(readFileSync(target))) return
  copyFileSync(source, target)
}
for (const file of readdirSync(core).filter((name) => name.endsWith('-lstm.wasm.js'))) {
  syncOcr(core + '/' + file, 'public/ocr/' + file)
}
syncOcr('node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js')
syncOcr(
  'node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz',
  'public/ocr/spa.traineddata.gz',
)
export default defineConfig({
  plugins: [windowsGroq(), react(), tailwind(), cloudflare()],
  // Prepara también las dependencias de descarga y OCR al levantar el servidor.
  optimizeDeps: {
    // No bloquear las importaciones ya preparadas mientras se exploran los módulos.
    holdUntilCrawlEnd: false,
    include: [
      'react',
      'react-dom/client',
      'lucide-react',
      'zod',
      'pdf-lib',
      'docx',
      'tesseract.js',
      'pdfjs-dist',
      'fflate',
    ],
  },
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '.dev.vars*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.wrangler/**',
        '**/private/**',
      ],
    },
  },
})
