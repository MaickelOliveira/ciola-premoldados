// Read-only smoke check for the built site. Usage: node deploy/verify.mjs <origin>
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const origin = new URL(process.argv[2])
const page = await fetch(origin, { redirect: 'error', signal: AbortSignal.timeout(15000) })
assert.equal(page.status, 200)
const csp = page.headers.get('content-security-policy') || ''
const scripts = csp.split(';').map(s => s.trim()).find(s => s.startsWith('script-src '))
assert.ok(scripts && scripts.includes("'self'") && !scripts.includes('unsafe-'))
for (const directive of ["default-src 'none'", "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'", "object-src 'none'", "script-src-attr 'none'"]) {
  assert.ok(csp.split(';').map(s => s.trim()).includes(directive), directive)
}
assert.equal(page.headers.get('x-frame-options'), 'DENY')
assert.equal(page.headers.get('x-content-type-options'), 'nosniff')
assert.equal(page.headers.get('x-powered-by'), null)
assert.ok(page.headers.get('permissions-policy')?.includes('camera=()'))
assert.equal(page.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
const html = await page.text()
const inline = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
  .filter(([, body]) => body.trim() && !body.includes('</script>'))
let verified = 0
for (const [, body] of inline) {
  const hash = createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64')
  assert.ok(scripts.includes("'sha256-" + hash + "'"), 'Missing script hash')
  verified++
}
assert.ok(verified > 0)
const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
const card = body.match(/<section\b[^>]*id="lajes"[^>]*>([\s\S]*?)<\/section>/)?.[1]
const photo = '/images/obras/obra-instalacao-vigotas.jpg'
assert.equal(card?.match(/<img\b[^>]*src="([^"]+)"/)?.[1], photo)
const links = [...body.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href.split('?')[0])
for (const [prefix, expected] of [['https://wa.me/', '5544998320510'], ['tel:', '+5544998320510'], ['mailto:', 'vendas@ciolapremoldados.com.br']]) {
  assert.deepEqual(links.filter(url => url.startsWith(prefix)), [prefix + expected, prefix + expected])
}
const image = await fetch(new URL(photo, origin), { redirect: 'error', signal: AbortSignal.timeout(15000) })
assert.equal(image.status, 200)
assert.deepEqual(Buffer.from(await image.arrayBuffer()), await readFile('public' + photo))
console.log('OK', origin.origin, 'headers,', verified, 'inline scripts, 6 contact links and exact photo')
