import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

// Vinext prerenders this page. The worker entry depends on the Cloudflare runtime.
const page = await readFile(new URL("../dist/client/index.html", import.meta.url), "utf8");
const html = page.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

test("renders the Ciola metadata for production", () => {
  assert.match(html, /<html lang="pt-BR"/);
  assert.match(html, /<title>Ciola Pré-Moldados [^<]+<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+Campo Mourão/);
  assert.doesNotMatch(html, /<meta [^>]*name="codex-preview"/i);
});

test("uses the installed concrete joists photo in the first slab card", () => {
  const slabs = html.match(/<section\b[^>]*id="lajes"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(slabs, "Missing slab section");
  assert.equal(slabs.match(/<img\b[^>]*src="([^"]+)"/)?.[1], "/images/obras/obra-instalacao-vigotas.jpg");
  assert.match(slabs, /Montagem da laje em obra, com vigotas de concreto/);
});

test("all contact links use the published sales account", () => {
  const targets = [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1].split("?")[0]);
  const contacts = targets.filter((url) => /^(?:mailto:|tel:)|wa\.me|whatsapp\.com/.test(url));
  assert.deepEqual(contacts.sort(), [
    "https://wa.me/5544998320510",
    "https://wa.me/5544998320510",
    "mailto:vendas@ciolapremoldados.com.br",
    "mailto:vendas@ciolapremoldados.com.br",
    "tel:+5544998320510",
    "tel:+5544998320510",
  ]);
});
