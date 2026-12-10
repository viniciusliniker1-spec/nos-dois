// E2E do Leilão de Tarefas (modo demo). Duas abas do mesmo contexto = dois celulares, e o relógio simulado atravessa
// cadastro, primeiro leilão, lances, fechamento, uma semana com tarefas feitas e não feitas, liquidação e o saldo.
// Uso: BASE_URL=http://localhost:5202/ node e2e/leilao.mjs   (com o app em modo demo)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { BASE, launch, t, criarCasal, entrarCasal, setClock, fotoFalsa } from './helpers.mjs'

const SHOTS = new URL('../screenshots/leilao/', import.meta.url).pathname
fs.mkdirSync(SHOTS, { recursive: true })
let passed = 0
const ok = (name) => { passed++; console.log('  ok  ' + name) }
const { browser, context } = await launch()
const errors = []
context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
const shot = async (page, name, { scroll } = {}) => {
  if (scroll !== undefined) await page.evaluate((y) => window.scrollTo(0, y), scroll)
  await page.waitForTimeout(350)
  await page.screenshot({ path: SHOTS + name + '.png' })
  if (scroll !== undefined) await page.evaluate(() => window.scrollTo(0, 0))
}
const saldo = async (page) => Number(await t(page, 'leilao-saldo').getAttribute('data-saldo'))
const esperaSaldo = async (page, valor, msg) => {
  await page.waitForFunction(([v]) => document.querySelector('[data-testid=leilao-saldo]')?.getAttribute('data-saldo') === String(v), [valor], { timeout: 15000 })
    .catch(async () => { throw new Error(`${msg}: esperava saldo ${valor}, veio ${await saldo(page)}`) })
}
const ir = async (page, aba) => { await t(page, 'aba-' + aba).click() }
const abrirJogo = async (page) => { await page.goto(BASE + '#/jogo/leilao'); await t(page, 'leilao').waitFor() }
const casal = (page) => page.evaluate(() => new Promise((res) => { let o, done = false; o = window.__nd.adapter.subscribeCouple((s) => { if (done) return; done = true; res(s); setTimeout(() => o && o(), 0) }) }))
const precisaInstante = (iso) => setClock(context, iso)

