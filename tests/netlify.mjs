import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { preview } from 'vite'

mkdirSync('scratch', { recursive: true })
const server = process.env.TEST_URL
  ? null
  : await preview({
      configFile: 'vite.netlify.js',
      mode: 'netlify',
      preview: { host: '127.0.0.1', port: 4174 },
    })
const url = process.env.TEST_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  permissions: ['clipboard-write', 'clipboard-read'],
})
try {
  page.setDefaultTimeout(12000)
  const urls = [],
    errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('request', (r) => urls.push(r.url()))
  page.on('requestfailed', (r) => console.log('failed', r.url().slice(0, 85), r.failure()))
  page.on('response', (r) => {
    if (r.request().resourceType() === 'fetch') console.log(r.status(), r.url().slice(0, 85))
  })
  const current = () => page.evaluate(() => JSON.parse(localStorage.getItem('guiones'))?.[0])
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const generate = async (name) => {
    const before = (await current())?.date
    await click(name)
    await page.waitForFunction(
      (old) =>
        document.querySelector('.alert') ||
        JSON.parse(localStorage.getItem('guiones'))?.[0]?.date !== old,
      before,
    )
    if (await page.locator('.alert').count()) throw Error(await page.locator('.alert').innerText())
    const value = await current()
    assert.equal(value.beats.length, 6)
    assert.ok(value.script.length > 50)
    return value
  }
  const noOverflow = async () =>
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  // Keep test automation from generating real ad impressions.
  await page.route('https://pagead2.googlesyndication.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: '',
    }),
  )
  await page.goto(url)
  await page.getByRole('textbox').waitFor()
  await page.waitForTimeout(900)
  await noOverflow()
  console.log(
    'Recursos iniciales',
    urls.length,
    await page.evaluate(() =>
      performance.getEntriesByType('resource').reduce((s, r) => s + r.encodedBodySize, 0),
    ),
  )
  await page.screenshot({ path: 'scratch/netlify-home.png', fullPage: true })
  await click('Generar guion')
  await page.getByRole('alert').waitFor()
  await click('Dame una idea')
  await page.locator('textarea').fill('Por qué el cielo es azul')
  for (const option of ['Formato', 'Reel', 'Duración', '30 s', 'Tono', 'Educativo'])
    await click(option)
  const first = await generate('Generar guion')
  console.log(first.engine, first.research, first.script)
  assert.match(first.script, /azul/i)
  assert.equal(first.format, 'Reel')
  assert.equal(first.tone, 'Educativo')
  await page.locator('details:not(.sources) summary').click()
  assert.equal(await page.locator('.structure li').count(), 6)
  assert.equal(await page.locator('.structure li').nth(1).locator('span').innerText(), '3–6 s')
  await page.locator('.sources summary').click()
  await click(first.engine)
  await page.getByRole('dialog').waitFor()
  assert.match(await page.locator('dialog').innerText(), /Qwen/)
  await click('Cerrar')
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'scratch/netlify-voice.png', fullPage: true })
  const researchRequests = () =>
    urls.filter((x) => x.includes('_suggestions') || x.includes('wikipedia.org/w/')).length
  const before = researchRequests()
  assert.equal(before, 2)
  const more = await generate('Más engagement')
  assert.notEqual(first.script, more.script)
  await click('Deshacer cambio')
  assert.equal((await current()).script, first.script)
  const hook = await generate('Mejor gancho')
  assert.notEqual(hook.script, first.script)
  assert.deepEqual(hook.beats.slice(2), first.beats.slice(2))
  const short = await generate('Más breve')
  assert.ok(short.script.length < hook.script.length)
  await click('Editar guion')
  await page.locator('textarea').fill('Texto editado. ' + short.script)
  await click('Guardar')
  await click('Copiar')
  assert.ok(
    (await page.evaluate(() => navigator.clipboard.readText())).startsWith('Texto editado.'),
  )
  await page.reload()
  await click('Mis guiones')
  await page.locator('.record button').first().click()
  assert.ok((await page.locator('.script').innerText()).startsWith('Texto editado.'))
  await click('Nuevo guion')
  await click('Modo oscuro')
  await page.setViewportSize({ width: 360, height: 780 })
  await page.waitForTimeout(850)
  await noOverflow()
  await page.screenshot({ path: 'scratch/netlify-mobile.png', fullPage: true })
  for (const [mode, idea] of [
    ['technical', 'Guion técnico sobre la fotosíntesis'],
    ['silent', 'Video sin voz sobre una bailarina y su sombra'],
    ['voice', 'Tres consejos para grabar mejores videos con el celular'],
  ]) {
    await page.locator('textarea').fill(idea + ' sin investigar')
    const result = await generate('Generar guion')
    assert.equal(result.mode, mode)
    if (mode === 'voice') console.log('Móvil', result.script)
    await noOverflow()
    await click('Nuevo guion')
  }
  assert.equal(researchRequests(), before)
  await click('Privacidad')
  assert.match(await page.locator('dialog').innerText(), /dispositivo/)
  await click('Cerrar')
  assert.deepEqual(errors, [])
  assert.deepEqual(
    urls.filter((x) => /api\/generate|\.netlify\/|127\.0\.0\.1:8787|jsdelivr|huggingface/.test(x)),
    [],
  )
  console.log('OK · Generación en el navegador y 0 llamadas a Functions')
} catch (e) {
  console.log('Vista', (await page.locator('body').innerText()).slice(0, 380))
  throw e
} finally {
  await browser.close()
  await server?.close()
}
