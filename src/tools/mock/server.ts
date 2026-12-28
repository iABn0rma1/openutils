import type { Project } from './project'
import runtime from './runtime.js?raw'

export const FILE = 'mock-server.mjs'

/** One file that runs with Node.js and nothing else. */
export function serverFile(project: Project, now = Date.now()): string {
  // The page uses the same runtime, so the file behaves exactly like the preview.
  const config = { ...project, endpoints: project.endpoints }
  return `#!/usr/bin/env node
// ${project.name.replace(/[\r\n\u2028\u2029]/g, ' ')}: a mock API made with OpenUtils (https://openutils.vercel.app/mock-api-generator)
//
//   node ${FILE}              starts on http://localhost:4000
//   PORT=8080 node ${FILE}    uses another port
//   HOST=0.0.0.0 node ${FILE} accepts requests from other machines
//
// Needs Node.js 20 or later. Changes are kept in memory until you restart it.
// POST /__reset brings the original data back.

import { createServer } from 'node:http'

const config = ${JSON.stringify(config, null, 2)}

${runtime.trim()}

const mock = createMock(config, { now: ${now} })
const port = Number(process.env.PORT ?? 4000)
const host = process.env.HOST ?? '127.0.0.1'
const LIMIT = 1_000_000

const server = createServer(async (req, res) => {
  const started = Date.now()
  const send = (status, headers, body) => {
    res.writeHead(status, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': '*, Location, X-Total-Count',
      ...headers,
    })
    res.end(req.method === 'HEAD' ? undefined : body)
    if (req.method !== 'OPTIONS') console.log(\`\${status}  \${req.method.padEnd(6)} \${req.url}  \${Date.now() - started} ms\`)
  }
  if (req.method === 'OPTIONS')
    return send(204, {
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] ?? '*',
      'Access-Control-Allow-Private-Network': 'true',
      'Access-Control-Max-Age': '600',
    })
  const chunks = []
  let size = 0
  try {
    for await (const c of req) {
      size += c.length
      if (size <= LIMIT) chunks.push(c)
    }
  } catch {
    return
  }
  const json = { 'Content-Type': 'application/json; charset=utf-8' }
  if (size > LIMIT) return send(413, json, '{"error":"The request body is over 1 MB."}')
  if (req.method === 'POST' && req.url === '/__reset') {
    mock.reset()
    return send(204, {})
  }
  const reply = mock.handle({ method: req.method, url: req.url, body: Buffer.concat(chunks).toString('utf8') })
  if (reply.delay) await new Promise((r) => setTimeout(r, reply.delay))
  send(reply.status, reply.headers, reply.body)
})

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? \`Port \${port} is already in use. Try PORT=\${port + 1} node ${FILE}\` : e.message)
  process.exit(1)
})
server.listen(port, host, () => {
  console.log(\`\${config.name} is running at http://localhost:\${server.address().port}\\n\`)
  for (const e of config.endpoints) console.log(\`  \${e.method.padEnd(6)} \${e.path}\`)
  console.log('\\nPress Ctrl+C to stop.\\n')
})
`
}
