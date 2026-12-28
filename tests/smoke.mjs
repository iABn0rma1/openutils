// Drives every page in a real browser. Usage: node tests/smoke.mjs [base URL] [screenshot folder]
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:4173'
const shots = process.argv[3]
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' })

const checks = {
  '/': async (p) => {
    assert.equal(await p.locator('main li a').count(), 6)
  },
  '/json-studio': async (p) => {
    await p.getByRole('button', { name: 'Sample' }).click()
    await p.getByText('Valid JSON').waitFor()
    await p.getByRole('button', { name: 'Format', exact: true }).click()
    await p.locator('.cm-line').nth(5).waitFor()
    await p.getByRole('tab', { name: 'JSONPath' }).click()
    await p.getByText('2 matches').waitFor()
    await p.getByRole('tab', { name: 'Compare' }).click()
    await p.getByText('2 differences').waitFor()
    await p.getByRole('tab', { name: 'CSV' }).click()
    await p.getByRole('columnheader', { name: 'stock.shelf' }).waitFor()
    await p.getByRole('tab', { name: 'Tree' }).click()
    await p.getByRole('button', { name: /books/ }).click()
    await p.getByRole('tab', { name: 'Format' }).click()
    await p.getByRole('button', { name: 'Copy share link' }).click()
    await p.getByText('Link copied').waitFor()
    await p.getByText('Was JSON Studio useful?').waitFor()
    const link = await p.evaluate(() => navigator.clipboard.readText())
    const other = await p.context().newPage()
    await other.goto(link)
    await other.getByText('Valid JSON').waitFor()
    await other.close()
    const editor = p.getByRole('textbox', { name: 'JSON input' })
    await editor.fill('{"id":7,"tags":["a","b"],}')
    await p.getByText('Line 1, column 25.').waitFor()
  },
  '/jwt-inspector': async (p) => {
    await p.getByRole('button', { name: 'Sample' }).click()
    await p.getByText('Not expired.').waitFor()
    await p.getByText('Zoë Park').first().waitFor()
    await p.getByRole('textbox', { name: 'JWT to decode' }).fill('abc.def')
    await p.getByText('signature may be missing').waitFor()
    await p.getByRole('button', { name: 'Sample' }).click()
  },
  '/regex-playground': async (p) => {
    await p.getByText('2 matches').waitFor()
    await p.getByText('4 of 4 pass').or(p.getByText('3 of 3 pass')).waitFor()
    assert.equal(await p.locator('.cm-hit-0').count(), 1)
    await p.getByRole('textbox', { name: 'Pattern', exact: true }).fill('^(a+)+$')
    await p.getByRole('textbox', { name: 'Text to test the pattern on' }).fill('a'.repeat(40) + '!')
    await p.getByText('Stopped after 1.5 seconds').waitFor({ timeout: 6000 })
    await p.getByRole('textbox', { name: 'Pattern', exact: true }).fill('a{3}')
    await p.getByText('13 matches').waitFor()
  },
  '/cron-builder': async (p) => {
    await p.getByText('At 09:30 AM, Monday through Friday').waitFor()
    assert.equal(await p.locator('ol time').count(), 10)
    await p.getByRole('button', { name: 'Saturday' }).or(p.getByLabel('Weekday schedule')).first().waitFor()
    await p.getByLabel('Weekday schedule').selectOption('list')
    await p.getByRole('button', { name: 'Saturday' }).click()
    assert.equal(await p.getByLabel('Cron expression').inputValue(), '30 9 * * 1,2,3,4,5,6')
    await p.getByLabel('Cron expression').fill('0 0 30 2 *')
    await p.getByText('This schedule never runs').waitFor()
    await p.getByLabel('Cron expression').fill('*/7 9-17 * * 1-5')
    await p.getByText('not evenly spaced').waitFor()
  },
  '/sql-studio': async (p) => {
    await p.getByText('order_items', { exact: true }).waitFor()
    await p.getByRole('button', { name: 'Run query' }).click()
    await p.getByText('5 rows').waitFor()
    await p.getByRole('button', { name: 'Show query plan' }).click()
    await p.getByText('How SQLite will run it').waitFor()
    await p.getByRole('tab', { name: 'Explain' }).click()
    await p.getByText('Filter rows').waitFor()
    await p.getByRole('tab', { name: 'Convert' }).click()
    await p.getByLabel('Convert to').selectOption('transactsql')
    await p.getByText('Changed LIMIT to TOP').waitFor()
    await p.getByRole('button', { name: 'Format', exact: true }).click()
    await p.getByRole('tab', { name: 'Run' }).click()
    await p.getByRole('button', { name: 'Run query' }).click()
    await p.getByText('5 rows').waitFor()
  },
  '/api-playground': async (p) => {
    await p.route('https://api.example.test/**', (r) =>
      r.request().url().includes('blocked') ? r.abort() : r.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { got: r.request().postData() } }),
    )
    await p.getByLabel('Method').selectOption('POST')
    await p.getByRole('textbox', { name: 'URL' }).fill('api.example.test/orders')
    await p.getByRole('tab', { name: 'Body' }).first().click()
    await p.getByRole('textbox', { name: 'Request body' }).fill('{"qty":2}')
    await p.getByRole('button', { name: 'Send' }).click()
    await p.getByText('201').first().waitFor()
    await p.getByText('got').waitFor()
    await p.reload()
    await p.getByRole('button', { name: /POST api.example.test/ }).click()
    await p.getByText("--data-raw '{\"qty\":2}'").waitFor()
    await p.getByRole('textbox', { name: 'URL' }).fill('api.example.test/blocked')
    await p.getByRole('button', { name: 'Send' }).click()
    await p.getByText('could not get a response').waitFor()
    if (!p.expected) p.expected = /ERR_FAILED/
  },
}

async function visit(path, check) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const problems = []
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()))
  try {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await check(page)
    if (path !== '/api-playground') {
      const leaked = await page.evaluate(() => fetch('https://example.com', { mode: 'no-cors' }).then(() => true, () => false))
      assert.equal(leaked, false, 'the page could contact another site')
    }
    const real = problems.filter((x) => !page.expected?.test(x) && !x.includes('example.com'))
    assert.deepEqual(real, [], 'console problems')
    if (shots) {
      const name = path.slice(1) || 'home'
      await page.screenshot({ path: `${shots}/${name}.png` })
      await page.evaluate(() => document.documentElement.classList.add('dark'))
      await page.screenshot({ path: `${shots}/${name}-dark.png` })
      await page.evaluate(() => document.documentElement.classList.remove('dark'))
    }
    await page.setViewportSize({ width: 375, height: 800 })
    if (shots) await page.screenshot({ path: `${shots}/${path.slice(1) || 'home'}-phone.png` })
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(extra <= 0, `scrolls sideways by ${extra}px on a phone`)
    console.log(`ok    ${path}`)
    return true
  } catch (e) {
    console.log(`FAIL  ${path}\n${e.message}\n${problems.join('\n')}`)
    if (shots) await page.screenshot({ path: `${shots}/fail${path.replace('/', '-')}.png` })
    return false
  } finally {
    await context.close()
  }
}

const results = await Promise.all(Object.entries(checks).map(([path, check]) => visit(path, check)))
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
