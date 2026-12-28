// Tells Bing and other search engines that use IndexNow which pages exist. Google does not use it.
// Usage: node scripts/indexnow.mjs. Run it after a deploy that adds pages or changes their text.
const site = 'https://openutils.vercel.app'
const key = 'b586456faaa4c895b7a6cda472a4908a' // Public by design: it only proves that we can put a file on the site.
const urlList = [...(await (await fetch(`${site}/sitemap.xml`)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
const r = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${key}.txt`, urlList }),
})
console.log(`${urlList.length} pages, answer ${r.status} ${await r.text()}`)
if (!r.ok) process.exit(1)
