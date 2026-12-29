import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../netlify/edge-functions/guion.js'
import { preference, vote } from '../src/gemini.js'

const request = (p, origin = 'https://guion-ia.netlify.app') =>
  new Request('https://guion-ia.netlify.app/api/guion', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(p),
  })
test('El intermediario rechaza otros orígenes y no comparte el texto de los votos', async (t) => {
  const calls = []
  const ticket = crypto.randomUUID()
  globalThis.Netlify = {
    env: {
      get: (key) =>
        ({
          GUION_GEMINI_KEY: 'mock',
          GUION_SUPABASE_URL: 'https://mock.invalid',
          GUION_SUPABASE_SECRET: 'mock',
          GUION_SUPABASE_PUBLISHABLE: 'public',
        })[key],
    },
  }
  t.after(() => delete globalThis.Netlify)
  t.mock.method(globalThis, 'fetch', async (url, opt) => {
    calls.push(JSON.parse(opt.body))
    assert.equal(opt.headers.apikey, 'public')
    assert.equal(opt.headers['x-guion-token'], 'mock')
    return Response.json({ shared: true })
  })
  assert.equal((await handler(request({ idea: 'a' }, 'https://example.com'))).status, 403)
  assert.equal((await handler(request({ idea: 'a'.repeat(1601) }))).status, 400)
  const response = await handler(
    request({ idea: 'privado', ticket, format: 'Reel', liked: true, variant: 1 }),
  )
  assert.deepEqual(await response.json(), { shared: true })
  assert.deepEqual(calls, [{ category: 'Reel', arm: 1, positive: true, ticket, personal: false }])
})
test('Cada preferencia se aplica solo a su formato', (t) => {
  const cache = new Map()
  globalThis.localStorage = { getItem: (k) => cache.get(k), setItem: (k, v) => cache.set(k, v) }
  t.after(() => delete globalThis.localStorage)
  vote({ format: 'Short', variant: 2 }, true)
  assert.equal(preference('Short').variant, 2)
  assert.equal(preference('Reel').personal, false)
})
