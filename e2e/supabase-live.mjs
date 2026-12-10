// Teste contra o Supabase real: dois navegadores separados (como dois celulares).
import { BASE as _B, chromium, t, criarCasal, entrarCasal, lerSegredo, irParaJogo, passar, ambosProntos } from './helpers.mjs'
const BASE = process.env.BASE_URL || 'http://localhost:4174/'
process.env.BASE_URL = BASE
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined
const mk = async () => { const b = await chromium.launch({ args: ['--no-sandbox'], proxy }); return [b, await b.newContext({ locale: 'pt-BR', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })] }
const [b1, c1] = await mk(), [b2, c2] = await mk()
const errs = []
const ok = (m) => console.log('OK', m)
try {
  const { page: a, code } = await criarCasal(c1, 'Ana')
  a.on('pageerror', e => errs.push(e.message))
  ok('casal criado ' + code)
  const b = await entrarCasal(c2, 'Beto', code)
  b.on('pageerror', e => errs.push(e.message))
  await t(a, 'jogo-narradores').waitFor({ timeout: 15000 }); ok('A viu B entrar (tempo real de membros)')
  await t(b, 'jogo-narradores').waitFor({ timeout: 15000 })
  const pages = [a, b]
  await irParaJogo(pages)
  await t(a, 'nova-historia').waitFor({ timeout: 15000 }); await t(b, 'nova-historia').waitFor({ timeout: 15000 })
  await t(a, 'nova-historia').click()
  await t(b, 'segredo').first().waitFor({ timeout: 15000 }); ok('B recebeu a preparação (tempo real da sessão)')
  const segA = await lerSegredo(a), segB = await lerSegredo(b)
  await ambosProntos(pages); ok('os dois prontos, história começou')
  const t0 = Date.now()
  for (let i = 1; i <= 4; i++) {
    await passar(pages, `Frase ${i} ao vivo.`)
    for (const p of pages) await p.getByText(`${i + 1}/16`, { exact: true }).waitFor({ timeout: 10000 })
  }
  console.log('tempo médio por troca de vez (inclui digitar):', Math.round((Date.now() - t0) / 4), 'ms')
  for (const p of pages) await p.getByText('Frase 4 ao vivo.').waitFor({ timeout: 15000 })
  ok('4 frases sincronizadas nos dois aparelhos')
  // termina por acusação certa: quem não fala acusa o objetivo de quem fala
  const goals = new Map([[a, segA], [b, segB]])
  let sp = null
  for (let k = 0; k < 60 && !sp; k++) { for (const p of pages) if (await t(p, 'frase').isVisible().catch(()=>false)) sp = p; if (!sp) await a.waitForTimeout(100) }
  const ac = sp === a ? b : a
  await t(ac, 'acusar').click()
  await t(ac, 'opcao').filter({ hasText: goals.get(sp) }).click()
  for (const p of pages) await t(p, 'resultado-titulo').waitFor({ timeout: 20000 })
  console.log('Vencedor nos dois:', await t(a, 'resultado-titulo').textContent(), '/', await t(b, 'resultado-titulo').textContent())
  ok('resultado apareceu nos dois')
  await a.waitForTimeout(3000)
  for (const p of pages) { await p.goto(BASE + '#/'); await p.waitForTimeout(2500) }
  console.log('Início A:', (await a.locator('body').innerText()).replace(/\n/g,' | ').slice(0,260))
} catch (e) { console.log('FALHOU:', e.message.split('\n')[0]); for (const [n,p] of [['A',c1.pages()[0]],['B',c2.pages()[0]]]) console.log(n, (await p.locator('body').innerText()).replace(/\n/g,' | ').slice(0,500)) }
console.log('erros JS:', errs.length ? errs : 'nenhum')
await b1.close(); await b2.close()
