import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
export const { chromium } = require('playwright')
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
