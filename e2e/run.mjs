// E2E: duas abas do mesmo contexto = dois celulares (modo demo). Uso: npm run build && npm run preview & npm run e2e
import assert from 'node:assert/strict'
import { BASE, launch, t, criarCasal, entrarCasal, lerSegredo, irParaJogo, falante, passar, ambosProntos } from './helpers.mjs'

let passed = 0
const ok = (name) => { passed++; console.log('  ok  ' + name) }
const { browser, context } = await launch()
const errors = []
context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
try {
  // ---------- Fase 0
  const { page: A, code } = await criarCasal(context, 'Ana')
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/); ok(`A cria casal, código ${code} (6 chars, sem 0/O/1/I)`)
  assert.ok(await t(A, 'demo-badge').isVisible()); ok('selo "modo demo" visível')

  const err = await context.newPage(); await err.goto(BASE)
  await t(err, 'comecar').click(); await t(err, 'apelido').fill('X'); await t(err, 'apelido-ok').click()
  await t(err, 'tenho-codigo').click(); await t(err, 'codigo').fill('ZZZZZZ'); await t(err, 'entrar').click()
  await t(err, 'erro').waitFor(); assert.match(await t(err, 'erro').textContent(), /Não achei/); ok('código inexistente mostra erro')

  const B = await entrarCasal(context, 'Bia', code)
  for (const p of [A, B]) await t(p, 'jogo-narradores').waitFor()
  ok('B entra com o código; as duas abas saem da sala de espera sozinhas')

  await err.reload(); await t(err, 'comecar').click(); await t(err, 'apelido').fill('Carlos'); await t(err, 'apelido-ok').click()
  await t(err, 'tenho-codigo').click(); await t(err, 'codigo').fill(code); await t(err, 'entrar').click()
  await t(err, 'erro').waitFor(); assert.match(await t(err, 'erro').textContent(), /completo/); ok('terceira pessoa é recusada (casal cheio)')
  await err.close()

  assert.equal((await t(A, 'pessoa-0').textContent()).includes('Ana'), true)
  assert.equal((await t(B, 'pessoa-1').textContent()).includes('Ana'), true)
  assert.equal(await t(A, 'saldo-eu').textContent(), '0'); ok('Início mostra os dois nomes e saldo 0')
  for (const id of ['detetive', 'leilao', 'bolao', 'cozinha', 'encontro']) assert.ok(await t(A, `breve-${id}`).isVisible())
  ok('5 jogos "em breve" + Dois Narradores ativo')

  // PWA
  const pwa = await A.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    const man = await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
    const icons = await Promise.all(man.icons.map((i) => fetch(new URL(i.src, document.baseURI)).then((r) => r.status)))
    return { sw: !!reg, name: man.name, display: man.display, lang: man.lang, icons, purposes: man.icons.map((i) => i.purpose || 'any') }
  })
  assert.ok(pwa.sw); assert.equal(pwa.name, 'Nós Dois'); assert.equal(pwa.display, 'standalone'); assert.equal(pwa.lang, 'pt-BR')
  assert.deepEqual(pwa.icons, [200, 200, 200]); assert.ok(pwa.purposes.includes('maskable')); ok('service worker registrado, manifest e ícones OK')

  // ---------- Jogo 1: acusação errada, depois certa
  await irParaJogo([A, B])
  await t(A, 'nova-historia').click()
  for (const p of [A, B]) await t(p, 'premissa').waitFor()
  const premA = await t(A, 'premissa').textContent(), premB = await t(B, 'premissa').textContent()
  assert.equal(premA, premB)
  const goalA = await lerSegredo(A), goalB = await lerSegredo(B)
  assert.notEqual(goalA, goalB)
  assert.equal(await t(A, 'segredo-texto').count(), 0); ok('mesmo ponto de partida, objetivos diferentes, segredo some ao soltar')
  await ambosProntos([A, B])
  ok('começa quando os dois tocam Pronto')

  const names = new Map([[A, 'Ana'], [B, 'Bia']])
  const goals = new Map([[A, goalA], [B, goalB]])
  let sp = await passar([A, B], 'Era uma vez um forno que sumiu.')
  const ou = sp === A ? B : A
  await t(ou, 'historia').getByText('Era uma vez um forno que sumiu.').waitFor(); ok('frase aparece nas duas abas')
  // o outro agora é o falante; "ou" não fala -> pode acusar. Mas vez mudou: quem fala agora é "ou".
  sp = await falante([A, B]); assert.equal(sp, ou)
  const acusador = sp === A ? B : A  // quem acabou de falar acusa
  await t(acusador, 'acusar').click()
  const opts = await t(acusador, 'opcao').allTextContents(); assert.equal(opts.length, 4)
  assert.ok(opts.includes(goals.get(sp))); ok('lista de acusação tem 4 opções incluindo o objetivo real do outro')
  const errada = opts.find((o) => o !== goals.get(sp))
  await t(acusador, 'opcao').filter({ hasText: errada }).click()
  // acusador perde a próxima frase: sp fala, depois a vez volta a sp
  await t(sp, 'frase').fill('Ninguém acreditou.'); await t(sp, 'passar').click()
  await t(acusador, 'historia').getByText('perdeu a vez').waitFor()
  assert.equal(await falante([A, B]), sp); ok('acusação errada: perde a frase (vez pulada), o outro fala de novo')
  assert.ok(await t(acusador, 'acusar').isDisabled()); ok('limite: acusar bloqueado até 4 frases passarem')
  // joga até liberar
  for (let i = 0; i < 2; i++) await passar([A, B], 'Mais uma frase ' + i)
  // total: 1 + 1 + skip + 2 = 5 frases; cooldown precisa de 4 desde a acusação em 1 -> libera em 5
  sp = await falante([A, B])
  const acus2 = sp === A ? B : A
  await t(acus2, 'acusar').waitFor()
  assert.equal(await t(acus2, 'acusar').isDisabled(), false)
  await t(acus2, 'acusar').click()
  const opts2 = await t(acus2, 'opcao').allTextContents()
  await t(acus2, 'opcao').filter({ hasText: goals.get(sp) }).click()
  for (const p of [A, B]) await t(p, 'resultado-titulo').waitFor()
  const vencedor = names.get(acus2), perdedor = names.get(sp)
  assert.equal(await t(A, 'resultado-titulo').textContent(), vencedor)
  assert.equal(await t(B, 'resultado-titulo').textContent(), vencedor)
  assert.match(await t(A, `carinhos-${vencedor}`).textContent(), /\+15/)
  assert.match(await t(A, `carinhos-${perdedor}`).textContent(), /\+5/)
  assert.equal((await t(A, 'objetivo-revelado').allTextContents()).length, 2)
  ok(`acusação certa: ${vencedor} vence, +15 / +5, objetivos revelados nas duas abas`)
  void opts2

  // salvar uma única vez
  await t(A, 'guardar').filter({ hasText: 'Guardado' }).waitFor({ timeout: 8000 })
  await t(B, 'guardar').filter({ hasText: 'Guardado' }).waitFor({ timeout: 8000 })
  for (const p of [A, B]) await t(p, 'conto').waitFor()
  ok('resultado salvo automaticamente (Guardado no Álbum) e conto exibido')

  // ---------- Jogo 2: "cumpri meu objetivo"
  await t(A, 'nova-outra').click()
  await Promise.all([A, B].map((p) => t(p, 'premissa').waitFor()))
  await ambosProntos([A, B])
  const claimer = A
  await t(claimer, 'cumpri').click()
  await t(B, 'objetivo-alheio').waitFor()
  await t(B, 'nao-natural').click()
  await t(A, 'cumpri').waitFor(); assert.ok(await t(A, 'cumpri').isDisabled()); ok('"cumpri" negado: história segue; mesma pessoa em espera')
  await t(B, 'cumpri').click()
  await t(A, 'sim-natural').click()
  for (const p of [A, B]) await t(p, 'resultado-titulo').waitFor()
  assert.equal(await t(A, 'resultado-titulo').textContent(), 'Bia'); ok('"cumpri" confirmado pelo outro: quem cumpriu vence')
  await t(A, 'guardar').filter({ hasText: 'Guardado' }).waitFor({ timeout: 8000 })

  // ---------- Jogo 3: tempo esgotado + empate em 16 frases
  await t(A, 'nova-outra').click()
  await Promise.all([A, B].map((p) => t(p, 'premissa').waitFor()))
  await ambosProntos([A, B])
  sp = await falante([A, B])
  await t(sp, 'frase').fill('Frase inacabada que o tempo cortou')
  const t0 = Date.now()
  await (sp === A ? B : A).getByText('Frase inacabada que o tempo cortou').waitFor({ timeout: 30000 })
  const dt = (Date.now() - t0) / 1000
  assert.ok(dt > 15 && dt < 26, 'tempo ' + dt); ok(`tempo esgotado aceita a frase transcrita automaticamente (${dt.toFixed(1)} s)`)
  for (let i = 0; i < 15; i++) await passar([A, B], 'Frase número ' + (i + 2))
  for (const p of [A, B]) await t(p, 'resultado-titulo').waitFor()
  assert.equal(await t(A, 'resultado-titulo').textContent(), 'Empate')
  assert.match(await t(A, 'carinhos-Ana').textContent(), /\+8/); assert.match(await t(B, 'carinhos-Bia').textContent(), /\+8/)
  ok('empate em 16 frases: +8 para cada')
  await t(A, 'guardar').filter({ hasText: 'Guardado' }).waitFor({ timeout: 8000 })

  // ---------- saldo, placar, álbum
  await A.goto(BASE + '#/'); await B.goto(BASE + '#/')
  const somaAna = (vencedor === 'Ana' ? 15 : 5) + 5 + 8
  const somaBia = (vencedor === 'Bia' ? 15 : 5) + 15 + 8
  for (const p of [A, B]) await t(p, 'saldo-eu').waitFor()
  assert.equal(await t(A, 'saldo-eu').textContent(), String(somaAna))
  assert.equal(await t(A, 'saldo-par').textContent(), String(somaBia))
  assert.equal(await t(B, 'saldo-eu').textContent(), String(somaBia))
  assert.equal(await t(B, 'saldo-par').textContent(), String(somaAna))
  ok(`saldo atualizado nas duas abas (Ana ${somaAna}, Bia ${somaBia})`)
  await A.getByRole('link', { name: 'Placar' }).click()
  await t(A, 'lista-partidas').waitFor(); assert.equal(await A.locator('[data-testid=lista-partidas] li').count(), 3); ok('Placar lista as 3 partidas')
  await B.getByRole('link', { name: 'Álbum' }).click()
  await B.locator('[data-testid=item-album]').first().waitFor()
  assert.equal(await B.locator('[data-testid=item-album]').count(), 3)
  await B.locator('[data-testid=item-album]').first().click(); await t(B, 'conto-aberto').waitFor(); ok('Álbum guarda os 3 contos e abre um deles')

  // ---------- persistência e ajustes
  await A.reload(); await A.getByRole('link', { name: 'Início' }).click(); await t(A, 'saldo-eu').waitFor(); assert.equal(await t(A, 'saldo-eu').textContent(), String(somaAna)); ok('recarregar mantém identidade e saldo')
  await A.getByRole('link', { name: 'Ajustes' }).click()
  assert.match(await t(A, 'modo').textContent(), /Demo/); ok('Ajustes mostra o modo demo')

  // offline: o shell abre sem rede
  await A.waitForTimeout(500)
  await context.setOffline(true)
  const off = await context.newPage(); await off.goto(BASE).catch(() => {})
  const okOff = await off.locator('#root *').count()
  await context.setOffline(false)
  assert.ok(okOff > 0); ok('offline: o app abre a partir do cache do service worker')

  assert.deepEqual(errors, [], 'erros de página: ' + errors.join(' | '))
  ok('nenhum erro de JavaScript nas páginas')
  console.log(`\nE2E: ${passed} verificações passaram`)
} catch (e) {
  console.error('\nFALHOU:', e)
  process.exitCode = 1
} finally {
  await browser.close()
}
