import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { spawn } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { generate, valid } from './generator.js'

const app = express()
const port = Number(process.env.PORT || 3000)
app.disable('x-powered-by')
app.use(express.json({ limit: '64kb' }))
let child
function startModel() {
  if (child) return
  child = spawn('bash', ['inference/start.sh'], { stdio: 'inherit' })
  child.on('exit', () => {
    child = null
  })
}
startModel()
process.on('exit', () => child?.kill())
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit())
async function ready(signal) {
  for (let i = 0; i < 32; i++) {
    try {
      const r = await fetch('http://127.0.0.1:8787/health', {
        signal: AbortSignal.any([signal, AbortSignal.timeout(1500)]),
      })
      if (r.ok) return
    } catch {
      if (i === 0) startModel()
    }
    await wait(500, null, { signal })
  }
  throw Error('Model unavailable')
}
let pending = 0
app.post(
  '/api/generate',
  rateLimit({
    windowMs: 60000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas solicitudes. Espera un minuto antes de continuar.' },
  }),
  async (req, res) => {
    if (!valid(req.body))
      return res.status(400).json({ error: 'Revisa la idea y las opciones seleccionadas.' })
    if (pending >= 3)
      return res
        .status(503)
        .json({ error: 'Hay varios guiones en curso. Vuelve a intentarlo en un minuto.' })
    pending++
    const controller = new AbortController()
    res.once('close', () => controller.abort())
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(300000)])
    res.set({
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders()
    const send = (chunk) => res.write(JSON.stringify(chunk) + '\n')
    try {
      await ready(signal)
      send(await generate(req.body, signal, send))
    } catch (error) {
      if (!controller.signal.aborted) {
        console.error('Generation error:', error.message)
        send({
          error: 'No se pudo completar el guion. Espera unos segundos y vuelve a intentarlo.',
        })
      }
    } finally {
      pending--
      res.end()
    }
  },
)
app.use((error, req, res, next) => res.status(400).json({ error: 'Solicitud no válida.' }))
if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: {
      middlewareMode: true,
      allowedHosts: process.env.CODEX_PREVIEW_HOST ? [process.env.CODEX_PREVIEW_HOST] : [],
      fs: {
        deny: [
          '**/.env*',
          '**/.git/**',
          '**/inference/**',
          '**/server/**',
          '**/shared/**',
          '**/scratch/**',
        ],
      },
    },
  })
  app.use(vite.middlewares)
} else app.use(express.static('dist', { index: 'index.html' }))
app.listen(port, '0.0.0.0', () => console.log('Guion · ' + port))
