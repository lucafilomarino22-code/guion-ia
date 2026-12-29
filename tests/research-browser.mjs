import { mkdirSync } from 'node:fs'
mkdirSync('scratch', { recursive: true })
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1250, height: 945 },
    permissions: ['clipboard-write', 'clipboard-read'],
  })
  page.setDefaultTimeout(300000)
  const get = () => page.evaluate(() => JSON.parse(localStorage.getItem('guiones'))?.[0])
  await page.goto('http://127.0.0.1:3000')
  await page
    .getByRole('textbox')
    .fill('Un reel de 30 segundos para contar por qué el cielo es azul para niños.')
  await page.getByRole('button', { name: 'Generar guion' }).click()
  await page.locator('.writing').waitFor()
  console.log('Primer estado:', await page.locator('.writing h2').innerText())
  await page.locator('.writing').waitFor({ state: 'detached' })
  if (await page.locator('.alert').count()) throw Error(await page.locator('.alert').innerText())
  const result = await get()
  console.log('Investigación', result.research, 'Texto', result.script)
  assert.equal(result.beats.length, 6)
  assert.ok(result.research.sources.some((s) => s.title.includes('Rayleigh')))
  assert.equal(typeof result.research.suggestions, 'boolean')
  await page.locator('details.sources summary').click()
  await page.getByRole('button', { name: 'Copiar', exact: true }).click()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), result.script)
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'scratch/live-research.png', fullPage: true })
  await page.reload()
  await page.getByRole('button', { name: 'Mis guiones' }).click()
  await page.locator('.record button').first().click()
  assert.equal(await page.locator('details.sources a').count(), result.research.sources.length)
  console.log('Prueba final correcta')
} finally {
  await browser.close()
}
