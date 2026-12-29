import test from 'node:test'
import assert from 'node:assert/strict'
import { deviceComplete, modelAvailable } from '../src/device-model.js'
import { voiceSchema } from '../server/model.js'
import { directionPlan } from '../server/direction.js'

const messages = [
  { role: 'system', content: 'Escribe una locución en español.' },
  { role: 'user', content: 'Cómo hacer café.' },
]
const schema = voiceSchema(['meta', 'gancho'])
const voice = { meta: 'Preparar café', gancho: '¿Cómo sale tu primera taza?' }

function browser(t, prompt) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'LanguageModel')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'LanguageModel', previous)
    else delete globalThis.LanguageModel
  })
  const destroy = t.mock.fn()
  const api = {
    availability: t.mock.fn(async () => 'available'),
    create: t.mock.fn(async () => ({ prompt, destroy })),
  }
  globalThis.LanguageModel = api
  return { api, destroy }
}

test('No intenta crear sesiones si el navegador necesitaría descargar el modelo', async (t) => {
  const { api } = browser(t)
  for (const state of ['unavailable', 'downloadable', 'downloading', 'unexpected']) {
    api.availability = async () => state
    assert.equal(await modelAvailable(), state === 'unexpected' ? 'unavailable' : state)
    await assert.rejects(deviceComplete({ messages, schema }), /disponible/)
  }
  api.availability = async () => {
    throw new DOMException('Bloqueado', 'NotAllowedError')
  }
  assert.equal(await modelAvailable(), 'unavailable')
  delete globalThis.LanguageModel
  assert.equal(await modelAvailable(), 'unavailable')
  assert.equal(api.create.mock.callCount(), 0)
})

test('La consulta y la generación usan español, el esquema y la señal de cancelación', async (t) => {
  const { signal } = new AbortController()
  const prompt = t.mock.fn(async () => JSON.stringify(voice))
  const { api, destroy } = browser(t, prompt)
  assert.deepEqual(await deviceComplete({ messages, schema }, signal), voice)
  const [options] = api.availability.mock.calls[0].arguments
  assert.deepEqual(options.expectedInputs, [{ type: 'text', languages: ['es'] }])
  assert.deepEqual(options.expectedOutputs, options.expectedInputs)
  assert.deepEqual(api.create.mock.calls[0].arguments[0], {
    ...options,
    initialPrompts: [messages[0]],
    signal,
  })
  assert.deepEqual(prompt.mock.calls[0].arguments, [
    messages[1].content,
    { responseConstraint: schema, signal },
  ])
  assert.equal(destroy.mock.callCount(), 1)
})

test('Rechaza JSON incompleto, claves faltantes o extra y valores inválidos', async (t) => {
  let raw
  const { destroy } = browser(t, async () => raw)
  const invalid = [
    '{',
    'null',
    '{}',
    JSON.stringify({ ...voice, extra: 'dato' }),
    JSON.stringify({ ...voice, meta: 2 }),
    JSON.stringify({ ...voice, gancho: '  ' }),
  ]
  for (raw of invalid) await assert.rejects(deviceComplete({ messages, schema }))
  assert.equal(destroy.mock.callCount(), invalid.length)
})

test('Valida campos anidados y exige seis planos incluso sin texto en pantalla', async (t) => {
  const { schema } = directionPlan({ mode: 'silent', seconds: 30, beats: [] })
  const brief = { concept: 'Café', audience: 'Baristas', goal: 'Comparar', variant: 'Otro plano' }
  const scene = { shot: 'Taza', screen: '', movement: 'Zoom', transition: 'Corte', sound: 'Agua' }
  const rows = Array.from({ length: 6 }, () => ({ ...scene }))
  browser(t, async () => JSON.stringify({ brief, rows }))
  assert.deepEqual(await deviceComplete({ messages, schema }), { brief, rows })
  rows.pop()
  await assert.rejects(deviceComplete({ messages, schema }))
  rows.push({ ...scene, shot: '' })
  await assert.rejects(deviceComplete({ messages, schema }))
})

test('Cancelar antes o durante la generación evita publicar resultados y libera la sesión', async (t) => {
  const controller = new AbortController()
  const { api, destroy } = browser(t, async () => {
    controller.abort()
    return JSON.stringify(voice)
  })
  await assert.rejects(deviceComplete({ messages, schema }, AbortSignal.abort()), { name: 'AbortError' })
  assert.equal(api.create.mock.callCount(), 0)
  await assert.rejects(deviceComplete({ messages, schema }, controller.signal), { name: 'AbortError' })
  assert.equal(destroy.mock.callCount(), 1)
})
