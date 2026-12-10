// E2E do Bolão da Vida (modo demo). Duas abas do mesmo contexto = dois celulares; o relógio simulado atravessa duas semanas e a virada do mês.
// Uso: BASE_URL=http://localhost:5203/ node e2e/bolao.mjs   (dev server em modo demo: VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite --port 5203 --strictPort)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { BASE, launch, t, criarCasal, entrarCasal, setClock, resetClock } from './helpers.mjs'

const shots = new URL('../screenshots/bolao/', import.meta.url).pathname
fs.mkdirSync(shots, { recursive: true })
let passed = 0
const ok = (name) => { passed++; console.log('  ok  ' + name) }
const { browser, context } = await launch()
const errors = []
context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
const shot = async (p, name, full = false) => { await p.waitForTimeout(400); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: shots + name + '.png', fullPage: full }) }
const txt = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ')

async function ir(page, hash) { await page.goto(BASE + hash); await page.waitForTimeout(250) }
async function propor(page, textos) {
  for (const x of textos) {
    await t(page, 'pred-texto').fill(x)
    await t(page, 'pred-add').click()
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid=pred-item]').length >= n, 0)
    await page.waitForTimeout(150)
  }
}
const MARCAS = [50, 60, 70, 80, 90, 99]
/** Responde as 6 previsões: specs = [[vai?, certeza]] */
async function responder(page, specs, { enviar = true, shotPrefix = '' } = {}) {
  for (let i = 0; i < specs.length; i++) {
    const [vai, p] = specs[i]
    await t(page, vai ? 'lado-sim' : 'lado-nao').click()
    const m = MARCAS.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a))
    await t(page, `marca-${m}`).click()
    for (let k = 0; k < Math.abs(p - m); k++) await t(page, p > m ? 'certeza-mais' : 'certeza-menos').click()
    assert.equal((await t(page, 'certeza-valor').textContent()).replace('%', ''), String(p))
    if (shotPrefix && i === 0) await shot(page, shotPrefix + '-passo')
    await t(page, 'proxima').click()
  }
  await t(page, 'revisao').waitFor()
  if (shotPrefix) await shot(page, shotPrefix + '-revisao', true)
  if (enviar) await t(page, 'enviar-respostas').click()
}
async function marcar(page, i, botao) { await t(page, `pred-${i}`).getByTestId(botao).click(); await page.waitForTimeout(150) }

