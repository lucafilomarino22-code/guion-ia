import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
mkdirSync('scratch', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ permissions: ['clipboard-write', 'clipboard-read'] })
  page.setDefaultTimeout(310000)
  page.on('pageerror', (e) => console.error(e))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await page.goto('http://127.0.0.1:3000')
  await click('Generar guion')
  await page.getByRole('alert').waitFor()
  await click('Dame una idea')
  await page.locator('textarea').fill('Tres consejos para grabar mejores videos con el celular')
  for (const pick of ['Formato', 'Reel', 'Duración', '30 s', 'Tono', 'Educativo']) await click(pick)
  const generate = async (name) => {
    const start = Date.now()
    await click(name)
    await page.locator('.writing').waitFor()
    await page.locator('.writing').waitFor({ state: 'detached' })
    if (await page.locator('.alert').count()) throw Error(await page.locator('.alert').innerText())
    const value = await page.locator('.script').innerText()
    console.log(name, (Date.now() - start) / 1000, value)
    return value
  }
  const first = await generate('Generar guion')
  await page.locator('summary').click()
  assert.equal(await page.locator('.structure li').count(), 6)
  assert.equal(await page.locator('.structure li').nth(1).locator('span').innerText(), '3–6 s')
  assert.equal(
    await page
      .locator('.structure li p')
      .allInnerTexts()
      .then((parts) => parts.join(' ')),
    first,
  )
  await page.waitForTimeout(850)
  await page.screenshot({ path: 'scratch/result.png', fullPage: true })
  const second = await generate('Más engagement')
  assert.notEqual(first, second)
  await click('Deshacer cambio')
  assert.equal(await page.locator('.script').innerText(), first)
  await click('Editar guion')
  await page.locator('textarea').fill('Texto editado. ' + first)
  await click('Guardar')
  await click('Copiar')
  assert.ok(
    (await page.evaluate(() => navigator.clipboard.readText())).startsWith('Texto editado.'),
  )
  await page.reload()
  await click('Mis guiones')
  await page.locator('.record button').first().click()
  assert.ok((await page.locator('.script').innerText()).startsWith('Texto editado.'))
  await click('Mis guiones')
  await click('Eliminar guion')
  await click('Eliminar')
  await click('Cerrar')
  await click('Modo oscuro')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'scratch/dark.png', fullPage: true })
  console.log('OK')
} finally {
  await browser.close()
}