try {
  const { page: A, code } = await criarCasal(context, 'Ana')
  const B = await entrarCasal(context, 'Bia', code)
  for (const p of [A, B]) await t(p, 'jogo-leilao').waitFor()
  assert.ok(await A.evaluate(() => !!window.__nd), 'precisa estar em modo demo')
  await precisaInstante('2026-12-16T12:00:00-03:00') // quarta-feira
  ok('casal criado, relógio simulado em quarta 16/12/2026 12:00')

  // ---- Início: sem tarefas
  await A.reload(); await t(A, 'jogo-leilao').waitFor()
  await t(A, 'status-leilao').waitFor()
  assert.match(await t(A, 'status-leilao').textContent(), /Cadastre as tarefas/); ok('Início sugere cadastrar as tarefas')

  // ---- Semana vazia e cadastro
  await abrirJogo(A); await abrirJogo(B)
  await t(A, 'sem-tarefas').waitFor(); await shot(A, '01-semana-sem-tarefas')
  await t(A, 'cadastrar-tarefas').click()
  await t(A, 'tarefas-vazio').waitFor()
  assert.ok((await t(A, 'sugestao').count()) >= 8)
  await ir(A, 'tarefas'); await shot(A, '02-tarefas-sugestoes')
  await t(A, 'ver-todas').click()
  const nSug = await t(A, 'sugestao').count()
  assert.ok(nSug >= 25, 'pelo menos 25 sugestões, vieram ' + nSug); ok(`${nSug} tarefas sugeridas para cadastrar em 1 toque`)
  await shot(A, '03-sugestoes-todas', { scroll: 700 })

  const add = async (nome) => { await t(A, 'sugestao').filter({ hasText: nome }).getByTestId('sugestao-add').click() }
  await add('Lavar a louça do jantar'); await add('Limpar o banheiro'); await add('Tirar o lixo'); await add('Fazer a compra do mercado')
  await t(A, 'tarefa').filter({ hasText: 'Tirar o lixo' }).waitFor()
  assert.equal(await t(A, 'tarefa').count(), 4)
  assert.equal(await t(A, 'sugestao').filter({ hasText: 'Tirar o lixo' }).count(), 0, 'sugestão usada some da lista'); ok('4 sugestões cadastradas, e a sugestão usada some')

  await t(A, 'nova-tarefa').click()
  await t(A, 'tarefa-salvar').click()
  await t(A, 'tarefa-form').getByRole('alert').waitFor(); ok('nome vazio é recusado')
  await t(A, 'tarefa-nome').fill('Regar a horta')
  await t(A, 'freq-semanal').click(); await t(A, 'esforco-leve').click()
  await shot(A, '04-nova-tarefa')
  await t(A, 'tarefa-salvar').click()
  await t(A, 'tarefa').filter({ hasText: 'Regar a horta' }).waitFor()
  ok('tarefa própria cadastrada (semanal, leve)')
  // edita a do lixo (3 vezes) e confere o texto
  await t(A, 'tarefa').filter({ hasText: 'Tirar o lixo' }).click()
  assert.equal((await t(A, 'vezes-n').textContent()).trim(), '3')
  await t(A, 'tarefa-salvar').click()
  // a Bia vê as mesmas tarefas
  await t(B, 'aba-tarefas').click(); await t(B, 'tarefa').filter({ hasText: 'Regar a horta' }).waitFor()
  assert.equal(await t(B, 'tarefa').count(), 5); ok('as 5 tarefas aparecem no celular da Bia')
  await shot(A, '05-tarefas-cadastradas')

  // ---- primeiro leilão
  await ir(A, 'semana'); await ir(B, 'semana')
  await t(A, 'abrir-primeiro').waitFor()
  assert.match(await t(A, 'leilao-fechado-aguardando').textContent(), /domingo às 18h/)
  await shot(A, '06-semana-abrir-primeiro')
  await t(A, 'abrir-primeiro').click()
  for (const p of [A, B]) await t(p, 'leilao-aberto').waitFor()
  assert.match(await t(B, 'leilao-aberto').textContent(), /Semana de 21 a 27 de dez/); ok('"Abrir o primeiro leilão agora" abre o leilão da semana que vem nos dois celulares')
  assert.equal(await t(A, 'lance-linha').count(), 5)
  await shot(A, '07-leilao-aberto-lances')

  // ---- lances secretos
  const lancesA = { 'Lavar a louça do jantar': 10, 'Limpar o banheiro': 40, 'Tirar o lixo': 4, 'Fazer a compra do mercado': 20, 'Regar a horta': 0 }
  const lancesB = { 'Lavar a louça do jantar': 30, 'Limpar o banheiro': 15, 'Tirar o lixo': 5, 'Fazer a compra do mercado': 50, 'Regar a horta': 8 }
  const dar = async (page, lances) => {
    for (const [nome, v] of Object.entries(lances)) {
      const linha = t(page, 'lance-linha').filter({ hasText: nome })
      if (v === 0) await linha.getByTestId('lance-gratis').click()
      else await linha.getByTestId('lance-input').fill(String(v))
    }
  }
  const entradas = Object.entries(lancesA)
  await dar(A, Object.fromEntries(entradas.slice(0, 4)))
  assert.ok(await t(A, 'enviar-lances').isDisabled()); assert.match(await t(A, 'enviar-lances').textContent(), /Falta 1 lance/); ok('só envia quando há lance em todas as tarefas')
  await dar(A, Object.fromEntries(entradas.slice(4)))
  await t(A, 'lance-linha').filter({ hasText: 'Regar a horta' }).getByText('de graça', { exact: true }).waitFor()
  await t(A, 'lance-linha').filter({ hasText: 'Limpar o banheiro' }).getByTestId('lance-mais').click()
  await t(A, 'lance-linha').filter({ hasText: 'Limpar o banheiro' }).getByTestId('lance-menos').click()
  assert.equal((await t(A, 'lance-linha').filter({ hasText: 'Limpar o banheiro' }).getByTestId('lance-valor').textContent()).trim(), '40')
  await shot(A, '08-lances-preenchidos', { scroll: 500 })
  assert.ok(await t(A, 'enviar-lances').isEnabled())
  await t(A, 'enviar-lances').click()
  await t(A, 'lances-enviados').waitFor()
  await t(B, 'secret-badge').filter({ hasText: 'Ana já deu os lances' }).waitFor()
  assert.equal(await t(B, 'secret-badge').getAttribute('data-state'), 'parceiro')
  const antes = await B.evaluate(() => window.__nd.adapter.getRevealed('leilao', 'lances-2026-W52'))
  assert.deepEqual(antes, {}); ok('lance é segredo: a Bia só vê "Ana já deu os lances", nada do conteúdo, e o leilão segue aberto')
  await shot(A, '09-lances-enviados')

  // Ana pode editar enquanto a Bia não enviou
  await t(A, 'editar-lances').click()
  await t(A, 'lances-form').waitFor()
  assert.equal((await t(A, 'lance-linha').filter({ hasText: 'Tirar o lixo' }).getByTestId('lance-valor').textContent()).trim(), '4'); ok('Ana reabre os lances e eles estão lá')
  await t(A, 'enviar-lances').click(); await t(A, 'lances-enviados').waitFor()

  await dar(B, lancesB)
  await shot(B, '10-bia-lances', { scroll: 300 })
  await t(B, 'enviar-lances').click()
  for (const p of [A, B]) await t(p, 'semana-card').waitFor()
  assert.equal(await t(A, 'leilao-aberto').count(), 0)
  ok('quando os dois enviam, o leilão fecha nas duas abas')

  // ---- resultado
  const sem = await A.evaluate(() => window.__nd.adapter.listStates('leilao', 'semana-'))
  assert.equal(sem.length, 1)
  const l = sem[0].state
  assert.equal(l.status, 'fechado'); assert.equal(l.motivo, 'todos')
  const snap = await casal(A)
  const idA = snap.members.find((m) => m.nickname === 'Ana').id, idB = snap.members.find((m) => m.nickname === 'Bia').id
  const hortaId = l.tarefas.find((x) => x.nome === 'Regar a horta').id
  assert.deepEqual(Object.fromEntries(l.resultado.map((r) => [r.tarefaId === hortaId ? 'horta' : r.tarefaId, r.vencedor === idA ? 'A' : 'B'])), { 's-louca': 'A', 's-banheiro': 'B', 's-lixo': 'A', 's-mercado': 'A', horta: 'A' }, 'vencedores')
  ok('menor lance vence: Ana fica com louça, lixo, mercado e horta; Bia com o banheiro')
  assert.equal(l.resultado.find((r) => r.tarefaId === 's-louca').valor, 30)
  assert.equal(l.resultado.find((r) => r.tarefaId === 's-banheiro').valor, 40)
  ok('o vencedor recebe o lance do outro (louça 30, banheiro 40)')

  assert.match(await t(A, 'semana-status').textContent(), /Começa segunda/)
  await t(A, 'alerta-carga').waitFor(); assert.match(await t(A, 'alerta-carga').textContent(), /Está pesado para Ana esta semana/)
  assert.match(await t(A, 'alerta-carga').textContent(), /vale de presente/)
  const pct = await t(A, 'termometro-pct').allTextContents()
  assert.deepEqual(pct, ['82%', '18%']); ok('termômetro ponderado: Ana 82%, Bia 18%, com o alerta gentil de passar de 65%')
  await shot(A, '11-resultado-termometro')
  await shot(A, '12-resultado-detalhe', { scroll: 700 })
  await t(B, 'alerta-carga').waitFor()

  // garantia: o valor sai de quem perdeu
  await esperaSaldo(A, -40, 'garantia de Ana'); await esperaSaldo(B, -93, 'garantia de Bia')
  await t(B, 'no-vermelho').waitFor(); assert.match(await t(B, 'leilao-saldo').textContent(), /no vermelho/)
  await shot(B, '13-bia-no-vermelho')
  await A.goto(BASE + '#/'); await t(A, 'saldo-eu').waitFor()
  assert.equal(await t(A, 'saldo-eu').textContent(), '-40'); ok('garantia: o valor sai de quem perdeu (Ana -40, Bia -93, no vermelho só aqui)')
  assert.match(await t(A, 'status-leilao').textContent(), /Leilão fechado\. As tarefas começam segunda/)
  await shot(A, '14-inicio-leilao-fechado')
  await abrirJogo(A)

  // ---- segunda 08h: semana começa
  await precisaInstante('2026-12-21T08:00:00-03:00')
  await t(A, 'para-fazer').waitFor()
  assert.match(await t(A, 'semana-status').textContent(), /Em andamento/)
  assert.equal(await t(A, 'ocorrencia').count(), 4); ok('segunda: 4 tarefas de Ana liberadas (louça de hoje, lixo, mercado, horta)')
  await A.goto(BASE + '#/'); await t(A, 'status-leilao').waitFor()
  assert.match(await t(A, 'status-leilao').textContent(), /4 tarefas do leilão para fazer/)
  assert.equal(await t(A, 'jogo-leilao').getAttribute('data-action'), 'sim'); ok('Início: "4 tarefas do leilão para fazer" e o cartão sobe')
  await shot(A, '15-inicio-tarefas-para-fazer')
  await abrirJogo(A)
  await shot(A, '16-semana-andamento')

  const feita = async (page, nome, { foto } = {}) => {
    await t(page, 'ocorrencia').filter({ hasText: nome }).getByTestId('marcar-feita').click()
    await t(page, 'folha-feita').waitFor()
    if (foto) await t(page, 'camera-input').setInputFiles(await fotoFalsa(page, { cor: '#8fbfae' }))
    if (foto) await t(page, 'camera-previa').waitFor()
    if (foto) await shot(page, '17-marcar-feita-com-foto')
    await t(page, 'confirmar-feita').click()
    await t(page, 'folha-feita').waitFor({ state: 'detached' })
  }
  await feita(A, 'Lavar a louça', { foto: true })
  await esperaSaldo(A, -35, 'louça de segunda (+5)'); ok('tarefa feita com foto de prova: +5 (1/7 de 30) para Ana')
  await A.goto(BASE + '#/album'); await A.getByText('Ana fez: Lavar a louça do jantar').first().waitFor().catch(() => {}); await shot(A, '18-album-prova')
  await abrirJogo(A)
  await t(B, 'garantia').waitFor()
  assert.equal((await t(B, 'garantia-reservado').textContent()).trim(), '88', 'Bia reservou 93 e 5 já foi para a Ana')
  await shot(B, '19-bia-garantia')

  await precisaInstante('2026-12-22T20:00:00-03:00')
  await t(A, 'ocorrencia').filter({ hasText: 'Lavar a louça' }).waitFor()
  await feita(A, 'Lavar a louça'); await esperaSaldo(A, -30, 'louça de terça')
  await precisaInstante('2026-12-23T12:00:00-03:00')
  await feita(A, 'Tirar o lixo'); await esperaSaldo(A, -28, 'lixo de quarta (+2)')
  await t(B, 'ocorrencia').filter({ hasText: 'Limpar o banheiro' }).getByTestId('marcar-feita').click()
  await t(B, 'confirmar-feita').click(); await t(B, 'folha-feita').waitFor({ state: 'detached' })
  await esperaSaldo(B, -53, 'banheiro da Bia (+40)'); ok('Bia faz o banheiro e recebe os 40 combinados; a louça de quarta ficou sem fazer')
  await shot(A, '20-semana-meio', { scroll: 0 })

  // louça de quarta vence à meia-noite
  await precisaInstante('2026-12-24T09:00:00-03:00')
  await esperaSaldo(A, -32, 'louça de quarta vencida (-4)'); await esperaSaldo(B, -45, 'louça de quarta devolvida em dobro a Bia (+8)')
  await t(A, 'vencidas').waitFor(); assert.match(await t(A, 'vencidas').textContent(), /Passou do prazo: 1 tarefa/)
  ok('prazo vencido devolve em dobro: Ana -4, Bia +8 (reserva de 4 + 4 tirados da Ana)')
  await shot(A, '21-prazo-vencido', { scroll: 300 })

  // domingo 12h: mercado, lixo do domingo e louça de domingo; horta fica sem fazer
  await precisaInstante('2026-12-27T12:00:00-03:00')
  await feita(A, 'Fazer a compra do mercado')
  await feita(A, 'Tirar o lixo')
  await feita(A, 'Lavar a louça')
  assert.equal(await t(A, 'ocorrencia').count(), 1, 'sobrou só a horta'); ok('domingo: mercado, lixo e louça feitos; horta ficou para trás')

  // domingo 18h: abre sozinho o leilão da semana seguinte; horta ainda vale até 23h59
  await precisaInstante('2026-12-27T18:30:00-03:00')
  await t(A, 'leilao-aberto').waitFor(); await t(B, 'leilao-aberto').waitFor()
  assert.match(await t(A, 'leilao-aberto').textContent(), /Semana de 28 de dez a 3 de jan/); ok('domingo 18h: o leilão da semana seguinte abre sozinho, sem ninguém apertar nada')
  await shot(A, '22-leilao-semana-seguinte')

  // segunda 00:30: tudo liquidado
  await precisaInstante('2026-12-28T00:30:00-03:00')
  await esperaSaldo(A, 1, 'saldo final de Ana'); await esperaSaldo(B, -1, 'saldo final de Bia')
  ok('liquidação final nas duas abas: Ana +1, Bia -1 (soma 0, saldo "no vermelho" só no Leilão)')
  const total = await casal(A)
  const ids = total.txs.map((x) => x.id)
  assert.equal(new Set(ids).size, ids.length); assert.ok(ids.every((i) => i.startsWith('leilao:')))
  assert.equal(total.txs.reduce((s, x) => s + x.amount, 0), 0)
  assert.ok(ids.includes(`leilao:2026-W52:${hortaId}_0:multa-paga`)); ok('transações com ids determinísticos, sem repetição, somando zero')
  await t(A, 'semana-passada').waitFor(); assert.match(await t(A, 'semana-passada').textContent(), /Ana \+1 · Bia \u22121/)
  await t(A, 'semana-passada').scrollIntoViewIfNeeded(); await shot(A, '23-semana-passada-liquidada')
  // reabrir e recarregar não duplica nada
  await B.reload(); await t(B, 'leilao').waitFor(); await A.reload(); await t(A, 'leilao').waitFor()
  await A.waitForTimeout(1500)
  const total2 = await casal(A)
  assert.equal(total2.txs.length, total.txs.length); ok('recarregar as duas abas não duplica nenhuma transação (idempotente)')

  // ---- A casa
  await ir(A, 'casa'); await t(A, 'casa-vazio').waitFor(); await shot(A, '24-a-casa-aprendendo')
  await A.evaluate(async ([idA, idB]) => {
    const base = Date.UTC(2026, 10, 2, 3)
    const defs = [[[50, 30, 12], [8, 28, 14]], [[44, 35, 10], [5, 30, 16]], [[60, 40, 15], [9, 26, 12]]]
    for (let k = 0; k < 3; k++) {
      const inicio = base + k * 7 * 864e5
      const l = {
        v: 1, semana: `2026-W${45 + k}`, inicio, abertoEm: inicio - 1e9, fechaEm: inicio + 36e6, status: 'fechado', fechadoEm: inicio, motivo: 'todos', feitas: {},
        tarefas: [{ id: 's-banheiro', nome: 'Limpar o banheiro', freq: 'semanal', esforco: 'pesado', fase: 0 }, { id: 's-louca', nome: 'Lavar a louça do jantar', freq: 'diaria', esforco: 'leve', fase: 0 }, { id: 's-lixo', nome: 'Tirar o lixo', freq: 'vezes', vezes: 3, esforco: 'leve', fase: 0 }],
        resultado: ['s-banheiro', 's-louca', 's-lixo'].map((id, i) => { const a = defs[k][0][i], b = defs[k][1][i]; return { tarefaId: id, vencedor: b < a ? idB : idA, perdedor: b < a ? idA : idB, lances: { [idA]: a, [idB]: b }, valor: 0 } }),
      }
      await window.__nd.adapter.updateState('leilao', `semana-${l.semana}`, () => l)
    }
  }, [idA, idB])
  await t(A, 'casa-descobertas').waitFor({ timeout: 25000 })
  const odeiaA = await t(A, 'odeia').allTextContents()
  assert.ok(odeiaA.some((x) => /^1Limpar o banheiromédia 48,5$/.test(x))); assert.ok(odeiaA.some((x) => /^1Lavar a louça do jantarmédia 28,5$/.test(x))); ok('com 3 leilões fechados, "O que a casa descobriu" mostra o que cada um mais evita')
  await t(A, 'complementares').waitFor()
  await shot(A, '25-a-casa-descobertas'); await shot(A, '26-a-casa-descobertas-2', { scroll: 600 })

  assert.deepEqual(errors, [], 'erros de página: ' + errors.join(' | '))
  ok('nenhum erro de JavaScript nas páginas')
  console.log(`\nE2E do Leilão: ${passed} verificações passaram`)
} catch (e) {
  console.error('\nFALHOU:', e)
  for (const p of context.pages()) await p.screenshot({ path: SHOTS + 'falha-' + context.pages().indexOf(p) + '.png' }).catch(() => {})
  process.exitCode = 1
} finally {
  await browser.close()
}
