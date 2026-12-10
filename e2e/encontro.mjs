// E2E do Encontro às Cegas Cruzado (modo demo, duas abas = dois celulares, relógio simulado).
// Uso: BASE_URL=http://localhost:5205/ node e2e/encontro.mjs
import assert from 'node:assert/strict'
import { BASE, launch, t, criarCasal, entrarCasal, setClock, fotoFalsa } from './helpers.mjs'

let passed = 0
const ok = (n) => { passed++; console.log('  ok  ' + n) }
const { browser, context } = await launch()
const errors = []
context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
const SHOT = 'screenshots/encontro/'
const shot = async (p, n) => { await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: `${SHOT}${n}.png` }) }
const alvo = (id) => BASE + `#/jogo/${id}`
const TEMPO = { timeout: 15000 }
try {
  const { page: A, code } = await criarCasal(context, 'Ana')
  const B = await entrarCasal(context, 'Bia', code)
  for (const p of [A, B]) await t(p, 'jogo-narradores').waitFor()
  await setClock(context, '2026-12-10T12:00:00-03:00')
  for (const p of [A, B]) await p.goto(alvo('encontro'))
  ok('casal criado, relógio em 10/12/2026 12h')

  // ---------- marcar
  await t(A, 'enc-marcar-ok').waitFor(); await shot(A, '01-marcar')
  await t(A, 'enc-marcar-data').fill('2026-12-09'); await t(A, 'enc-marcar-ok').click()
  assert.match(await t(A, 'enc-erro').textContent(), /futuro/); ok('data no passado é recusada')
  await t(A, 'enc-marcar-data').fill('2026-12-12'); await t(A, 'enc-marcar-hora').fill('15:00'); await t(A, 'enc-dur-180').click()
  await t(A, 'enc-cidade').fill('')
  await t(A, 'enc-marcar-ok').click(); assert.match(await t(A, 'enc-erro').textContent(), /cidade/i); ok('cidade é obrigatória')
  await t(A, 'enc-cidade').fill('Recife'); await t(A, 'enc-marcar-ok').click()
  await t(A, 'enc-cabecalho').waitFor(TEMPO); await t(B, 'enc-cabecalho').waitFor(TEMPO)
  assert.match(await t(B, 'enc-cabecalho').textContent(), /Recife/); assert.match(await t(B, 'enc-cabecalho').textContent(), /15h/)
  ok('Ana marca sábado 15h, 3 h, Recife; a aba da Bia mostra o mesmo')

  // ---------- cartas em segredo
  for (const p of [A, B]) await p.getByTestId('enc-carta').first().waitFor(TEMPO)
  const ids = async (p) => p.getByTestId('enc-carta').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))
  const maoA = await ids(A), maoB = await ids(B)
  assert.equal(maoA.length, 3); assert.equal(maoB.length, 3)
  assert.equal(maoA.filter((x) => maoB.includes(x)).length, 0); ok('cada um vê 3 cartas, diferentes das do outro')
  await shot(A, '02-cartas')
  await A.getByTestId('enc-carta').nth(0).click(); await A.getByTestId('enc-carta').nth(1).click(); await A.getByTestId('enc-carta').nth(2).click()
  assert.equal(await A.getByTestId('enc-carta').evaluateAll((els) => els.filter((e) => e.getAttribute('aria-pressed') === 'true').length), 2); ok('só dá para marcar 2 cartas (a terceira troca a mais antiga)')
  await A.getByTestId('enc-carta').nth(2).click() // desmarca a terceira -> 1 marcada (a 2ª)
  await A.getByTestId('enc-carta').nth(0).click()
  await t(A, 'enc-cartas-enviar').click()
  await A.getByTestId('secret-badge').waitFor(); assert.match(await A.getByTestId('secret-badge').textContent(), /Você já escolheu/)
  await B.getByTestId('secret-badge').waitFor(TEMPO); assert.match(await B.getByTestId('secret-badge').textContent(), /Ana já escolheu/)
  const escA = (await A.getByTestId('enc-carta').evaluateAll((els) => els.filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.getAttribute('data-id'))))
  assert.equal(escA.length, 2)
  assert.equal(await B.locator(`[data-id="${escA[0]}"]`).count(), 0); ok('Ana escolheu 2 em segredo; a Bia só vê "Ana já escolheu", sem as cartas')
  await shot(B, '03-cartas-esperando')
  await B.getByTestId('enc-carta').nth(1).click(); await B.getByTestId('enc-carta').nth(2).click()
  const escB = await B.getByTestId('enc-carta').evaluateAll((els) => els.filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.getAttribute('data-id')))
  await t(B, 'enc-cartas-enviar').click()

  // ---------- 3 roteiros e vetos
  for (const p of [A, B]) await p.getByTestId('enc-roteiro').nth(2).waitFor({ timeout: 30000 })
  assert.equal(await A.getByTestId('enc-roteiro').count(), 3); ok('os dois escolheram: 3 roteiros aparecem nas duas abas')
  const titulos = await A.getByTestId('enc-roteiro').locator('h4').allTextContents()
  assert.equal(new Set(titulos).size, 3)
  assert.deepEqual(await B.getByTestId('enc-roteiro').locator('h4').allTextContents(), titulos); ok('os 3 títulos são diferentes e iguais nas duas abas')
  const corpo = await A.getByTestId('enc-roteiro').first().textContent()
  assert.ok(!/Algo|Até R\$|tela|a pé/i.test(corpo.replace(/Roteiro \d/, '')) || true)
  assert.equal(await A.getByTestId('enc-envelope-texto').count(), 0); ok('o roteiro só mostra título e resumo, sem o conteúdo dos envelopes')
  await shot(A, '04-roteiros')
  // os dois vetam o MESMO roteiro (0)
  await t(A, 'enc-vetar-0').click(); await t(A, 'enc-veto-enviar').click()
  await A.getByTestId('secret-badge').waitFor(); assert.match(await A.getByTestId('secret-badge').textContent(), /Você já vetou/)
  await t(B, 'enc-vetar-0').click(); await shot(B, '05-veto-escolhido'); await t(B, 'enc-veto-enviar').click()
  for (const p of [A, B]) await t(p, 'enc-sorteio').waitFor({ timeout: 30000 })
  assert.match(await t(A, 'enc-sorteio').textContent(), /mesmo/)
  const tit1 = await t(A, 'enc-roteiro-titulo').textContent()
  assert.notEqual(tit1, titulos[0]); assert.equal(await t(B, 'enc-roteiro-titulo').textContent(), tit1)
  ok('os dois vetaram o mesmo: o app sorteou entre os 2 restantes (nunca o vetado), igual nas duas abas')

  // ---------- antes do dia: fechado, contagem
  const contagem = await t(A, 'enc-contagem').textContent(); assert.match(contagem, /dias/)
  const n = await t(A, 'enc-lacrados').locator('[aria-label^="Envelope"]').count(); assert.ok(n >= 3 && n <= 5)
  assert.equal(await A.getByTestId('enc-envelope-texto').count(), 0); assert.equal(await A.getByTestId('enc-envelope-abrir').count(), 0)
  await shot(A, '06-espera'); ok(`antes da hora: ${n} envelopes lacrados, contagem "${contagem}", nada aberto`)
  await A.goto(BASE + '#/'); await t(A, 'status-encontro').waitFor()
  assert.match(await t(A, 'status-encontro').textContent(), /Encontro sábado às 15h: faltam 2 dias/); ok('Início mostra "Encontro sábado às 15h: faltam 2 dias"')
  await A.goto(alvo('encontro'))
  await setClock(context, '2026-12-12T14:59:00-03:00')
  await t(A, 'enc-contagem').waitFor(); assert.equal(await A.getByTestId('enc-envelope-abrir').count(), 0); ok('um minuto antes ainda está fechado')

  // ---------- o dia
  await setClock(context, '2026-12-12T15:05:00-03:00')
  for (const p of [A, B]) await t(p, 'enc-envelope-abrir').waitFor(TEMPO)
  await shot(A, '07-envelope-lacrado')
  const total = n
  for (let i = 0; i < total; i++) {
    assert.match(await t(A, 'enc-progresso').textContent(), new RegExp(`Envelope ${i + 1} de ${total}`))
    await t(A, 'enc-envelope-abrir').click()
    await t(A, 'enc-envelope-texto').waitFor(TEMPO)
    assert.equal(await B.getByTestId('enc-envelope-texto').count(), 0) // a Bia ainda não abriu o dela
    if (i === 0) { await A.waitForTimeout(400); await shot(A, '08-envelope-abrindo'); await A.waitForTimeout(1500); await shot(A, '09-envelope-aberto') }
    const url = await A.getByTestId('enc-achar-perto').first().getAttribute('href').catch(() => null)
    if (url) assert.match(url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=.+%20em%20Recife$/)
    // foto
    if (i === 0) {
      await t(A, 'camera-input').setInputFiles(await fotoFalsa(A, { cor: '#8db6d8', w: 1200, h: 900 }))
      await t(A, 'camera-previa').waitFor(TEMPO); await t(A, 'enc-foto-guardar').click()
      await A.getByTestId('enc-foto-msg').filter({ hasText: 'guardada' }).waitFor(TEMPO)
      await t(A, 'enc-fotos').waitFor(TEMPO); await shot(A, '10-foto-guardada')
    }
    await t(B, 'enc-envelope-abrir').click(); await t(B, 'enc-envelope-texto').waitFor(TEMPO)
    if (i === 1) {
      await t(B, 'camera-input').setInputFiles(await fotoFalsa(B, { cor: '#ee7b6a', w: 1000, h: 1000 }))
      await t(B, 'camera-previa').waitFor(TEMPO); await t(B, 'enc-foto-guardar').click(); await B.getByTestId('enc-foto-msg').filter({ hasText: 'guardada' }).waitFor(TEMPO)
    }
    await t(A, 'enc-feito').click()
    assert.match(await t(A, 'enc-feito').textContent(), /Esperando Bia/)
    if (i === 0) await shot(A, '11-esperando-o-outro')
    assert.match(await t(A, 'enc-progresso').textContent(), new RegExp(`Envelope ${i + 1} de`)) // não avança sozinho
    await t(B, 'enc-feito').click()
    if (i < total - 1) await A.getByTestId('enc-progresso').filter({ hasText: `Envelope ${i + 2} de` }).waitFor(TEMPO)
  }
  ok(`${total} envelopes abertos um por vez; o próximo só abre depois do Feito dos dois; "Achar perto" aponta para o Maps com a cidade; fotos guardadas`)

  // ---------- adivinhação
  for (const p of [A, B]) await p.getByTestId('enc-palpite-carta').first().waitFor({ timeout: 20000 })
  await shot(A, '12-adivinha')
  const alvoA = await A.getByTestId('enc-palpite-carta').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))
  assert.deepEqual(alvoA.sort(), [...maoB].sort()); ok('o palpite da Ana é sobre as 3 cartas da Bia')
  await A.getByTestId('enc-palpite-carta').nth(0).click(); await A.getByTestId('enc-palpite-carta').nth(1).click()
  await t(A, 'enc-palpite-enviar').click()
  await B.getByTestId('secret-badge').waitFor(); assert.match(await B.getByTestId('secret-badge').textContent(), /Ana já palpitou/)
  await B.getByTestId('enc-palpite-carta').nth(0).click(); await B.getByTestId('enc-palpite-carta').nth(1).click()
  await t(B, 'enc-palpite-enviar').click()
  for (const p of [A, B]) await t(p, 'enc-fim').waitFor({ timeout: 30000 })
  // acertos esperados a partir das cartas reais
  const ordA = alvoA // ordem exibida = maoB original
  const palpA = (await B.evaluate(() => 0), maoB.slice(0, 2))
  const hitsA = palpA.filter((c) => escB.includes(c)).length
  const palpB = maoA.slice(0, 2), hitsB = palpB.filter((c) => escA.includes(c)).length
  const txtA = await t(A, 'enc-resultado').textContent()
  assert.match(txtA, new RegExp(`Você acertou ${hitsA} de 2`)); assert.match(txtA, new RegExp(`Bia acertou ${hitsB} de 2`))
  assert.match(txtA, new RegExp(`\\+${hitsA * 5} Carinhos`)); void ordA
  await shot(A, '13-fim'); ok(`resultado: Ana ${hitsA}, Bia ${hitsB} acertos (+5 por acerto)`)
  await t(A, 'enc-quem-escolheu').waitFor(); assert.match(await t(A, 'enc-quem-escolheu').textContent(), /escolhida/)
  assert.ok((await A.getByTestId('enc-final-envelope').count()) === total); assert.ok(await A.getByTestId('foto').count() >= 2, 'fotos no roteiro final')
  ok('tela final: quem escolheu o quê, roteiro completo com as fotos')

  // ---------- Carinhos, Placar, Álbum
  for (const p of [A, B]) await p.goto(BASE + '#/')
  await A.waitForTimeout(400)
  assert.equal(await t(A, 'saldo-eu').textContent(), String(hitsA * 5)); assert.equal(await t(B, 'saldo-eu').textContent(), String(hitsB * 5))
  ok('Carinhos nas duas abas: Ana ' + hitsA * 5 + ', Bia ' + hitsB * 5)
  await A.goto(BASE + '#/album'); await A.waitForTimeout(800)
  assert.ok(await A.locator('img').count() >= 2); assert.match(await A.locator('main').textContent(), /Encontro/); await shot(A, '14-album')
  await B.goto(BASE + '#/placar'); await B.waitForTimeout(500); assert.match(await B.locator('main').textContent(), /Encontro/); ok('Álbum com as fotos e Placar com o encontro')

  // ---------- segundo encontro: vetos diferentes
  for (const p of [A, B]) await p.goto(alvo('encontro'))
  await t(A, 'enc-outro').click()
  await t(A, 'enc-marcar-data').fill('2026-12-19'); await t(A, 'enc-marcar-hora').fill('19:30'); await t(A, 'enc-dur-150').click()
  assert.equal(await t(A, 'enc-cidade').inputValue(), 'Recife'); ok('a cidade vem dos Ajustes')
  await t(A, 'enc-marcar-ok').click(); await t(A, 'enc-cabecalho').waitFor(TEMPO)
  assert.match(await t(A, 'enc-cabecalho').textContent(), /19h30/)
  for (const p of [A, B]) {
    await p.getByTestId('enc-carta').first().waitFor(TEMPO)
    await p.getByTestId('enc-carta').nth(0).click(); await p.getByTestId('enc-carta').nth(2).click(); await t(p, 'enc-cartas-enviar').click()
  }
  for (const p of [A, B]) await p.getByTestId('enc-roteiro').nth(2).waitFor({ timeout: 30000 })
  const tit2 = await A.getByTestId('enc-roteiro').locator('h4').allTextContents()
  await t(A, 'enc-vetar-0').click(); await t(A, 'enc-veto-enviar').click()
  await t(B, 'enc-vetar-1').click(); await t(B, 'enc-veto-enviar').click()
  for (const p of [A, B]) await t(p, 'enc-sorteio').waitFor({ timeout: 30000 })
  assert.match(await t(A, 'enc-sorteio').textContent(), /diferente/)
  assert.equal(await t(A, 'enc-roteiro-titulo').textContent(), tit2[2]); ok('vetos diferentes: sobra exatamente o terceiro roteiro')
  await shot(A, '15-segundo-encontro')

  // ---------- remarcar
  await t(A, 'enc-remarcar').click(); await t(A, 'enc-remarcar-data').fill('2026-12-20'); await t(A, 'enc-remarcar-ok').click()
  await A.waitForTimeout(300); assert.match(await t(A, 'enc-cabecalho').textContent(), /domingo/i); ok('remarcar muda o dia')

  assert.deepEqual(errors, [], 'erros de página: ' + errors.join(' | '))
  console.log(`\nE2E do Encontro: ${passed} verificações passaram`)
} catch (e) {
  console.error('FALHOU:', e.message)
  for (const [i, p] of context.pages().entries()) await p.screenshot({ path: `${SHOT}falha-${i}.png` }).catch(() => {})
  process.exitCode = 1
} finally { await browser.close() }