try {
  // ---------------------------------------------------------------- casal e semana 1 (segunda 14/12/2026)
  const { page: A, code } = await criarCasal(context, 'Ana')
  const B = await entrarCasal(context, 'Bia', code)
  for (const p of [A, B]) await t(p, 'jogo-bolao').waitFor()
  assert.ok(await t(A, 'demo-badge').isVisible()); ok('casal criado em modo demo')
  await setClock(context, '2026-12-14T09:00:00-03:00')
  await A.waitForTimeout(300)

  // Início: mensagem útil pedindo ação
  let st = await t(A, 'status-bolao').textContent()
  assert.match(st, /proponha suas 3 previsões/); assert.equal(await t(A, 'jogo-bolao').getAttribute('data-action'), 'sim')
  await shot(A, '01-inicio-semana-nova')
  ok('Início: "Semana nova: proponha suas 3 previsões" sobe como ação')

  await t(A, 'jogo-bolao').click(); await t(B, 'jogo-bolao').click()
  await t(A, 'propor').waitFor()
  assert.match(await t(A, 'semana-faixa').textContent(), /14 a 20 de dez/)
  await shot(A, '02-propor-vazio', true)
  // inspiração, nunca preenchida sozinha
  await t(A, 'ideias-toggle').click()
  const n1 = await t(A, 'ideias-lista').locator('li').count(); assert.equal(n1, 5)
  const antes = await t(A, 'ideias-lista').innerText()
  await t(A, 'ideias-outras').click(); assert.notEqual(await t(A, 'ideias-lista').innerText(), antes)
  assert.equal(await t(A, 'pred-texto').inputValue(), '')
  await shot(A, '03-propor-ideias', true)
  await t(A, 'ideias-toggle').click()
  ok('sugestões aparecem, mudam e nunca preenchem o campo')

  // validação e propor
  await t(A, 'pred-texto').fill('curto'); assert.ok(await t(A, 'pred-add').isDisabled()); ok('texto curto não deixa propor')
  const textosA = ['Vamos pedir pizza no sábado mesmo com a geladeira cheia', 'Alguém vai deixar um copo esquecido na sala até o dia seguinte', 'A gente vai ver pelo menos um episódio inteiro sem olhar o celular']
  const textosB = ['O guarda-chuva vai ser esquecido em algum lugar', 'Vamos dormir depois da meia-noite em pelo menos um dia de semana', 'Vai sobrar comida da janta para o almoço de amanhã']
  await t(A, 'pred-texto').fill('')
  await propor(A, textosA)
  assert.match(await t(A, 'contagem-minhas').textContent(), /3 de 3/)
  assert.equal(await t(A, 'pred-texto').count(), 0); ok('Ana propõe 3 e o campo some (máximo de 3 por pessoa)')
  assert.match(await t(B, 'contagem-dela').textContent(), /3 de 3/)
  await propor(B, ['Vamos pedir pizza no sábado mesmo com a geladeira cheia'])
  assert.match(await t(B, 'contagem-minhas').textContent(), /0 de 3|1 de 3/)
  // repetida recusada: continua 0 de 3
  assert.match(await t(B, 'contagem-minhas').textContent(), /0 de 3/); ok('previsão repetida é recusada')
  await shot(B, '04-propor-parcial', true)
  await propor(B, textosB)
  for (const p of [A, B]) await t(p, 'fase-responder').waitFor()
  ok('com as 6 previsões prontas, os dois passam para responder')

  // responder em segredo: Ana primeiro
  await shot(A, '05-responder-previsao')
  const respA = [[true, 90], [false, 80], [true, 99], [true, 60], [false, 70], [true, 50]]
  const respB = [[false, 99], [false, 60], [true, 70], [true, 80], [true, 90], [false, 55]]
  // arrastar o controle
  await t(A, 'lado-sim').click()
  await t(A, 'certeza').scrollIntoViewIfNeeded()
  const box = await t(A, 'certeza').boundingBox()
  await A.mouse.move(box.x + box.width * 0.15, box.y + box.height / 2); await A.mouse.down()
  await A.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2, { steps: 6 }); await A.mouse.up()
  const arrastado = +(await t(A, 'certeza-valor').textContent()).replace('%', '')
  assert.ok(arrastado >= 90 && arrastado <= 99, 'arrasto leva o valor para o fim: ' + arrastado)
  await t(A, 'marca-50').click(); assert.equal(await t(A, 'certeza-valor').textContent(), '50%')
  assert.match(await t(A, 'certeza-pontos').textContent(), /0,0.*0,0/)
  await t(A, 'marca-99').click(); assert.match(await t(A, 'certeza-pontos').textContent(), /\+10,0.*[−-]29,2/)
  await t(A, 'marca-60').click(); assert.match(await t(A, 'certeza-pontos').textContent(), /\+3,6/)
  ok('controle de certeza: arrastar, marcas, ajuste fino e pré-visualização de pontos (50→0, 60→+3,6, 99→+10/-29,2)')

  await responder(A, respA, { shotPrefix: '06-responder' })
  await t(A, 'respostas-enviadas').waitFor()
  assert.equal(await t(A, 'secret-badge').getAttribute('data-state'), 'eu')
  await t(B, 'secret-badge').waitFor().catch(() => {})
  await B.waitForTimeout(400)
  assert.ok(!/Ana: (vai|não vai)/.test(await txt(B)), 'B não vê as respostas de A antes de terminar')
  await shot(A, '07-respostas-enviadas')
  ok('respostas da Ana ficam em segredo (Bia não vê nada)')
  // Início da Bia mostra a pendência
  await ir(B, '#/'); st = await t(B, 'status-bolao').textContent()
  assert.match(st, /Responda até quarta/); assert.equal(await t(B, 'jogo-bolao').getAttribute('data-action'), 'sim')
  await t(B, 'jogo-bolao').click(); await t(B, 'fase-responder').waitFor()
  assert.equal(await t(B, 'secret-badge').count(), 0)
  await responder(B, respB)
  for (const p of [A, B]) await t(p, 'espera').waitFor()
  await B.waitForTimeout(300)
  ok('quando a Bia termina, os dois passam a "esperar" e as respostas são reveladas')
  const tA = await txt(A)
  assert.match(tA, /Bia: não vai · 99%/); assert.match(tA, /Você: vai · 90%/)
  assert.match(await txt(B), /Ana: vai · 90%/)
  await shot(A, '08-respostas-reveladas', true)
  ok('respostas dos dois aparecem depois da revelação')

  // ainda não é hora de resolver
  await setClock(context, '2026-12-19T17:30:00-03:00')
  await A.waitForTimeout(300)
  assert.equal(await t(A, 'resolver').count(), 0)
  assert.match(await t(A, 'prazo').textContent(), /sábado, 18h/); ok('sábado 17h30: ainda não dá para marcar')
  await ir(A, '#/'); st = await t(A, 'status-bolao').textContent(); assert.match(st, /Resultado a partir de sábado/)
  await setClock(context, '2026-12-19T18:05:00-03:00')
  await ir(A, '#/'); assert.equal(await t(A, 'jogo-bolao').getAttribute('data-action'), 'sim'); assert.match(await t(A, 'status-bolao').textContent(), /6 previsões esperam/)
  await shot(A, '09-inicio-hora-do-resultado')
  await t(A, 'jogo-bolao').click(); await t(B, 'resolver').waitFor().catch(async () => { await ir(B, '#/jogo/bolao'); await t(B, 'resolver').waitFor() })
  await t(A, 'resolver').waitFor()
  ok('sábado 18h: abre a marcação de resultados')

  // 0: Ana marca aconteceu, Bia confirma | 1: Ana não aconteceu, Bia confirma | 2: Ana aconteceu, Bia DISCORDA (polêmica)
  // 3: Bia marca primeiro, Ana confirma | 4: os dois marcam aconteceu | 5: só Ana marca (fica sem resultado)
  await marcar(A, 0, 'marca-aconteceu'); await t(B, 'pred-0').getByTestId('confirmo').waitFor(); await marcar(B, 0, 'confirmo')
  await marcar(A, 1, 'marca-nao'); await t(B, 'pred-1').getByTestId('confirmo').waitFor(); await marcar(B, 1, 'confirmo')
  await marcar(A, 2, 'marca-aconteceu'); await t(B, 'pred-2').getByTestId('discordo').waitFor()
  await shot(B, '10-resolver-confirmar', true)
  await marcar(B, 2, 'discordo')
  await marcar(B, 3, 'marca-aconteceu'); await t(A, 'pred-3').getByTestId('confirmo').waitFor(); await marcar(A, 3, 'confirmo')
  await marcar(A, 4, 'marca-aconteceu'); await t(B, 'pred-4').getByTestId('confirmo').waitFor(); await marcar(B, 4, 'confirmo')
  await marcar(A, 5, 'marca-nao')
  await A.waitForTimeout(300)
  const dados = await A.evaluate(() => [0, 1, 2, 3, 4, 5].map((i) => document.querySelector(`[data-testid=pred-${i}]`).getAttribute('data-outcome')))
  assert.deepEqual(dados, ['sim', 'nao', 'polemica', 'sim', 'sim', 'sem'])
  assert.match(await t(A, 'pred-2').innerText(), /Polêmica/)
  assert.match(await t(A, 'pendentes').textContent(), /Você marcou tudo/)
  await shot(A, '11-resolver-marcado', true)
  ok('confirmação dupla; discordância vira "Polêmica"; marca solitária fica "sem resultado"')

  // ---------------------------------------------------------------- virada: liquidação preguiçosa e idempotente
  await setClock(context, '2026-12-21T08:00:00-03:00')
  await ir(A, '#/'); await ir(B, '#/')
  await A.waitForTimeout(600); await B.waitForTimeout(600)
  for (const p of [A, B]) await p.reload()
  await t(A, 'saldo-eu').waitFor(); await t(B, 'saldo-eu').waitFor(); await A.waitForTimeout(500)
  // Ana: 9,6 + 8,4 + 3,6 - 9,6 = 12,0; Bia: -29,2 + 3,6 + 8,4 + 9,6 = -7,6 -> Ana vence (+10) e as duas ganham +3
  assert.equal(await t(A, 'saldo-eu').textContent(), '13'); assert.equal(await t(B, 'saldo-eu').textContent(), '3')
  ok('Carinhos: vencedora +13 (10 + 3), a outra +3 (nunca negativo), sem duplicar nos dois celulares')
  const m = await A.evaluate(() => window.__nd.adapter.listMatches())
  assert.equal(m.filter((x) => x.game === 'bolao').length, 1); ok('uma única partida no Placar')
  await ir(A, '#/jogo/bolao'); await t(A, 'resultado-semana').waitFor()
  assert.match(await t(A, 'resultado-titulo').textContent(), /Você foi o melhor profeta/)
  assert.match(await t(A, 'placar-eu').textContent(), /\+12,0/); assert.match(await t(A, 'placar-outro').textContent(), /−7,6/)
  await ir(B, '#/jogo/bolao'); await t(B, 'resultado-semana').waitFor()
  assert.match(await t(B, 'resultado-titulo').textContent(), /Ana foi o melhor profeta/)
  await A.getByText('Ver previsão por previsão').click()
  await shot(A, '12-resultado-semana', true)
  ok('resultado da semana: Ana +12,0 pts, Bia -7,6 pts, Ana é a profeta')
  await A.evaluate(() => window.__nd.adapter.listStates('bolao', '')).then((l) => assert.equal(l.filter((x) => x.state.settled).length, 1))

  // ---------------------------------------------------------------- semana 2 (21/12): todos concordam (Ana vence de novo)
  const t2A = ['Vamos montar a árvore de Natal sem brigar', 'O panetone vai acabar antes do dia 25', 'Alguém vai se atrasar para a ceia de Natal']
  const t2B = ['Vai chover no dia da viagem', 'A gente vai ver o pôr do sol juntos', 'Vamos acordar depois das 10h em algum dia']
  await t(A, 'propor').waitFor(); await t(B, 'propor').waitFor()
  await propor(A, t2A); await propor(B, t2B)
  await t(A, 'fase-responder').waitFor()
  await setClock(context, '2026-12-22T20:00:00-03:00')
  await responder(A, [[true, 70], [true, 90], [false, 60], [true, 80], [false, 90], [true, 70]])
  await t(B, 'fase-responder').waitFor()
  await responder(B, [[true, 80], [false, 70], [true, 90], [true, 90], [false, 99], [true, 60]])
  await t(A, 'espera').waitFor()
  await setClock(context, '2026-12-26T18:30:00-03:00')
  await t(A, 'resolver').waitFor(); await t(B, 'resolver').waitFor()
  // aconteceu: 0 sim, 1 sim, 2 nao, 3 sim, 4 nao, 5 sim (os dois concordam em tudo)
  const res2 = ['marca-aconteceu', 'marca-aconteceu', 'marca-nao', 'marca-aconteceu', 'marca-nao', 'marca-aconteceu']
  for (let i = 0; i < 6; i++) { await marcar(A, i, res2[i]); await t(B, `pred-${i}`).getByTestId('confirmo').waitFor(); await marcar(B, i, 'confirmo') }
  ok('semana 2 resolvida por unanimidade')
  // Pontos: Ana: 70 sim certo=6,4; 90 sim certo=9,6; 60 não certo=3,6; 80 sim certo=8,4; 90 não certo=9,6; 70 sim certo=6,4 => 44,0
  //         Bia: 80 sim certo=8,4; 70 não errado=-9,6; 90 sim errado=-22,4; 90 sim certo=9,6; 99 não certo=10; 60 sim certo=3,6
  await setClock(context, '2027-01-04T08:30:00-03:00') // segunda: a semana 3 pertence a janeiro
  await ir(A, '#/'); await ir(B, '#/'); await A.waitForTimeout(600)
  await A.reload(); await B.reload(); await t(A, 'saldo-eu').waitFor(); await A.waitForTimeout(500)
  const sa = +(await t(A, 'saldo-eu').textContent()), sb = +(await t(B, 'saldo-eu').textContent())
  assert.ok(sa > 13 && sb >= 3, 'a semana 2 também gerou Carinhos')
  ok(`saldos após duas semanas: Ana ${sa}, Bia ${sb}`)

  // ---------------------------------------------------------------- fechamento do mês: Profeta e gráfico
  await ir(A, '#/jogo/bolao'); await ir(B, '#/jogo/bolao')
  await t(A, 'mes-fechado').waitFor()
  assert.match(await t(A, 'mes-fechado-texto').textContent(), /Você é o Profeta do Mês/)
  assert.match(await t(B, 'mes-fechado-texto').textContent(), /Ana é o Profeta do Mês/)
  await shot(A, '13-mes-fechado-banner')
  await t(A, 'aba-mes').click(); await t(A, 'profeta').waitFor()
  assert.equal((await t(A, 'profeta-nome').textContent()).trim(), 'Você')
  assert.match(await t(A, 'profeta-frase').textContent(), /fechou o mês na frente/)
  assert.match(await t(A, 'mes-placar-eu').textContent(), /2 semanas vencidas|1 semana vencida/)
  await shot(A, '14-profeta-do-mes')
  ok('virada de mês: Ana é a Profeta de dezembro (banner e aba Profeta)')
  await t(A, 'grafico-calibracao').waitFor()
  await t(A, 'faixa-90').click()
  assert.match(await t(A, 'faixa-detalhe').textContent(), /Faixa 90–99%/)
  assert.match(await t(A, 'faixa-detalhe').textContent(), /Você: \d+ de \d+/)
  await shot(A, '15-calibracao', true)
  await t(A, 'calibracao-tabela').locator('summary').click()
  assert.ok((await t(A, 'calibracao-tabela').innerText()).includes('90–99%'))
  await shot(A, '16-calibracao-tabela', true)
  await t(A, 'escopo-mes').click(); await t(A, 'grafico-calibracao').waitFor()
  ok('gráfico de calibração com as faixas, detalhe ao tocar e tabela alternativa')

  // ---------------------------------------------------------------- diário
  await t(A, 'aba-diario').click(); await t(A, 'diario').waitFor()
  assert.equal(await t(A, 'diario-item').count(), 12)
  await shot(A, '17-diario', true)
  await t(A, 'filtro-polemica').click()
  assert.equal(await t(A, 'diario-item').count(), 1); assert.match(await t(A, 'diario-item').innerText(), /Polêmica/)
  await shot(A, '18-diario-polemicas')
  await t(A, 'filtro-todas').click(); await t(A, 'autor-outro').click()
  assert.equal(await t(A, 'diario-item').count(), 6)
  await t(A, 'autor-todos').click(); await t(A, 'filtro-sim').click()
  assert.equal(await t(A, 'diario-item').count(), 3 + 4)
  await t(A, 'filtro-todas').click(); await t(A, 'diario-busca').fill('panetone')
  assert.equal(await t(A, 'diario-item').count(), 1)
  await t(A, 'diario-busca').fill('xyzxyz'); assert.match(await t(A, 'diario-contagem').textContent(), /^0 previsões/)
  ok('diário: lista as 12 previsões e filtra por resultado, autor e texto')

  // semana 3 já está aberta para novas previsões
  await t(A, 'aba-semana').click(); await t(A, 'propor').waitFor()
  await resetClock(context)
  assert.deepEqual(errors, [], 'sem erros de página: ' + errors.join(' | '))
  ok('nenhum erro de JavaScript na sessão')
  console.log(`\n${passed} verificações do Bolão passaram`)
} catch (e) {
  console.error('FALHOU:', e)
  for (const p of context.pages()) await p.screenshot({ path: shots + `_falha-${context.pages().indexOf(p)}.png`, fullPage: true }).catch(() => {})
  process.exitCode = 1
} finally {
  await browser.close()
}
