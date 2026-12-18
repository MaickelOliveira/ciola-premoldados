// The only inline scripts allowed are the ones emitted by this static build.
// Use the exact HTML bytes for the digest, including leading/trailing whitespace.
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const hashes = new Set()
const pages = (await readdir('out', { recursive: true })).filter(file => file.endsWith('.html'))
if (!pages.includes('index.html')) throw new Error('Missing static homepage')

for (const page of pages) {
  const html = await readFile(join('out', page), 'utf8')
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/i.test(attrs)) {
      if (!/\bsrc=["']\/_next\/static\//i.test(attrs)) throw new Error('Unexpected external script in ' + page)
      continue
    }
    if (!body.trim()) continue
    const digest = createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64')
    hashes.add("'sha256-" + digest + "'")
  }
}

const template = await readFile('deploy/Caddyfile', 'utf8')
if (!hashes.size || !template.includes('__INLINE_SCRIPT_HASHES__')) throw new Error('Missing CSP hashes')
const config = template.replace('__INLINE_SCRIPT_HASHES__', [...hashes].sort().join(' '))
if (Buffer.byteLength(config) > 8000) throw new Error('Split CSP by page before adding more inline scripts')
await writeFile('Caddyfile.generated', config)
console.log('Static export verified:', pages.length, 'pages,', hashes.size, 'CSP hashes')
