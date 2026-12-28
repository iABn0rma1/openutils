// Drives every page in a real browser. Usage: node tests/smoke.mjs [base URL] [screenshot folder]
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:4173'
const shots = process.argv[3]
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' })

const checks = {
  '/': async (p) => {
    assert.equal(await p.locator('main li a:has(h3)').count(), 13)
    assert.equal(await p.locator('main li p > a').count(), 12)
    assert.equal(await p.getByRole('heading', { level: 1 }).textContent(), 'Free online developer tools')
    await p.getByRole('button', { name: 'A prompt' }).click()
    await p.getByText('A prompt with 3 blanks').waitFor()
    await p.getByRole('button', { name: 'A risky query' }).click()
    await p.getByText('There is no WHERE').waitFor()
    await p.getByRole('textbox', { name: 'Paste anything' }).fill('0 0 * * 0')
    await p.getByText('only on Sunday').waitFor()
    await p.getByRole('button', { name: 'A color' }).click()
    await p.getByText('Black text reads best on #f2542d').waitFor()
    await p.getByRole('button', { name: 'A login token' }).click()
    await p.getByRole('button', { name: 'Open in JWT Inspector' }).click()
    await p.getByText('user_4821').first().waitFor()
    assert.ok(!p.url().includes('#'), 'the token reached the address bar')
    await p.goto(base)
  },
  '/json-studio': async (p) => {
    await p.getByText('Valid JSON').waitFor()
    await p.waitForTimeout(900)
    if (shots) await p.screenshot({ path: `${shots}/json-first.png` })
    await p.getByRole('button', { name: '$.store.books[1]: 4 keys' }).click()
    await p.getByText('1 match').waitFor()
    await p.getByRole('textbox', { name: 'Query' }).fill('$.store.books[?@.price > 10].title')
    await p.getByRole('button', { name: 'Sample' }).click()
    await p.getByRole('tab', { name: 'Format' }).click()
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
    await p.getByText('Glad that helped').waitFor()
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
    const color = p.getByRole('textbox', { name: 'Your color', exact: true })
    await color.fill('nope')
    await p.getByText('Use a color such as').waitFor()
    await color.fill('#0a56b8')
    await p.getByText('Demo running').waitFor({ state: 'hidden' })
    assert.equal(await p.locator('.studio').evaluate((el) => getComputedStyle(el).getPropertyValue('--seed')), 'rgb(10, 86, 184)', 'the page lagged behind the chosen color')
    await p.getByRole('button', { name: /Copy \d+, #0a56b8/ }).first().click()
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '#0a56b8')
    assert.equal(await css('.studio .btn-main', 'backgroundColor'), 'rgb(10, 86, 184)', 'the controls do not wear the chosen color')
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
    await p.getByRole('button', { name: 'Match my color again' }).click()
    await tools.getByRole('button', { name: 'Contrast' }).click()
    await p.getByRole('textbox', { name: 'Background color', exact: true }).fill('#ffffff')
    await p.getByRole('textbox', { name: 'Text color', exact: true }).fill('#999999')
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
    await p.waitForFunction(() => document.querySelector('input[aria-label="Your color"]').value === '#0a56b8')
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
    await p.waitForFunction(() => document.querySelector('input[aria-label="Your color"]').value === '#0a56b8')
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
    await p.getByRole('link', { name: '@Ada-L' }).waitFor()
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
    await p.getByRole('link', { name: 'Add to my GitHub profile' }).click()
    assert.equal(await p.locator('#widget figure [role=img] svg').count(), 2)
    await p.locator('#widget').getByRole('button', { name: 'Copy the code' }).click()
    assert.match(await p.evaluate(() => navigator.clipboard.readText()), /<picture>[^]*\/card\/Ada-L\.svg\?look=garden&amp;name=Ada&amp;s=1_/)
    const before = asked
    await p.reload()
    await p.getByRole('link', { name: '@Ada-L' }).waitFor()
    assert.equal(asked, before, 'a reload asked GitHub again')
  },
  '/jwt-inspector': async (p) => {
    await p.getByText('Not expired.').waitFor()
    await p.getByText('In date').waitFor()
    const clock = p.getByRole('region', { name: 'Token pass' }).getByText(/^00:\d\d:\d\d$/)
    const seen = await clock.textContent()
    // The clock has to move on by itself.
    await clock.filter({ hasNotText: seen }).waitFor()
    if (shots) await p.screenshot({ path: `${shots}/jwt-first.png` })
    await p.getByText('Zoë Park').first().waitFor()
    await p.getByRole('textbox', { name: 'JWT to decode' }).fill('abc.def')
    await p.getByText('signature may be missing').waitFor()
    await p.getByRole('button', { name: 'Sample' }).click()
  },
  '/prompt-studio': async (p) => {
    if (shots) await p.screenshot({ path: `${shots}/prompt-first.png` })
    await p.getByText('Demo running').waitFor()
    const topic = p.getByRole('textbox', { name: 'topic' })
    await p.waitForFunction(() => /^how b/.test(document.querySelector('textarea.blank').value))
    await p.keyboard.press('Shift')
    await p.waitForFunction(() => document.querySelector('textarea.blank').value === 'how black holes form')
    await p.getByText('Demo running').waitFor({ state: 'hidden' })
    assert.equal(await p.evaluate(() => localStorage.getItem('openutils:prompts')), null, 'the demo was saved')
    const clip = () => p.evaluate(() => navigator.clipboard.readText())

    // Filling in, and the warning about what is missing.
    await topic.fill('tides\nand the moon')
    await p.getByLabel('world').selectOption('music')
    await p.getByRole('button', { name: 'Copy prompt' }).click()
    await p.getByText('Glad that helped').waitFor()
    assert.match(await clip(), /^Teach me tides\r?\nand the moon\. I already know school physics\.[\s\S]*from music,/)
    await topic.fill('')
    await p.getByText('Still empty: topic.').waitFor()
    await p.getByRole('button', { name: 'Close' }).click()

    // Versions: word by word, and back again without losing the newer text.
    await p.getByRole('button', { name: 'Code review' }).click()
    await p.getByRole('tab', { name: 'Versions (2)' }).click()
    await p.locator('.compare ins', { hasText: 'senior' }).waitFor()
    if (shots) await p.screenshot({ path: `${shots}/prompt-versions.png` })
    await p.getByRole('tab', { name: 'Edit' }).click()
    const editor = p.getByRole('textbox', { name: 'Prompt text' })
    await editor.fill('Be brief. {{code}} and {{code}}')
    await p.getByRole('tab', { name: 'Versions (2)' }).click()
    await p.getByRole('button', { name: 'Go back to this' }).last().click()
    await p.getByRole('tab', { name: 'Versions (3)' }).waitFor()
    await p.getByRole('button', { name: 'Go back to this' }).first().click()
    await p.getByRole('tab', { name: 'Fill in' }).click()
    await p.getByRole('textbox', { name: 'code', exact: true }).fill('x = 1')
    assert.equal(await p.getByRole('textbox', { name: 'code, repeated' }).inputValue(), 'x = 1')

    // A new prompt survives a reload, and what was typed into blanks does not.
    await p.getByRole('button', { name: 'New', exact: true }).click()
    await p.getByRole('textbox', { name: 'Prompt name' }).fill('Haiku')
    await editor.fill('Write a haiku about winter')
    await editor.press('Control+Shift+ArrowLeft')
    await p.getByRole('button', { name: 'Make a blank' }).click()
    await p.locator('.cm-blank', { hasText: '{{winter}}' }).waitFor()
    await p.waitForFunction(() => localStorage.getItem('openutils:prompts')?.includes('{{winter}}'))
    assert.ok(!(await p.evaluate(() => localStorage.getItem('openutils:prompts'))).includes('x = 1'), 'a filled-in value was saved')
    await p.reload()
    await p.getByRole('button', { name: 'Haiku' }).click()
    await p.getByRole('textbox', { name: 'winter' }).waitFor()

    // Share link, delete and undo, export and import.
    await p.getByRole('button', { name: 'Copy share link' }).click()
    await p.getByText('Link copied').waitFor()
    const link = await clip()
    const other = await browser.newContext()
    const guest = await other.newPage()
    await guest.goto(link)
    await guest.getByRole('textbox', { name: 'winter' }).waitFor()
    assert.ok(!guest.url().includes('#'))
    await other.close()
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export all' }).click()])
    const saved = await readFile(await file.path(), 'utf8')
    assert.equal(JSON.parse(saved).prompts.length, 7)
    await p.getByRole('button', { name: 'Delete' }).click()
    await p.getByRole('button', { name: 'Haiku' }).waitFor({ state: 'detached' })
    await p.getByRole('button', { name: 'Undo' }).click()
    await p.getByRole('button', { name: 'Haiku' }).waitFor()
    await p.getByRole('button', { name: 'Delete' }).click()
    await p.locator('input[type=file]').setInputFiles({ name: 'prompts.json', mimeType: 'application/json', buffer: Buffer.from(saved) })
    await p.getByText('Added 1 of 7.').waitFor()
    assert.equal(await p.getByRole('button', { name: 'Undo' }).count(), 0, 'undo would add a second copy')
    await p.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') })
    await p.getByText('x.json is not a JSON file').waitFor()
    await p.evaluate(() => scrollTo(0, 0))
  },
  '/architecture-diagram-builder': async (p) => {
    const part = (name) => p.locator('.arch-canvas').getByRole('button', { name })
    await p.getByText('Demo running').waitFor()
    await p.waitForTimeout(1600)
    if (shots) await p.screenshot({ path: `${shots}/arch-first.png` })
    await part('Orders database, Cloud SQL').waitFor()
    await part('Orders database, RDS. Down').waitFor({ timeout: 12000 })
    if (shots) await p.waitForTimeout(500), await p.screenshot({ path: `${shots}/arch-fail.png` })
    await p.keyboard.press('Shift')
    await p.getByText('Demo running').waitFor({ state: 'hidden' })
    assert.equal(await p.evaluate(() => localStorage.getItem('openutils:diagram')), null, 'the demo was saved')

    // One click moves everything to another cloud, and undo brings it back.
    await p.getByRole('button', { name: 'Google Cloud', exact: true }).click()
    await part('New orders, Pub/Sub').waitFor()
    await p.getByRole('button', { name: 'Undo' }).click()
    await part('New orders, SQS').waitFor()
    await p.getByRole('button', { name: 'Add Lambda' }).waitFor()

    // AWS shows its own icons, and they travel inside the saved picture. Other clouds use ours.
    await p.getByRole('link', { name: 'CC BY-ND 2.0' }).first().waitFor()
    assert.ok(await p.locator('.arch-canvas image').count() > 5)
    assert.ok(await p.evaluate(async () => (await Promise.all([...document.querySelectorAll('.arch-canvas image')].map(async (e) => { const i = new Image(); i.src = e.getAttribute('href'); await i.decode(); return i.naturalWidth }))).every((w) => w === 64)), 'an AWS icon did not load')
    const [aws] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save as SVG' }).click()])
    const awsText = await readFile(await aws.path(), 'utf8')
    assert.ok(awsText.includes('data:image/png;base64,') && awsText.includes('CC BY-ND 2.0') && !awsText.includes('href="/assets'), 'the icons or their credit are missing from the file')
    const [awsPng] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save picture' }).click()])
    if (shots) await awsPng.saveAs(`${shots}/arch-aws.png`)
    await p.getByText('Glad that helped').waitFor()
    await p.getByRole('button', { name: 'Close' }).click()
    await p.getByRole('button', { name: 'Azure', exact: true }).click()
    assert.equal(await p.locator('.arch-canvas image').count(), 0)
    if (shots) await p.waitForTimeout(500), await p.screenshot({ path: `${shots}/arch-azure.png` })
    await p.getByRole('button', { name: 'Undo' }).click()

    // What breaks.
    await part(/^New orders/).click()
    await p.getByRole('button', { name: 'If this fails' }).click()
    await p.getByText('Send receipt would have nothing to do.').waitFor()
    await part(/^Send receipt.*Idle/).waitFor()
    await part(/^Orders,.*Affected/).waitFor()
    if (shots) await p.waitForTimeout(400), await p.screenshot({ path: `${shots}/arch-pick.png`, fullPage: true })

    // Drag a part onto an empty canvas, add another with a click, and connect them by dragging.
    await p.getByLabel('Start from').selectOption('Empty canvas')
    await p.getByRole('button', { name: 'Add Lambda' }).waitFor()
    await p.getByRole('button', { name: 'Plain', exact: true }).click()
    await p.getByRole('searchbox', { name: 'Find a part' }).fill('lambda')
    const canvas = await p.locator('.arch-canvas').boundingBox()
    const drag = async (from, to) => { await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x - 20, to.y, { steps: 4 }); await p.mouse.move(to.x, to.y); await p.mouse.up() }
    const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })
    await drag(center(await p.getByRole('button', { name: 'Add Function' }).boundingBox()), { x: canvas.x + 200, y: canvas.y + 200 })
    await part('Function').waitFor()
    await p.getByRole('searchbox', { name: 'Find a part' }).fill('dynamo')
    await p.getByRole('button', { name: 'Add Document database' }).click()
    await part('Document database').waitFor()
    await p.waitForTimeout(700)
    await part('Function').hover()
    await drag(center(await p.locator('[data-port=n1] circle').last().boundingBox()), center(await p.locator('[data-card=n2]').boundingBox()))
    await part('Function. Calls Document database').waitFor()
    assert.equal(await p.locator('g.arch-in:has(> [aria-label^="Line from"])').evaluate((g) => getComputedStyle(g).animationDelay), '0s', 'a new line should appear at once')

    // Moving a part is one undo step, and the arrow keys work too.
    const place = () => p.evaluate(() => { const m = document.querySelector('[data-card=n2]').closest('.arch-card').transform.baseVal[0].matrix; return [m.e, m.f] })
    const was = await place()
    const from = center(await p.locator('[data-card=n2]').boundingBox())
    await drag(from, { x: from.x + 40, y: from.y + 90 })
    assert.ok((await place())[1] > was[1] + 50, 'the part did not move')
    await p.getByRole('button', { name: 'Undo' }).click()
    assert.deepEqual(await place(), was, 'one undo should take back the whole drag')
    await p.locator('[data-card=n2]').focus()
    await p.keyboard.press('ArrowDown')
    assert.deepEqual(await place(), [was[0], was[1] + 10])
    await p.getByLabel('Name', { exact: true }).fill('<b>Users & co</b>')
    await part('<b>Users & co</b>, Document database').waitFor()

    // Pictures: no controls in the file, and the PNG really has something on it.
    const grab = async (name) => { const [f] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name }).click()]); return readFile(await f.path()) }
    const drawn = String(await grab('Save as SVG'))
    assert.ok(drawn.includes('&lt;b&gt;Users &amp; co') && drawn.includes('data:font/woff2'), 'the SVG is missing its text or font')
    assert.ok(!/data-ui|tabindex|animateMotion|arch-dots/.test(drawn), 'the SVG still has controls in it')
    const png = await grab('Save picture')
    if (shots) await (await import('node:fs/promises')).writeFile(`${shots}/arch-saved.png`, png)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    const colors = await p.evaluate(async (b64) => {
      const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))]))
      const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')
      c.drawImage(bmp, 0, 0)
      return new Set(new Uint32Array(c.getImageData(0, 0, bmp.width, bmp.height).data.buffer)).size
    }, png.toString('base64'))
    assert.ok(colors > 20, `the picture has only ${colors} colors`)

    // Kept after a reload, shared by link, saved and opened as a file.
    await p.reload()
    await part('<b>Users & co</b>, Document database').waitFor()
    await p.getByRole('button', { name: 'Copy share link' }).click()
    await p.getByText('Link copied').waitFor()
    const other = await browser.newContext()
    const guest = await other.newPage()
    await guest.goto(await p.evaluate(() => navigator.clipboard.readText()))
    await guest.getByRole('button', { name: '<b>Users & co</b>, Document database' }).waitFor()
    assert.ok(!guest.url().includes('#'))
    await other.close()
    const json = await grab('Save as JSON')
    await p.getByLabel('Start from').selectOption('Ask your documents')
    await part(/^Find passages/).waitFor()
    if (shots) await p.waitForTimeout(1600), await p.screenshot({ path: `${shots}/arch-docs.png` })
    await p.locator('input[type=file]').setInputFiles({ name: 'd.json', mimeType: 'application/json', buffer: json })
    await p.getByText('Opened Untitled.').waitFor()
    await p.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('[]') })
    await p.getByText('x.json is not a diagram').waitFor()

    // Mermaid has to accept what this page writes, including the awkward name and a zone.
    await p.getByLabel('Start from').selectOption('Online shop')
    await part(/^Baskets/).click()
    await p.getByLabel('Name', { exact: true }).fill('Baskets "#1" <b>')
    await p.getByRole('button', { name: 'Write about it in Markdown Studio' }).click()
    await p.waitForFunction(() => document.querySelector('.diagram svg')?.textContent.replace(/\s/g, '').includes('Baskets"#1"<b>(ElastiCache)'), null, { timeout: 15000 })
    await p.goBack()
    await part(/^Baskets/).waitFor()
    await p.getByLabel('Start from').selectOption('Live delivery tracking')
    await p.getByRole('button', { name: 'Dark paper' }).click()
    await p.evaluate(() => scrollTo(0, 0))
    await p.waitForTimeout(1500)
  },
  '/focus-dashboard': async (p) => {
    const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('openutils:focus')))
    const timer = p.getByRole('timer').first()
    await p.getByText('Demo running').waitFor()
    if (shots) await p.screenshot({ path: `${shots}/focus-first.png` })
    await p.waitForFunction(() => parseFloat(document.querySelector('.face').textContent) < 13)
    if (shots) await p.screenshot({ path: `${shots}/focus-half.png` })
    await p.keyboard.press('Shift')
    await p.getByText('Demo running').waitFor({ state: 'hidden' })
    assert.equal(await timer.textContent(), '25:00')
    await p.getByRole('checkbox', { name: 'Done: Plan the garden bed' }).check()
    assert.equal(await kept(), null, 'the example was saved')

    // The first real change clears the example.
    await p.getByRole('textbox', { name: 'New task' }).fill('Write <b>the</b> report')
    await p.keyboard.press('Enter')
    await p.getByText('This is your own day now').waitFor()
    assert.equal(await p.getByText('Reply to Ines').count(), 0)
    await p.getByRole('textbox', { name: 'New task' }).fill('Send it')
    await p.keyboard.press('Enter')
    await p.getByRole('textbox', { name: 'New habit' }).fill('Walk')
    await p.keyboard.press('Enter')
    await p.getByRole('button', { name: 'Walk, today' }).click()

    // It counts down, shows in the tab, and Space pauses it.
    await p.getByRole('button', { name: 'Start', exact: true }).click()
    await p.waitForFunction(() => /^24:5\d Write <b>/.test(document.title))
    await p.evaluate(() => document.activeElement.blur())
    await p.keyboard.press('Space')
    await p.getByRole('button', { name: 'Go on' }).waitFor()
    const still = await timer.textContent()
    await p.waitForTimeout(1300)
    assert.equal(await timer.textContent(), still, 'a paused timer moved')
    assert.match(await p.title(), /Pomodoro/)
    await p.getByRole('button', { name: 'Go on' }).click()

    // Another tab follows along.
    const twin = await p.context().newPage()
    await twin.goto(p.url())
    await twin.getByRole('button', { name: 'Pause' }).click()
    await p.getByRole('button', { name: 'Go on' }).click()
    await twin.getByRole('button', { name: 'Pause' }).waitFor()
    await twin.close()

    // A reload keeps it running. Then the time runs out.
    await p.reload()
    await p.getByRole('button', { name: 'Pause' }).waitFor()
    if (shots) await p.screenshot({ path: `${shots}/focus-run.png` })
    await p.clock.setFixedTime(Date.now() + 26 * 60_000)
    await p.getByText('Glad that helped').waitFor()
    await p.getByRole('button', { name: 'Close' }).click()
    assert.equal(await timer.textContent(), '05:00')
    await p.getByText('1 of 4 until a long break').waitFor()
    const day = await kept()
    assert.deepEqual([day.log.length, day.log[0].minutes, day.log[0].name], [1, 25, 'Write <b>the</b> report'])
    await p.getByRole('region', { name: 'Your focus' }).getByText('1 h 15 min to go').waitFor()

    // A session that ends while the page is closed is recorded when it opens again.
    await p.getByRole('button', { name: 'Focus', exact: true }).click()
    await p.getByRole('button', { name: 'Start', exact: true }).click()
    await p.clock.setFixedTime(Date.now() + 26 * 60_000 + 40 * 60_000)
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('openutils:focus')).log.length === 2)

    // Settings, deleting with a way back, and a copy that can be opened again.
    await p.getByText('Settings and backup').click()
    await p.getByLabel('Focus, minutes').fill('50')
    await p.keyboard.press('Tab')
    await p.getByRole('button', { name: 'Focus', exact: true }).click()
    assert.equal(await timer.textContent(), '50:00')
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save a copy' }).click()])
    const copy = await readFile(await file.path())
    await p.getByRole('button', { name: 'Delete everything' }).click()
    await p.getByText('Nothing here yet.').waitFor()
    await p.getByRole('button', { name: 'Undo' }).click()
    await p.getByText('Send it').waitFor()
    await p.getByRole('button', { name: 'Delete Send it' }).click()
    await p.getByText('Deleted Send it.').waitFor()
    await p.locator('input[type=file]').setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer: copy })
    await p.getByRole('button', { name: 'Send it', exact: true }).waitFor()
    await p.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
    await p.getByText('x.json is not a copy').waitFor()
    await p.evaluate(() => scrollTo(0, 0))
  },
  '/regex-playground': async (p) => {
    if (shots) await p.screenshot({ path: `${shots}/regex-first.png` })
    await p.getByText('Demo running').waitFor()
    await p.waitForTimeout(5600)
    await p.keyboard.press('Shift')
    assert.match(await p.getByRole('textbox', { name: 'Pattern', exact: true }).inputValue(), /@.*\)\+$/, 'taking over left half a pattern')
    await p.getByText('Demo running').waitFor({ state: 'hidden' })
    await p.getByLabel('Start from').selectOption({ label: 'ISO date' })
    await p.getByText('2 matches').waitFor()
    await p.getByText('4 of 4 pass').or(p.getByText('3 of 3 pass')).waitFor()
    await p.locator('.cm-hit-0', { hasText: '2026-03-14' }).waitFor()
    assert.equal(await p.locator('.cm-hit-0').count(), 1)
    await p.getByRole('textbox', { name: 'Pattern', exact: true }).fill('^(a+)+$')
    await p.getByRole('textbox', { name: 'Text to test the pattern on' }).fill('a'.repeat(40) + '!')
    await p.getByText('Stopped after 1.5 seconds').waitFor({ timeout: 6000 })
    await p.getByRole('textbox', { name: 'Pattern', exact: true }).fill('a{3}')
    await p.getByText('13 matches').waitFor()
  },
  '/cron-builder': async (p) => {
    await p.getByText('Next run in').waitFor()
    await p.getByRole('img', { name: /^The next seven days/ }).waitFor()
    if (shots) await p.screenshot({ path: `${shots}/cron-first.png` })
    await p.getByText('8 runs on each day').waitFor()
    if (shots) await p.screenshot({ path: `${shots}/cron-tour.png` })
    await p.getByLabel('Cron expression').fill('30 9 * * 1-5')
    await p.getByText('Demo running').waitFor({ state: 'hidden' })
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
    await p.getByText('5 rows').waitFor()
    await p.waitForTimeout(900)
    if (shots) await p.screenshot({ path: `${shots}/sql-first.png` })
    await p.keyboard.press('Shift')
    await p.getByLabel('Load an example query').selectOption('0')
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
    if (shots) await p.screenshot({ path: `${shots}/api-first.png` })
    await p.getByLabel('Method').selectOption('POST')
    await p.getByRole('textbox', { name: 'URL' }).fill('api.example.test/orders')
    await p.getByRole('tab', { name: 'Query', exact: true }).waitFor()
    await p.getByRole('tab', { name: 'Body' }).first().click()
    await p.getByRole('textbox', { name: 'Request body' }).fill('{"qty":2}')
    await p.getByRole('button', { name: 'Send' }).click()
    await p.getByText('back in').waitFor()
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

// Pages about one job open the tool ready for it.
const tool = (p, name) => p.getByRole('group', { name: 'Tools' }).getByRole('button', { name, exact: true, pressed: true })
Object.assign(checks, {
  '/github-profile-widget': async (p) => {
    await p.getByRole('button', { name: 'A few years in' }).click()
    assert.match(await p.locator('figure [role=img]').first().getAttribute('aria-label'), /drawn as a city skyline/)
    await p.getByRole('button', { name: 'Make mine' }).click()
    assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'GitHub username')
    const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' }
    await p.route('https://avatars.githubusercontent.com/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }))
    await p.route('https://api.github.com/**', (r) => r.fulfill({ headers: cors, json: /events/.test(r.request().url()) ? [] : /repos/.test(r.request().url())
      ? [{ id: 1, name: 'one', html_url: 'https://github.com/bo/one', created_at: '2025-03-01T00:00:00Z', pushed_at: '2025-05-01T00:00:00Z', stargazers_count: 7, forks_count: 0, language: 'Go', topics: [], fork: false }]
      : { login: 'bo', name: 'Bo', avatar_url: 'https://avatars.githubusercontent.com/u/1', html_url: 'https://github.com/bo', public_repos: 1, followers: 1, created_at: '2024-02-01T00:00:00Z' } }))
    await p.keyboard.type('bo')
    await p.keyboard.press('Enter')
    await p.getByText('Create a repository').waitFor()
    const design = p.getByRole('group', { name: 'Design' })
    assert.equal(await design.getByRole('button').count(), 6)
    // One repository: the garden suits it.
    assert.equal(await design.getByRole('button', { name: 'Suggested for you' }).textContent(), 'GardenSuggested for you')
    assert.equal(await design.getByRole('button', { name: 'Garden' }).getAttribute('aria-pressed'), 'true')
    // Pointing at a flower says which repository it is.
    await p.waitForTimeout(1200)
    await p.locator('figure [data-repo]').first().hover({ force: true })
    await p.getByRole('tooltip').getByText('Created March 2025').waitFor()
    await p.mouse.move(2, 2)
    assert.equal(await p.getByRole('tooltip').count(), 0)
    await design.getByRole('button', { name: 'Rings only' }).click()
    await p.getByRole('button', { name: 'Dark', exact: true }).click()
    await p.getByRole('button', { name: 'Still', exact: true }).click()
    await p.getByRole('button', { name: 'See the code' }).click()
    const code = await p.getByRole('textbox', { name: 'Code for your README' }).inputValue()
    assert.match(code, /card\/bo\.svg\?look=rings&amp;still=1&amp;name=Bo&amp;s=1_/)
    assert.equal(await p.locator('figure svg').count(), 1)
    // The picture itself comes from the server, which only the deployed site has.
    if (!base.includes('localhost')) {
      const r = await p.request.get(base + new URL(/src="([^"]+)"/.exec(code)[1].replaceAll('&amp;', '&')).href.replace('https://openutils.vercel.app', ''))
      assert.equal(r.status(), 200)
      assert.match(r.headers()['content-type'], /svg/)
      assert.match(await r.text(), /class="r"/)
      for (const look of ['garden', 'stars', 'skyline', 'languages']) assert.match(await (await p.request.get(`${base}/card/torvalds.svg?look=${look}`)).text(), /drawn as [a-z ]+"/)
    }
  },
  '/json-diff': async (p) => {
    await p.getByText('2 differences').waitFor()
    await p.getByRole('link', { name: 'JSON Studio' }).first().waitFor()
  },
  '/json-to-csv': async (p) => {
    await p.getByRole('columnheader', { name: 'stock.shelf' }).waitFor()
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download', exact: true }).click()])
    assert.ok(String(await readFile(await file.path())).startsWith('title,author,price'))
    await p.getByRole('button', { name: 'Close' }).click()
  },
  '/jsonpath-tester': async (p) => {
    await p.getByText('2 matches').waitFor()
    // A share link made here opens here.
    await p.getByRole('textbox', { name: 'Query' }).fill('$..author')
    await p.getByText('3 matches').waitFor()
  },
  '/color-palette-generator': async (p) => {
    await tool(p, 'Palette').waitFor()
    await p.getByRole('textbox', { name: 'Your color', exact: true }).fill('#0a56b8')
    await p.getByText('#0a56b8').first().waitFor()
  },
  '/css-gradient-generator': async (p) => { await tool(p, 'Gradient').waitFor(); await p.getByRole('button', { name: 'Copy gradient' }).click() },
  '/contrast-checker': async (p) => {
    await tool(p, 'Contrast').waitFor()
    await p.getByRole('textbox', { name: 'Background color', exact: true }).fill('#ffffff')
    await p.getByRole('textbox', { name: 'Text color', exact: true }).fill('#999999')
    await p.getByText('Fails').first().waitFor()
    await p.getByText('Smallest change that reaches 4.5').waitFor()
  },
  '/box-shadow-generator': async (p) => { await tool(p, 'Shadow').waitFor(); await p.getByRole('button', { name: 'Copy shadow' }).waitFor() },
  '/border-radius-generator': async (p) => { await tool(p, 'Corners').waitFor(); await p.getByRole('button', { name: 'Copy corners' }).waitFor() },
  '/svg-optimizer': async (p) => {
    await tool(p, 'SVG').waitFor()
    await p.getByText('no visible difference').waitFor()
    assert.equal(await p.getByRole('textbox', { name: 'Your color', exact: true }).count(), 0)
  },
  '/sql-formatter': async (p) => {
    const lines = () => p.locator('.cm-line').count()
    const before = await lines()
    await p.getByRole('button', { name: 'Format', exact: true }).click()
    await p.waitForFunction((n) => document.querySelectorAll('.cm-line').length > n + 10, before)
  },
  '/sql-converter': async (p) => {
    await p.getByText("COALESCE").first().waitFor()
    await p.getByText('Changed LEN to LENGTH').waitFor()
  },
})

/** What search engines and chat apps read. */
async function readable(page, path) {
  const r = await page.evaluate(() => ({
    canonical: document.querySelector('link[rel=canonical]')?.href, image: document.querySelector('meta[property="og:image"]')?.content, h1: document.querySelector('h1')?.textContent,
    data: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent))[0]['@graph'], dead: [...document.querySelectorAll('footer nav a')].length,
  }))
  assert.equal(new URL(r.canonical).pathname, path)
  assert.equal((await page.request.get(base + new URL(r.image).pathname)).status(), 200, 'no preview picture')
  assert.ok(r.h1?.trim(), 'no heading')
  assert.ok(path === '/' ? r.data[0]['@type'] === 'WebSite' : r.data[1].itemListElement.at(-1).item.endsWith(path))
  assert.equal(r.dead, 25)
}

async function visit(path, check) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const problems = []
  const waiting = new Set()
  page.on('request', (r) => waiting.add(r))
  for (const e of ['requestfinished', 'requestfailed']) page.on(e, (r) => waiting.delete(r))
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()))
  try {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await readable(page, path)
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
    console.log(`FAIL  ${path}\n${e.message}\n${problems.join('\n')}${waiting.size ? `\nstill loading: ${[...waiting].map((r) => r.url()).join(' ')}` : ''}`)
    if (shots) await page.screenshot({ path: `${shots}/fail${path.replace('/', '-')}.png` })
    return false
  } finally {
    await context.close()
  }
}

// A few pages at a time, so that timers and animations are not starved.
const only = process.env.ONLY
const queue = Object.entries(checks).filter(([path]) => !only || only.split(',').includes(path.slice(1)))
const results = []
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let next; (next = queue.shift()); ) results.push(await visit(...next))
}))
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
