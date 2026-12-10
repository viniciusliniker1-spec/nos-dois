import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
export const { chromium } = require('playwright')
// Portas: `npm run preview` serve o build em 4173 (E2E de cada jogo usa essa, no modo demo);
// 4174 fica reservada para o app "ao vivo" (e2e/supabase-live.mjs). Se vários agentes rodarem ao mesmo tempo,
// cada um sobe o seu `vite preview --port <outra>` e passa BASE_URL=http://localhost:<outra>/
export const BASE = process.env.BASE_URL || 'http://localhost:4173/'

export async function launch(opts = {}) {
  const browser = await chromium.launch({ args: ['--no-sandbox'] })
  const context = await browser.newContext({ locale: 'pt-BR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...opts })
  return { browser, context }
}
export const t = (page, id) => page.getByTestId(id)

export async function criarCasal(context, nome) {
  const a = await context.newPage()
  await a.goto(BASE)
  await t(a, 'comecar').click()
  await t(a, 'apelido').fill(nome)
  await t(a, 'apelido-ok').click()
  await t(a, 'criar').click()
  await t(a, 'codigo-casal').waitFor()
  const code = (await t(a, 'codigo-casal').textContent()).trim()
  return { page: a, code }
}
export async function entrarCasal(context, nome, code) {
  const b = await context.newPage()
  await b.goto(BASE)
  await t(b, 'comecar').click()
  await t(b, 'apelido').fill(nome)
  await t(b, 'apelido-ok').click()
  await t(b, 'tenho-codigo').click()
  await t(b, 'codigo').fill(code)
  await t(b, 'entrar').click()
  return b
}
/** segura o objetivo secreto e devolve o texto */
export async function lerSegredo(page) {
  const el = t(page, 'segredo').first()
  const box = await el.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  const txt = await t(page, 'segredo-texto').textContent()
  await page.mouse.up()
  return txt.trim()
}
export async function irParaJogo(pages) {
  for (const p of pages) { await t(p, 'jogo-narradores').click() }
}
export async function falante(pages) {
  for (let i = 0; i < 60; i++) {
    for (const p of pages) if (await t(p, 'frase').isVisible().catch(() => false)) return p
    await pages[0].waitForTimeout(100)
  }
  throw new Error('ninguém está na vez')
}
export async function passar(pages, texto) {
  const p = await falante(pages)
  await t(p, 'frase').fill(texto)
  await t(p, 'passar').click()
  return p
}
export async function ambosProntos(pages) {
  for (const p of pages) await t(p, 'pronto').click()
  for (const p of pages) await t(p, 'historia').waitFor()
}

// ---------- relógio simulado (só modo demo) -------------------------------------------------------------
// O app lê `localStorage.__clock_offset_ms` (src/lib/clock.ts). Como as duas abas do E2E dividem o mesmo
// localStorage, mexer no relógio de uma muda o das duas; o evento 'nd:clock' faz a tela reavaliar.
/** Define o relógio do app para `date` (Date, ms ou string ISO) em TODAS as abas abertas do contexto. */
export async function setClock(context, date) {
  const target = new Date(date).getTime()
  for (const page of context.pages()) {
    await page.evaluate((target) => {
      localStorage.setItem('__clock_offset_ms', String(target - Date.now()))
      window.dispatchEvent(new Event('nd:clock'))
    }, target).catch(() => {})
  }
}
/** Adianta o relógio `ms` milissegundos a partir do deslocamento atual. */
export async function advanceClock(context, ms) {
  const [first] = context.pages()
  const cur = Number(await first.evaluate(() => localStorage.getItem('__clock_offset_ms') || 0))
  for (const page of context.pages()) {
    await page.evaluate(([cur, ms]) => {
      localStorage.setItem('__clock_offset_ms', String(cur + ms))
      window.dispatchEvent(new Event('nd:clock'))
    }, [cur, ms]).catch(() => {})
  }
}
/** Volta ao relógio real. */
export async function resetClock(context) {
  for (const page of context.pages()) await page.evaluate(() => { localStorage.removeItem('__clock_offset_ms'); window.dispatchEvent(new Event('nd:clock')) }).catch(() => {})
}
/** Gera um JPEG de verdade (retângulo colorido, `w`x`h`) no navegador e devolve o objeto para `setInputFiles`. */
export async function fotoFalsa(page, { cor = '#ee7b6a', w = 2400, h = 1800, nome = 'foto.jpg' } = {}) {
  const b64 = await page.evaluate(([cor, w, h]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d'); g.fillStyle = cor; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 4, h / 4, w / 2, h / 2)
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]
  }, [cor, w, h])
  return { name: nome, mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') }
}
