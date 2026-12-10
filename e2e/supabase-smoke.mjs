// Supabase real: dois navegadores separados abrem cada jogo novo e checam erros de JS e de rede.
import { chromium, t, criarCasal, entrarCasal } from './helpers.mjs'
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined
const mk = async () => { const b = await chromium.launch({ args: ['--no-sandbox'], proxy }); return [b, await b.newContext({ locale: 'pt-BR', viewport: { width: 390, height: 844 } })] }
const [b1, c1] = await mk(), [b2, c2] = await mk()
const errs = [], bad = []
const watch = (p, n) => { p.on('pageerror', e => errs.push(`${n}: ${e.message}`)); p.on('response', r => { if (r.url().includes('supabase.co') && r.status() >= 400) bad.push(`${n} ${r.status()} ${r.url().split('.co')[1].slice(0,90)}`) }) }
const { page: a, code } = await criarCasal(c1, 'Ana'); watch(a, 'A')
const b = await entrarCasal(c2, 'Beto', code); watch(b, 'B')
await t(a, 'jogo-narradores').waitFor({ timeout: 20000 }); await t(b, 'jogo-narradores').waitFor({ timeout: 20000 })
const nomes = { detetive: 'Detetive', leilao: 'Leilão', bolao: 'Bolão', cozinha: 'Cozinha', encontro: 'Encontro' }
for (const [id, nome] of Object.entries(nomes)) {
  for (const p of [a, b]) { await p.goto(process.env.BASE_URL + `#/jogo/${id}`); await p.getByText(nome).first().waitFor({ timeout: 20000 }) }
  await a.waitForTimeout(2500)
  await a.screenshot({ path: `/tmp/claude-0/s/165616689686/scratchpad/live-${id}.png` })
  console.log('OK', id, 'abriu nos dois')
}
for (const r of ['#/', '#/loja', '#/album', '#/placar', '#/ajustes']) { await a.goto(process.env.BASE_URL + r); await a.waitForTimeout(1500) }
console.log('erros JS:', errs.length ? errs : 'nenhum'); console.log('respostas >=400 do Supabase:', bad.length ? bad : 'nenhuma')
await b1.close(); await b2.close()
