// E2E: duas abas do mesmo contexto = dois celulares (modo demo). Uso: npm run build && npm run preview & npm run e2e
import assert from 'node:assert/strict'
import { BASE, launch, t, criarCasal, entrarCasal, lerSegredo, irParaJogo, falante, passar, ambosProntos, setClock, resetClock, fotoFalsa } from './helpers.mjs'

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
  for (const id of ['narradores', 'detetive', 'leilao', 'bolao', 'cozinha', 'encontro']) assert.ok(await t(A, `jogo-${id}`).isVisible())
  ok('Início mostra os 6 jogos, todos ativos')
  const nomes = { detetive: 'Detetive', leilao: 'Leilão', bolao: 'Bolão', cozinha: 'Cozinha', encontro: 'Encontro' }
  for (const [id, nome] of Object.entries(nomes)) {
    await A.goto(BASE + `#/jogo/${id}`); await A.getByText(nome).first().waitFor()
    assert.equal(await t(A, `em-construcao-${id}`).count(), 0)
  }
  await A.goto(BASE + '#/'); await t(A, 'jogo-narradores').waitFor()
  ok('as 5 rotas /jogo/<id> abrem os jogos de verdade')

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
  // trocar o ponto de partida: até 2 vezes, zera os "prontos"
  const p0 = await t(A, 'premissa').textContent()
  await t(A, 'pronto').click()
  await t(B, 'sortear-outro').click()
  await A.waitForFunction((p) => document.querySelector('[data-testid=premissa]')?.textContent !== p, p0)
  const p1 = await t(A, 'premissa').textContent()
  assert.equal(await t(B, 'premissa').textContent(), p1)
  assert.equal(await t(A, 'pronto').isDisabled(), false); ok('"Sortear outro ponto de partida" troca nas duas abas e zera o Pronto')
  await t(A, 'sortear-outro').click()
  await A.waitForFunction((p) => document.querySelector('[data-testid=premissa]')?.textContent !== p, p1)
  await t(A, 'sortear-outro').filter({ hasText: 'Sem mais trocas' }).waitFor()
  assert.equal(await t(A, 'sortear-outro').isDisabled(), true); ok('no máximo 2 trocas por história')
  await ambosProntos([A, B])
  sp = await falante([A, B])
  await t(sp, 'frase').fill('Frase inacabada que o tempo cortou')
  const t0 = Date.now()
  await (sp === A ? B : A).getByText('Frase inacabada que o tempo cortou').waitFor({ timeout: 60000 })
  const dt = (Date.now() - t0) / 1000
  assert.ok(dt > 35 && dt < 46, 'tempo ' + dt); ok(`tempo esgotado aceita a frase transcrita automaticamente (${dt.toFixed(1)} s)`)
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

  // ---------- Loja de vales
  const saldoAna = somaAna
  await A.getByRole('link', { name: 'Loja' }).click()
  await t(A, 'loja-saldo').waitFor(); assert.match(await t(A, 'loja-saldo').textContent(), new RegExp('^' + saldoAna))
  assert.ok((await A.locator('[data-testid=vale-catalogo]').count()) >= 6)
  await A.locator('[data-testid=vale-comprar]').first().click(); await t(A, 'vale-confirmar-compra').click()
  await t(A, 'meu-vale').waitFor()
  assert.match(await t(A, 'loja-saldo').textContent(), new RegExp('^' + (saldoAna - 15))); ok('Loja: compra de vale debita o saldo e entra em "Meus vales"')
  await t(A, 'vale-usar').click()
  await B.goto(BASE + '#/loja'); await t(B, 'vale-para-confirmar').waitFor(); ok('o pedido de uso aparece para o outro')
  await t(B, 'vale-cumprido').click()
  await t(B, 'vale-para-confirmar').waitFor({ state: 'detached' })
  await t(A, 'vales-cumpridos').waitFor(); ok('o outro confirma "cumprido": vale vai para os cumpridos nas duas abas')
  await A.goto(BASE + '#/'); await t(A, 'saldo-eu').waitFor(); assert.equal(await t(A, 'saldo-eu').textContent(), String(saldoAna - 15)); ok('saldo no Início já desconta o vale')

  // ---------- Ajustes novos: cômodos, fuso, cidade (valem para os dois)
  await A.goto(BASE + '#/ajustes'); await t(A, 'comodo-novo').fill('Garagem'); await t(A, 'comodo-add').click()
  await t(A, 'fuso').selectOption('America/Manaus'); await t(A, 'cidade').fill('Recife'); await t(A, 'cidade').blur()
  await B.goto(BASE + '#/ajustes'); await t(B, 'comodos').getByText('Garagem').waitFor()
  await B.waitForFunction(() => document.querySelector('[data-testid=fuso]')?.value === 'America/Manaus')
  assert.equal(await t(B, 'cidade').inputValue(), 'Recife'); ok('Ajustes: cômodos, fuso e cidade salvos e vistos pelo outro')
  await t(A, 'fuso').selectOption('America/Sao_Paulo')

  // ---------- Fundação: câmera, segredos e fotos (rota #/lab, só no demo)
  await A.goto(BASE + '#/lab'); await B.goto(BASE + '#/lab')
  await t(A, 'camera-input').setInputFiles(await fotoFalsa(A))
  await t(A, 'camera-previa').waitFor()
  await t(A, 'lab-foto-enviar').click()
  await t(A, 'lab-fotos').locator('[data-testid=foto]').waitFor()
  const dim = await A.evaluate(async () => {
    const ad = window.__nd.adapter, [ph] = await ad.listPhotos('detetive', 'lab'), url = await ad.photoUrl(ph)
    const bmp = await createImageBitmap(await (await fetch(url)).blob()); return [bmp.width, bmp.height]
  })
  assert.deepEqual(dim, [1600, 1200]); ok('foto de 2400x1800 é comprimida para 1600x1200 antes de guardar')
  await t(B, 'foto-trancada').waitFor(); ok('foto secreta aparece trancada para o outro')
  await t(A, 'lab-texto').fill('segredo da Ana'); await t(A, 'lab-enviar').click()
  await t(B, 'secret-badge').filter({ hasText: 'Ana já enviou' }).waitFor()
  assert.match(await t(B, 'lab-revelado').textContent(), /trancado/)
  await t(B, 'lab-texto').fill('segredo da Bia'); await t(B, 'lab-enviar').click()
  for (const p of [A, B]) await p.waitForFunction(() => /segredo da Ana/.test(document.querySelector('[data-testid=lab-revelado]')?.textContent ?? '') && /segredo da Bia/.test(document.querySelector('[data-testid=lab-revelado]')?.textContent ?? ''))
  await t(B, 'lab-fotos').locator('[data-testid=foto]').waitFor(); ok('segredo só se revela quando os dois enviam; a foto destranca junto')

  // ---------- Relógio simulado: placar por mês e álbum com foto
  await setClock(context, '2027-03-05T15:00:00Z')
  await A.goto(BASE + '#/')
  await A.evaluate(async () => {
    const ad = window.__nd.adapter
    let snap = null; ad.subscribeCouple((s) => { if (!snap) snap = s })()
    await ad.saveMatch({ game: 'bolao', winner_member_id: snap.members[0].id, data: {} })
    const [ph] = await ad.listPhotos('detetive', 'lab')
    await ad.addAlbumItem({ kind: 'foto', title: 'Um momento', payload: { game: 'detetive', caption: 'Um momento', photo_ids: [ph.id] } })
  })
  await A.getByRole('link', { name: 'Placar' }).click()
  await t(A, 'periodo-2027-03').click(); await t(A, 'lista-partidas').waitFor()
  assert.equal(await A.locator('[data-testid=lista-partidas] li').count(), 1); ok('Placar por mês: março de 2027 mostra só a partida simulada (relógio deslocado)')
  await t(A, 'periodo-geral').click(); await A.waitForFunction(() => document.querySelectorAll('[data-testid=lista-partidas] li').length === 4)
  await A.getByRole('link', { name: 'Álbum' }).click()
  await t(A, 'momento-album').waitFor(); await t(A, 'filtro-narradores').click()
  assert.equal(await A.locator('[data-testid=item-album]').count(), 3)
  assert.equal(await A.locator('[data-testid=momento-album]').count(), 0); ok('Álbum: momento com foto aparece e o filtro por jogo funciona')
  await resetClock(context)

  // ---------- persistência e ajustes
  await A.reload(); await A.getByRole('link', { name: 'Início' }).click(); await t(A, 'saldo-eu').waitFor(); assert.equal(await t(A, 'saldo-eu').textContent(), String(somaAna - 15)); ok('recarregar mantém identidade e saldo')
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
