// Drives every page in a real browser. Usage: node tests/smoke.mjs [base URL] [screenshot folder]
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:4173'
const shots = process.argv[3]
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' })

const checks = {
  '/': async (p) => {
    assert.equal(await p.locator('main li a').count(), 10)
    await p.getByRole('button', { name: 'A risky query' }).click()
    await p.getByText('There is no WHERE').waitFor()
    await p.getByRole('textbox', { name: 'Paste anything' }).fill('0 0 * * 0')
    await p.getByText('only on Sunday').waitFor()
    await p.getByRole('button', { name: 'A colour' }).click()
    await p.getByText('Black text reads best on #f2542d').waitFor()
    await p.getByRole('button', { name: 'A login token' }).click()
    await p.getByRole('button', { name: 'Open in JWT Inspector' }).click()
    await p.getByText('user_4821').first().waitFor()
    assert.ok(!p.url().includes('#'), 'the token reached the address bar')
    await p.goto(base)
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
  '/markdown-studio': async (p) => {
    // First visit: the page writes itself, and any key skips to the end.
    await p.locator('.sheet-lean').waitFor()
    await p.keyboard.press('Shift')
    await p.locator('.sheet-lean').waitFor({ state: 'detached' })
    const page = p.getByRole('region', { name: 'Finished page' })
    await page.getByRole('heading', { name: 'Write plainly. Publish beautifully.' }).waitFor()
    await page.locator('.diagram svg').waitFor({ timeout: 15000 })
    if (shots) await p.waitForTimeout(1600), await p.screenshot({ path: `${shots}/markdown-press.png` })

    // Ticking a box changes the text, and the document is saved.
    await page.getByRole('checkbox').nth(1).click()
    const text = p.getByRole('textbox', { name: 'Markdown text' })
    await p.waitForFunction(() => document.querySelectorAll('.paper input:checked').length === 2)
    await p.getByText('Saved in this browser', { exact: true }).waitFor()
    await p.reload()
    await p.getByRole('button', { name: 'Documents (1)' }).waitFor()
    assert.equal(await page.locator('input:checked').count(), 2)

    // Exports.
    const save = async (name) => {
      const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name, exact: true }).click()])
      return [d.suggestedFilename(), await readFile(await d.path(), 'utf8')]
    }
    await page.locator('.diagram svg').waitFor()
    const [name, file] = await save('HTML')
    assert.equal(name, 'write-plainly-publish-beautifully.html')
    assert.ok(file.includes('<svg') && file.includes('font/woff2;base64') && !file.includes('<script'), 'HTML export is incomplete')
    await p.getByText('Your page is ready to go').waitFor()
    await p.getByRole('button', { name: 'Close', exact: true }).click()
    const pdf = await p.pdf({ path: shots && `${shots}/press.pdf`, preferCSSPageSize: true })
    assert.ok(pdf.length > 20000)

    // Hostile input does nothing.
    await p.getByRole('button', { name: 'New', exact: true }).click()
    await text.fill('# Safe\n\n<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>\n\n[x](javascript:window.hacked=1)\n\n<a href="https://x.test">out</a>')
    await page.getByRole('heading', { name: 'Safe' }).waitFor()
    assert.equal(await page.locator('script, [onerror], a[href^="javascript"]').count(), 0)
    assert.equal(await page.getByRole('link', { name: 'out' }).getAttribute('target'), '_blank')

    // Tools.
    await text.fill('word')
    await text.press('ControlOrMeta+a')
    await p.getByRole('button', { name: 'Bold' }).click()
    await page.locator('strong', { hasText: 'word' }).waitFor()
    await p.getByRole('button', { name: 'Table', exact: true }).click()
    await p.getByRole('textbox', { name: 'Heading 1' }).fill('City')
    await p.getByRole('button', { name: 'Insert table' }).click()
    await page.getByRole('columnheader', { name: 'City' }).waitFor()
    for (const [i, kind] of ['Flowchart', 'Sequence', 'Timeline (Gantt)', 'Data model', 'State', 'Pie chart'].entries()) {
      await p.getByLabel('Insert a diagram').selectOption({ label: kind })
      await p.waitForFunction((n) => document.querySelectorAll('.sheet .diagram svg').length === n, i + 1)
    }
    await p.getByRole('button', { name: 'Documents (2)' }).click()
    await p.getByRole('button', { name: /^Write plainly/ }).click()
    for (const s of ['README', 'Blueprint', 'Night']) {
      await p.getByRole('button', { name: s, exact: true }).click()
      if (shots) await p.waitForTimeout(900), await p.screenshot({ path: `${shots}/markdown-${s.toLowerCase()}.png` })
    }
    if (shots) await p.pdf({ path: `${shots}/night.pdf`, preferCSSPageSize: true })
    await p.getByRole('button', { name: 'Full screen' }).click()
    await p.keyboard.press('Escape')
    await p.getByRole('button', { name: 'Use Press' }).click()
    if (shots) await p.screenshot({ path: `${shots}/markdown-whole.png`, fullPage: true })
    p.expected = /\/x\b|404/
  },
  '/mock-api-generator': async (p) => {
    // The demo plays by itself until someone clicks.
    await p.getByText('Demo running').waitFor()
    await p.locator('.lamp-hit').first().waitFor()
    if (shots) await p.waitForTimeout(3300), await p.screenshot({ path: `${shots}/mock-first.png` })
    await p.getByRole('heading', { name: 'Recent requests' }).click()
    await p.getByText('Demo running').waitFor({ state: 'detached' })
    const reply = p.getByRole('textbox', { name: 'Response', exact: true })

    // A new record changes the data straight away.
    await p.getByRole('button', { name: 'Add data' }).click()
    await p.getByRole('textbox', { name: 'Name of this data' }).fill('books')
    await p.getByRole('textbox', { name: 'Example record' }).fill('{"id":7,"title":"Kindred","price":11.5,"orderId":1042}')
    await p.getByRole('button', { name: 'GET /books', exact: true }).click()
    await reply.getByText('Kindred').waitFor()
    await p.getByText('25 in total').waitFor()
    await p.getByRole('button', { name: 'POST /books', exact: true }).click()
    await p.getByText('/books/32').waitFor()
    await p.getByRole('textbox', { name: 'Example record' }).fill('{"id":7,}')
    await p.getByText('Remove the trailing comma').waitFor()

    // Fields and endpoint settings.
    await p.getByRole('button', { name: 'Fields', exact: true }).click()
    await p.getByLabel('title kind of data').selectOption('company')
    await p.getByRole('button', { name: 'Settings for GET /books', exact: true }).click()
    await p.getByLabel('Status code').selectOption('503')
    await p.getByRole('button', { name: 'GET /books Always 503' }).click()
    await reply.getByText('Service unavailable').waitFor()
    await p.getByRole('button', { name: 'Add endpoint' }).click()
    await p.getByRole('textbox', { name: 'Path', exact: true }).fill('/hello/:who')
    await p.getByRole('textbox', { name: 'Response JSON' }).fill('{"hi":"{{params.who}}"}')
    await p.getByRole('textbox', { name: 'Request path' }).fill('/hello/zoe')
    await p.getByLabel('Method').last().selectOption('GET')
    await p.getByRole('button', { name: 'Send', exact: true }).click()
    await reply.getByText('zoe').waitFor()

    // It is still there after a reload, and downloads.
    await p.waitForTimeout(500)
    await p.reload()
    await p.getByRole('button', { name: 'books', exact: true }).waitFor()
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download server' }).click()])
    assert.equal(d.suggestedFilename(), 'mock-server.mjs')
    const code = await readFile(await d.path(), 'utf8')
    assert.ok(code.includes('/hello/:who') && code.includes('export function createMock'))
    await p.getByText('Your server is ready to run').waitFor()
    if (shots) await p.screenshot({ path: `${shots}/mock-whole.png`, fullPage: true })
    await p.getByRole('button', { name: 'Close', exact: true }).click()
  },
  '/design-toolkit': async (p) => {
    const shot = (n) => shots && p.screenshot({ path: `${shots}/design-${n}.png` })
    const css = (sel, prop) => p.locator(sel).first().evaluate((el, k) => getComputedStyle(el)[k], prop)
    const tools = p.getByRole('group', { name: 'Tools' })
    await shot('first')
    await p.getByText('Demo running').waitFor()
    const before = await css('.studio', 'backgroundImage')
    await p.waitForTimeout(3600)
    assert.notEqual(await css('.studio', 'backgroundImage'), before, 'the demo did not change the page')
    await shot('tour')
    const color = p.getByRole('textbox', { name: 'Your colour', exact: true })
    await color.fill('nope')
    await p.getByText('Use a colour such as').waitFor()
    await color.fill('#0a56b8')
    await p.getByText('Demo running').waitFor({ state: 'hidden' })
    assert.equal(await p.locator('.studio').evaluate((el) => getComputedStyle(el).getPropertyValue('--seed')), 'rgb(10, 86, 184)', 'the page lagged behind the chosen colour')
    await p.getByRole('button', { name: /Copy \d+, #0a56b8/ }).first().click()
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '#0a56b8')
    assert.equal(await css('.studio .btn-main', 'backgroundColor'), 'rgb(10, 86, 184)', 'the controls do not wear the chosen colour')
    // The lamp moves the shadow, by pointer and by keyboard.
    const old = await css('.specimen', 'boxShadow')
    const lamp = p.locator('.lamp-knob')
    const at = await lamp.boundingBox()
    await p.mouse.move(at.x + 20, at.y + 20)
    await p.mouse.down()
    await p.mouse.move(at.x + 220, at.y + 60, { steps: 5 })
    await p.mouse.up()
    const dragged = await css('.specimen', 'boxShadow')
    assert.notEqual(dragged, old, 'dragging the lamp did nothing')
    await lamp.press('ArrowLeft')
    assert.notEqual(await css('.specimen', 'boxShadow'), dragged)
    await tools.getByRole('button', { name: 'Gradient' }).click()
    const stop = p.getByRole('slider', { name: /^Stop 2/ })
    const where = await stop.boundingBox()
    await p.mouse.move(where.x + 10, where.y + 10)
    await p.mouse.down()
    await p.mouse.move(where.x + 70, where.y + 10, { steps: 5 })
    await p.mouse.up()
    assert.ok(Number(await stop.getAttribute('aria-valuenow')) > 60, 'the stop did not move')
    await p.getByRole('button', { name: 'Add stop' }).click()
    await p.getByRole('button', { name: 'Conic' }).click()
    assert.match(await css('.studio', 'backgroundImage'), /^conic-gradient/)
    await shot('gradient')
    await p.getByRole('button', { name: 'Match my colour again' }).click()
    await tools.getByRole('button', { name: 'Contrast' }).click()
    await p.getByRole('textbox', { name: 'Background colour', exact: true }).fill('#ffffff')
    await p.getByRole('textbox', { name: 'Text colour', exact: true }).fill('#999999')
    await p.getByText('Smallest change that reaches 4.5').waitFor()
    await shot('contrast')
    await p.getByRole('button', { name: /^Text #/ }).click()
    await p.getByText('Smallest change that reaches 7').waitFor()
    await tools.getByRole('button', { name: 'Shadow' }).click()
    await p.getByRole('slider', { name: 'Layers' }).fill('1')
    await shot('shadow')
    await tools.getByRole('button', { name: 'Corners' }).click()
    await p.getByRole('button', { name: 'Blob' }).click()
    if (shots) await p.waitForTimeout(1300)
    await shot('corners')
    await p.getByRole('button', { name: 'Undo', exact: true }).click()
    await p.reload()
    await p.waitForFunction(() => document.querySelector('input[aria-label="Your colour"]').value === '#0a56b8')
    await tools.getByRole('button', { name: 'SVG' }).click()
    await p.getByText('% smaller').waitFor()
    await p.getByText('no visible difference').waitFor()
    await shot('svg')
    await p.getByRole('textbox', { name: 'SVG code' }).fill('<svg xmlns="http://www.w3.org/2000/svg"><g></svg>')
    await p.getByText(/^Line 1, column/).waitFor()
    await p.locator('input[type=file]').setInputFiles({ name: 'leaf.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg viewBox="0 0 10 10"><rect id="x" width="5.0000" height="5.0000" fill="#ff0000"/></svg>') })
    await p.getByText('Added the missing xmlns').waitFor()
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download SVG' }).click()])
    assert.equal(file.suggestedFilename(), 'leaf.min.svg')
    await p.getByText('Yours to use anywhere').waitFor()
    await p.getByRole('button', { name: 'Close' }).click()
    await p.getByRole('banner').waitFor()
    await p.getByRole('button', { name: 'Get the code' }).first().click()
    await p.getByRole('button', { name: 'Tailwind 4' }).click()
    await p.getByRole('button', { name: 'Copy everything' }).click()
    assert.match(await p.evaluate(() => navigator.clipboard.readText()), /^@theme \{[\s\S]+--color-brand-\d+: #0a56b8;/)
    await shot('code')
    await p.getByRole('button', { name: 'Copy share link' }).click()
    await p.getByText('Link copied').waitFor()
    const link = await p.evaluate(() => navigator.clipboard.readText())
    await p.evaluate(() => localStorage.clear())
    await p.goto('about:blank')
    await p.goto(link)
    await p.waitForFunction(() => document.querySelector('input[aria-label="Your colour"]').value === '#0a56b8')
    if (shots) await p.waitForTimeout(1300)
  },
  '/github-profile-analyzer': async (p) => {
    await p.getByText('is not a real person').waitFor()
    if (shots) (await p.waitForTimeout(2200), await p.screenshot({ path: `${shots}/github-first.png` }))
    const json = (r, body, headers = {}) => r.fulfill({ json: body, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', ...headers } })
    const user = { login: 'Ada-L', name: 'Ada', avatar_url: 'https://avatars.githubusercontent.com/u/1', html_url: 'https://github.com/Ada-L', bio: null, blog: '', location: null, company: null, public_repos: 2, followers: 5, created_at: '2024-02-01T00:00:00Z' }
    const repo = (id, o) => ({ id, name: `repo-${id}`, html_url: `https://github.com/Ada-L/repo-${id}`, description: null, fork: false, archived: false, created_at: '2024-03-01T00:00:00Z', pushed_at: '2025-03-01T00:00:00Z', stargazers_count: 0, forks_count: 0, language: 'Go', topics: [], license: null, ...o })
    let asked = 0
    await p.route('https://avatars.githubusercontent.com/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }))
    await p.route('https://api.github.com/**', (r) => {
      const url = r.request().url()
      asked++
      if (/busy/.test(url)) return r.fulfill({ status: 403, body: '{}', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Date.now() / 1000 + 1200) } })
      if (/nobody/.test(url)) return r.fulfill({ status: 404, body: '{}', headers: { 'access-control-allow-origin': '*' } })
      if (/events/.test(url)) return json(r, [{ type: 'PushEvent', created_at: new Date().toISOString(), repo: { name: 'x' } }])
      return json(r, /repos/.test(url) ? [repo(1, { stargazers_count: 41 }), repo(2, { fork: true, stargazers_count: 9000 })] : user)
    })
    const name = p.getByRole('textbox', { name: 'GitHub username' })
    const go = p.getByRole('button', { name: 'Read the rings' })
    p.expected = /status of 40[34]/
    await name.fill('not a name!')
    await go.click()
    await p.getByText('has only letters, numbers').waitFor()
    await name.fill('nobody')
    await go.click()
    await p.getByText('no GitHub account called nobody').waitFor()
    await name.fill('busy')
    await go.click()
    await p.getByText('Try again in 20 minutes').waitFor()
    await name.fill('https://github.com/ada-l')
    await go.click()
    await p.getByText('@Ada-L').waitFor()
    assert.ok(p.url().endsWith('#user=Ada-L'))
    assert.equal(await p.locator('.dot').count(), 1, 'forks should not be drawn')
    await p.getByRole('group', { name: 'Show one language' }).getByRole('button', { name: 'Go' }).click()
    await p.waitForTimeout(1000)
    await p.locator('.dot').hover()
    await p.getByText('Created March 2024').waitFor()
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save as picture' }).click()])
    assert.equal(file.suggestedFilename(), 'Ada-L-rings.png')
    assert.ok((await readFile(await file.path())).length > 50_000, 'the picture looks empty')
    await p.getByText('Ready to share').waitFor()
    await p.getByRole('button', { name: 'Close' }).click()
    await p.getByRole('button', { name: 'Copy link' }).click()
    assert.ok((await p.evaluate(() => navigator.clipboard.readText())).endsWith('/github-profile-analyzer#user=Ada-L'))
    const before = asked
    await p.reload()
    await p.getByText('@Ada-L').waitFor()
    assert.equal(asked, before, 'a reload asked GitHub again')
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

const only = process.env.ONLY
const results = await Promise.all(Object.entries(checks).filter(([path]) => !only || path === '/' + only).map(([path, check]) => visit(path, check)))
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
