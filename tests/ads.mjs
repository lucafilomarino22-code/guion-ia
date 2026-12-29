// Exercise the layout with a local stub, without making real ad requests.
import { build, preview } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const outDir = 'scratch/ads-test-dist'
const config = {
  configFile: 'vite.netlify.js',
  mode: 'netlify',
  logLevel: 'error',
  build: { outDir },
}
const positions = ['TOP', 'BOTTOM', 'LEFT', 'RIGHT', 'LEFT_LOWER', 'RIGHT_LOWER']
for (const [i, key] of positions.entries())
  process.env['VITE_ADSENSE_' + key] = String(1000000000 + i)
await build(config)
const client = 'ca-pub-3613570936186934'
const src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client
assert.equal(
  readFileSync(outDir + '/ads.txt', 'utf8').trim(),
  'google.com, pub-3613570936186934, DIRECT, f08c47fec0942fa0',
)
const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 4187 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let loads = 0
  await page.route('https://**/*', (route) => {
    if (route.request().url() !== src) return route.abort()
    loads++
    return route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: 'window.adsbygoogle=[]',
    })
  })
  await page.goto(server.resolvedUrls.local[0])
  assert.equal(
    await page.locator('head script[async][crossorigin="anonymous"][src="' + src + '"]').count(),
    1,
  )
  const count = async (n) =>
    page.waitForFunction((n) => document.querySelectorAll('ins.adsbygoogle').length === n, n)
  const bounds = async () => {
    const boxes = await page.evaluate(() => {
      const main = document.querySelector('main').getBoundingClientRect()
      return [...document.querySelectorAll('ins.adsbygoogle')].map((el) => {
        const { left, right, top, bottom, width, height } = el.getBoundingClientRect()
        return [
          el.parentElement.dataset.position,
          left >= -0.5 && right <= innerWidth + 0.5,
          right <= main.left - 22 ||
            left >= main.right + 22 ||
            bottom <= main.top - 20 ||
            top >= main.bottom + 20,
          width,
          height,
        ]
      })
    })
    for (const [name, inBounds, separated] of boxes)
      assert.ok(inBounds && separated, JSON.stringify(boxes) + ' ' + name)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await count(4)
  await page.waitForFunction(() => window.adsbygoogle.length === 4)
  await bounds()
  await page.getByRole('textbox').fill('Guion técnico sobre la fotosíntesis sin investigar')
  await page.getByRole('button', { name: 'Generar guion' }).click()
  await page.locator('.structure').waitFor()
  await count(6)
  await bounds()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForFunction(() => window.adsbygoogle.length === 6)
  assert.equal(await page.locator('ins[data-ad-client="' + client + '"]').count(), 6)
  await page.getByRole('button', { name: 'Nuevo guion' }).click()
  await count(4)
  for (const width of [1550, 1240, 1100, 810, 768, 530, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 780 })
    await count(width >= 1240 ? 4 : 2)
    await bounds()
  }
  await page
    .locator('ins.adsbygoogle')
    .evaluateAll((els) => els.forEach((el) => el.setAttribute('data-ad-status', 'unfilled')))
  assert.equal(await page.locator('.sponsor-area:visible').count(), 0)
  assert.equal(loads, 1)
  assert.deepEqual(errors, [])
  console.log(
    'OK · 1 script, 2 posiciones móviles, 4 en escritorio y 6 en guion largo. Sin solapamientos entre 320 y 1550 px.',
  )
} finally {
  await browser.close()
  await server.close()
}
