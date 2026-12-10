// E2E do Detetive da Casa (modo demo, duas abas do mesmo contexto = dois celulares, relógio simulado).
// Uso: BASE_URL=http://localhost:5201/ node e2e/detetive.mjs     (SHOTS=0 desliga os screenshots)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { BASE, launch, t, criarCasal, entrarCasal, setClock, advanceClock, resetClock } from './helpers.mjs'

const SHOTS = process.env.SHOTS !== '0'
const dir = new URL('../screenshots/detetive/', import.meta.url).pathname
fs.mkdirSync(dir, { recursive: true })
const scrollDown = (p, y = 99999) => p.evaluate((y) => window.scrollTo(0, y), y)
const scrollTop = (p) => p.evaluate(() => window.scrollTo(0, 0))
let passed = 0
const ok = (name) => { passed++; console.log('  ok  ' + name) }
const shot = async (p, name, rolado = false) => { if (!SHOTS) return; if (!rolado) await scrollTop(p); await p.waitForTimeout(450); await p.screenshot({ path: dir + name + '.png' }); console.log('      [foto] ' + name) }

const { browser, context } = await launch()
const errors = []
context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))

/** JPEG de uma "sala" desenhada: antes e depois (o depois tem o vaso em outro lugar e uma almofada nova). */
async function cena(page, quando, tom = 0) {
  const b64 = await page.evaluate(([quando, tom]) => {
    const w = 1200, h = 900, c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d')
    const parede = ['#d8c3a5', '#c9d6c8', '#d7c0c6', '#c3cfdc'][tom % 4]
    g.fillStyle = parede; g.fillRect(0, 0, w, h)
    g.fillStyle = '#8a6a4f'; g.fillRect(0, 640, w, 260)                       // chão
    g.fillStyle = '#eef3f5'; g.fillRect(780, 120, 280, 300); g.fillStyle = '#9fc4dd'; g.fillRect(795, 135, 120, 270); g.fillRect(925, 135, 120, 270)
    g.fillStyle = '#5b4636'; g.fillRect(60, 430, 560, 40)                      // sofá
    g.fillStyle = '#7a5f4b'; g.fillRect(60, 470, 560, 170); g.fillRect(40, 440, 50, 200); g.fillRect(590, 440, 50, 200)
    g.fillStyle = '#b4573b'; g.fillRect(140, 380, 120, 100)                    // almofada
    g.fillStyle = '#e0b45a'; g.fillRect(400, 395, 120, 90)
    g.fillStyle = '#6b4a2c'; g.fillRect(700, 580, 360, 40); g.fillRect(720, 620, 20, 90); g.fillRect(1020, 620, 20, 90) // mesa
    const vasoX = quando === 'antes' ? 760 : 900
    g.fillStyle = '#3d7ea6'; g.fillRect(vasoX, 480, 70, 100)                   // vaso azul
    g.fillStyle = '#4f8a4b'; g.beginPath(); g.arc(vasoX + 35, 455, 42, 0, 7); g.fill()
    if (quando !== 'antes') { g.fillStyle = '#4f9c5a'; g.fillRect(470, 392, 110, 90) } // almofada verde nova
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, w, 40)
    return c.toDataURL('image/jpeg', 0.85).split(',')[1]
  }, [quando, tom])
  return { name: `${quando}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') }
}

const status = (p) => t(p, 'status-detetive').textContent().then((s) => s.trim())
const abrirJogo = async (p) => { await p.goto(BASE + '#/'); await t(p, 'jogo-detetive').click(); await t(p, 'detetive').waitFor() }
const saldo = async (p) => { await p.goto(BASE + '#/'); await t(p, 'saldo-eu').waitFor(); return Number(await t(p, 'saldo-eu').textContent()) }
const hora = (dia, hhmm) => `2026-12-${dia}T${hhmm}:00-03:00`
const papelDe = (p) => t(p, 'papel-hoje').getAttribute('data-papel')

/** Culpado arma o mistério pelo formulário. */
async function armar(p, { comodo = 'Sala', desc = 'Troquei o vaso azul de lugar', altura = 'meio', cor = 'azul', tom = 0, ideia = false } = {}) {
  await t(p, 'armar').waitFor()
  assert.ok(await t(p, 'armar-enviar').isDisabled(), 'armar começa desabilitado')
  await t(p, 'foto-antes-campo').getByTestId('camera-input').setInputFiles(await cena(p, 'antes', tom))
  await t(p, 'foto-antes-campo').getByTestId('camera-previa').waitFor()
  if (ideia) { await t(p, 'ideia-pedir').click(); await t(p, 'ideia').waitFor(); await t(p, 'ideia-usar').click() }
  else await t(p, 'descricao').fill(desc)
  await t(p, 'foto-depois-campo').getByTestId('camera-input').setInputFiles(await cena(p, 'depois', tom))
  await t(p, 'foto-depois-campo').getByTestId('camera-previa').waitFor()
  await t(p, 'comodo').filter({ hasText: new RegExp(`^${comodo}$`) }).click()
  await t(p, `altura-${altura}`).click()
  await t(p, `cor-${cor}`).click()
  const d = await t(p, 'descricao').inputValue()
  await t(p, 'armar-enviar').click()
  await t(p, 'misterio-armado').waitFor()
  return d
}
async function palpitar(p, { comodo, texto }) {
  await t(p, 'palpite-comodo').filter({ hasText: new RegExp(`^${comodo}$`) }).click()
  await t(p, 'palpite-texto').fill(texto)
  await t(p, 'palpite-enviar').click()
  await t(p, 'palpite-confirmar').waitFor()
}
const julgarComo = async (p, sim) => { await t(p, sim ? 'veredito-sim' : 'veredito-nao').click(); await t(p, 'veredito-confirmar').click() }

try {
  // ============================================================ preparo: casal criado numa segunda-feira, 08h
  const boot = await context.newPage(); await boot.goto(BASE)
  await setClock(context, hora('14', '08:00'))
  const { page: A, code } = await criarCasal(context, 'Ana')
  const B = await entrarCasal(context, 'Bia', code)
  for (const p of [A, B]) await t(p, 'jogo-detetive').waitFor()
  await boot.close()
  ok('casal criado em 14/12 às 08h (relógio simulado)')

  // ============================================================ DIA 1 (14/12): Ana é a Culpada, Bia a Detetive
  assert.match(await status(A), /Hoje você é o Culpado\. Arme o mistério até as 20h/)
  assert.match(await status(B), /Hoje você é o Detetive\. Ana está preparando algo/)
  assert.equal(await t(A, 'jogo-detetive').getAttribute('data-action'), 'sim')
  assert.equal(await t(B, 'jogo-detetive').getAttribute('data-action'), 'nao')
  await shot(A, '01-inicio-culpado')
  await shot(B, '01b-inicio-detetive')
  ok('Início: "Hoje você é o Culpado" (cartão sobe) e "Hoje você é o Detetive" de manhã')

  await t(A, 'jogo-detetive').click(); await t(B, 'jogo-detetive').click()
  assert.equal(await papelDe(A), 'culpado'); assert.equal(await papelDe(B), 'detetive')
  await t(B, 'espera-arme').waitFor()
  await shot(B, '03-detetive-espera')
  await t(A, 'regras-sutileza').waitFor()
  assert.match(await t(A, 'regras-sutileza').textContent(), /trabalho, remédios, chaves/)
  await shot(A, '02-culpado-arme')
  await scrollDown(A, 700); await shot(A, '02b-culpado-arme-rolado', true); await scrollTop(A)
  ok('Culpado vê as regras de sutileza e o formulário; Detetive espera')

  // ideia sugerida
  await t(A, 'ideia-pedir').click(); const ideia1 = await t(A, 'ideia').textContent()
  await t(A, 'ideia-pedir').click(); const ideia2 = await t(A, 'ideia').textContent()
  assert.notEqual(ideia1, ideia2)
  ok('"Preciso de uma ideia" sugere outra ideia diferente a cada toque')
  await A.reload(); await t(A, 'armar').waitFor()

  // formulário incompleto não arma
  assert.ok(await t(A, 'armar-enviar').isDisabled()); ok('Armar fica desabilitado até tudo estar preenchido')

  await advanceClock(context, 10 * 3600_000) // 18h
  const desc1 = await armar(A, { comodo: 'Sala', desc: 'Troquei o vaso azul de lugar', altura: 'meio', cor: 'azul' })
  await shot(A, '04-culpado-armado')
  ok('Culpado arma às 18h: fotos antes/depois, cômodo, descrição, altura e cor')

  await t(B, 'algo-diferente').waitFor()
  await shot(B, '05-detetive-cacada')
  await B.goto(BASE + '#/'); assert.match(await status(B), /Tem algo diferente na casa\. Ache até as 22h/)
  assert.equal(await t(B, 'jogo-detetive').getAttribute('data-action'), 'sim')
  await shot(B, '05d-inicio-detetive-chamado'); await t(B, 'jogo-detetive').click(); await t(B, 'algo-diferente').waitFor()
  await scrollDown(B, 600); await shot(B, '05b-detetive-pistas-palpite', true); await scrollTop(B)
  ok('Detetive é avisado: "Tem algo diferente na casa"')

  // o segredo e as fotos estão trancados para a Bia (RLS no Supabase; no demo, a UI e o adapter escondem)
  const trancado = await B.evaluate(async () => {
    const a = window.__nd.adapter
    const dia = '2026-12-14'
    const rev = await a.getRevealed('detetive', dia)
    const ps = await a.listPhotos('detetive', dia)
    const urls = await Promise.all(ps.map((p) => a.photoUrl(p)))
    return { rev, n: ps.length, urls }
  })
  assert.deepEqual(trancado.rev, {}); assert.equal(trancado.n, 2); assert.deepEqual(trancado.urls, [null, null])
  const livre = await A.evaluate(async () => { const a = window.__nd.adapter; const ps = await a.listPhotos('detetive', '2026-12-14'); return (await Promise.all(ps.map((p) => a.photoUrl(p)))).every(Boolean) })
  assert.ok(livre); assert.ok(!(await B.content()).includes(desc1))
  ok('segredo e fotos trancados para o Detetive; o Culpado vê as próprias fotos')

  // pistas em ordem
  await advanceClock(context, 3600_000) // 19h
  assert.equal(await t(B, 'pedir-pista').count(), 1)
  assert.match(await t(B, 'vale-agora').textContent(), /3 pontos/)
  await t(B, 'pedir-pista').click()
  await t(B, 'pista-1-valor').filter({ hasText: 'Sala' }).waitFor()
  assert.match(await t(B, 'vale-agora').textContent(), /2 pontos/)
  assert.equal(await t(B, 'pista-2').getAttribute('data-estado'), 'proxima')
  assert.equal(await t(B, 'pista-3').getAttribute('data-estado'), 'trancada')
  assert.equal(await t(B, 'pedir-pista').count(), 1)
  ok('pista 1 revela o cômodo, só uma pista liberada por vez, e o valor do acerto cai para 2')
  await t(A, 'pistas-pedidas').filter({ hasText: 'já pediu 1 pista' }).waitFor()
  await shot(B, '05c-pista-pedida')
  ok('o Culpado vê que o Detetive pediu 1 pista')

  // palpite
  await palpitar(B, { comodo: 'Sala', texto: 'O vaso azul estava mais para o canto' })
  await shot(B, '06-palpite-confirmar')
  await t(B, 'palpite-confirmar').click()
  for (const p of [A, B]) await t(p, 'revelacao').waitFor()
  await t(A, 'julgamento').waitFor(); await t(B, 'espera-julgamento').waitFor()
  ok('o palpite revela o mistério na hora, nas duas abas')

  // slider antes/depois
  const range = t(B, 'comparador-range')
  await range.waitFor()
  await range.evaluate((el) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '25'); el.dispatchEvent(new Event('input', { bubbles: true })) })
  assert.match(await t(B, 'foto-antes').getAttribute('style'), /inset\(0(px)? 75%/)
  await t(B, 'foto-depois').waitFor(); await t(B, 'foto-antes').waitFor()
  assert.equal(await t(B, 'rev-comodo').textContent(), 'Sala')
  assert.match(await t(B, 'rev-descricao').textContent(), /vaso azul/)
  assert.match(await t(B, 'rev-altura').textContent(), /Na altura das mãos/)
  assert.match(await t(B, 'rev-cor').textContent(), /Azul/)
  assert.match(await t(B, 'rev-palpite').textContent(), /Acertou o cômodo/)
  await scrollDown(B, 330); await shot(B, '07-revelacao-slider', true)
  await scrollDown(B, 900); await shot(B, '07b-revelacao-detalhes', true); await scrollTop(B)
  await t(B, 'tela-cheia').click(); await t(B, 'lightbox').waitFor(); await t(B, 'lightbox-fechar').click()
  ok('revelação: controle deslizante antes/depois, cômodo, altura, cor, descrição, palpite e tela cheia')

  // julgamento
  assert.ok(await t(A, 'veredito-confirmar').isDisabled())
  await shot(A, '08-culpado-julga'); await scrollDown(A, 900); await shot(A, '08b-culpado-julga-botoes', true); await scrollTop(A)
  await julgarComo(A, true)
  for (const p of [A, B]) await t(p, 'resultado').waitFor()
  assert.equal(await t(B, 'resultado').getAttribute('data-tipo'), 'acertou')
  assert.match(await t(B, 'resultado-titulo').textContent(), /Você achou/)
  assert.match(await t(B, 'resultado-texto').textContent(), /1 pista: 2 pontos para você/)
  await shot(B, '10-resultado-detetive'); await shot(A, '10b-resultado-culpado')
  ok('Culpado julga "Acertou": com 1 pista o Detetive leva 2 pontos')

  // Carinhos, placar do app, Álbum (aguarda o fechamento preguiçoso)
  await A.waitForTimeout(600)
  assert.equal(await saldo(B), 2); assert.equal(await saldo(A), 0)
  ok('os 2 pontos viraram 2 Carinhos para a Bia (e nenhum para a Ana, sem duplicar)')
  const matches = await A.evaluate(async () => (await window.__nd.adapter.listMatches()).filter((m) => m.game === 'detetive'))
  assert.equal(matches.length, 1); assert.equal(matches[0].data.tipo, 'acertou')
  await A.goto(BASE + '#/album'); await t(A, 'momento-album').first().waitFor()
  assert.equal(await t(A, 'momento-album').count(), 1)
  assert.match(await t(A, 'momento-album').first().textContent(), /Detetive da Casa/)
  await shot(A, '16-album')
  await t(A, 'momento-album').first().click(); await t(A, 'lightbox').waitFor()
  assert.match(await t(A, 'lightbox').textContent(), /1 de 2/)
  await shot(A, '16b-album-foto'); await t(A, 'lightbox-fechar').click()
  ok('o dia revelado vai para o Álbum com as duas fotos e a descrição')

  await abrirJogo(A); await t(A, 'aba-temporada').click()
  assert.equal((await t(A, 'placar-pontos').allTextContents()).join(','), '0,2')
  await shot(A, '11-temporada')
  await t(A, 'aba-dias').click(); await t(A, 'dia-item').first().waitFor()
  await shot(A, '13-dias')
  ok('Temporada do mês mostra Ana 0 x Bia 2; lista de dias mostra o dia 14')

  await t(A, 'regras-abrir').click(); await t(A, 'regras').waitFor(); await shot(A, '14-regras')
  await A.getByRole('button', { name: 'Entendi' }).click()

  // ============================================================ DIA 2 (15/12): Bia é a Culpada. Ninguém palpita: às 22h revela
  await setClock(context, hora('15', '09:00'))
  await abrirJogo(A); await abrirJogo(B)
  assert.equal(await papelDe(B), 'culpado'); assert.equal(await papelDe(A), 'detetive')
  ok('no dia seguinte os papéis trocam sozinhos (Bia é a Culpada)')
  await setClock(context, hora('15', '19:00'))
  await armar(B, { comodo: 'Cozinha', desc: 'Pus a fruta laranja na outra tigela', altura: 'meio', cor: 'laranja', tom: 1 })
  await t(A, 'algo-diferente').waitFor()
  await setClock(context, hora('15', '21:59'))
  await A.waitForTimeout(300)
  assert.equal(await A.getByTestId('dia').getAttribute('data-fase'), 'caca'); ok('21h59 ainda dá para palpitar')
  await setClock(context, hora('15', '22:00'))
  for (const p of [A, B]) await t(p, 'resultado').waitFor()
  assert.equal(await t(A, 'resultado').getAttribute('data-tipo'), 'sem-palpite')
  for (const p of [A, B]) await t(p, 'revelacao').waitFor()
  assert.match(await t(A, 'rev-descricao').textContent(), /fruta laranja/)
  assert.match(await t(A, 'rev-palpite').textContent(), /não chegou a palpitar/)
  assert.match(await t(A, 'resultado-texto').textContent(), /Bia ganhou 2 pontos/)
  await shot(A, '10c-resultado-sem-palpite')
  await A.waitForTimeout(600)
  assert.equal(await saldo(B), 4); assert.equal(await saldo(A), 0)
  ok('às 22h sem palpite: revela sozinho, a Culpada leva 2 Carinhos (Bia 4, Ana 0)')

  // ============================================================ DIA 3 (16/12): Ana é a Culpada e não arma: folga às 20h
  await setClock(context, hora('16', '19:59'))
  await abrirJogo(A); await abrirJogo(B)
  assert.equal(await papelDe(A), 'culpado')
  await t(A, 'armar').waitFor(); await t(B, 'espera-arme').waitFor(); ok('19h59 ainda dá para armar')
  await setClock(context, hora('16', '20:00'))
  for (const p of [A, B]) await t(p, 'resultado').waitFor()
  assert.equal(await t(A, 'resultado').getAttribute('data-tipo'), 'folga')
  assert.match(await t(B, 'resultado-titulo').textContent(), /folga do mistério/)
  assert.equal(await t(A, 'armar').count(), 0)
  await shot(A, '15-folga')
  await A.goto(BASE + '#/'); assert.match(await status(A), /Dia de folga do mistério/)
  assert.equal(await t(A, 'jogo-detetive').getAttribute('data-action'), 'nao')
  assert.equal(await saldo(A), 0); assert.equal(await saldo(B), 4)
  const m3 = await A.evaluate(async () => (await window.__nd.adapter.listMatches()).filter((m) => m.game === 'detetive').length)
  assert.equal(m3, 2)
  ok('Culpado não armou até as 20h: dia de folga, ninguém pontua, nada vai ao placar')

  // ============================================================ DIA 4 (17/12): Bia é a Culpada. Ana erra, discorda, Bia decide de novo
  await setClock(context, hora('17', '10:00'))
  await abrirJogo(A); await abrirJogo(B)
  await armar(B, { comodo: 'Quarto', desc: 'Virei o porta-retrato para a parede', altura: 'alto', cor: 'preto', tom: 2 })
  await t(A, 'algo-diferente').waitFor()
  await setClock(context, hora('17', '12:00'))
  await palpitar(A, { comodo: 'Sala', texto: 'A cortina estava aberta' }); await t(A, 'palpite-confirmar').click()
  await t(B, 'julgamento').waitFor()
  assert.match(await t(B, 'rev-palpite').textContent(), /Outro cômodo/)
  await julgarComo(B, false)
  await t(A, 'contestar').waitFor(); await t(B, 'espera-contestacao').waitFor()
  assert.equal(await A.getByTestId('resultado').count(), 0)
  await shot(A, '09-detetive-contesta')
  await t(A, 'discordo').click()
  await t(B, 'julgamento').waitFor(); await t(A, 'espera-revisao').waitFor()
  assert.match(await t(B, 'julgamento').textContent(), /Última palavra/)
  await shot(B, '09b-culpado-revisa')
  await julgarComo(B, true)
  for (const p of [A, B]) await t(p, 'resultado').waitFor()
  assert.equal(await t(A, 'resultado').getAttribute('data-tipo'), 'acertou')
  assert.match(await t(A, 'resultado-texto').textContent(), /Sem nenhuma pista: 3 pontos para você/)
  await A.waitForTimeout(600)
  assert.equal(await saldo(A), 3); assert.equal(await saldo(B), 4)
  ok('"Não acertou" + Discordo + segunda decisão "Acertou": sem pista, a Ana leva 3 (só uma revisão)')

  // ============================================================ DIA 5 (18/12): Ana é a Culpada. 3 pistas, errou, Bia concorda
  await setClock(context, hora('18', '10:00'))
  await abrirJogo(A); await abrirJogo(B)
  await armar(A, { comodo: 'Banheiro', desc: 'Troquei o sabonete de lado', altura: 'chao', cor: 'verde', tom: 3 })
  await t(B, 'algo-diferente').waitFor()
  for (let n = 1; n <= 3; n++) { await t(B, 'pedir-pista').click(); await t(B, `pista-${n}-valor`).filter({ hasNotText: '…' }).waitFor(); await B.waitForTimeout(150) }
  assert.match(await t(B, 'pista-1-valor').textContent(), /Banheiro/)
  assert.match(await t(B, 'pista-2-valor').textContent(), /Perto do chão/)
  assert.match(await t(B, 'pista-3-valor').textContent(), /Verde/)
  assert.equal(await t(B, 'pedir-pista').count(), 0)
  assert.match(await t(B, 'vale-agora').textContent(), /1 ponto/)
  ok('3 pistas: cômodo, altura, cor, nessa ordem; acertar passa a valer 1 ponto')
  await palpitar(B, { comodo: 'Cozinha', texto: 'A fruteira mudou' }); await t(B, 'palpite-confirmar').click()
  await t(A, 'julgamento').waitFor()
  await julgarComo(A, false)
  await t(B, 'concordo').click()
  for (const p of [A, B]) await t(p, 'resultado').waitFor()
  assert.equal(await t(B, 'resultado').getAttribute('data-tipo'), 'errou')
  await A.waitForTimeout(600)
  assert.equal(await saldo(A), 5); assert.equal(await saldo(B), 4)
  ok('"Não acertou" + Concordo encerra na hora: a Culpada leva 2 (Ana 5, Bia 4)')

  // ============================================================ DIA 6 (19/12): julgamento atrasado vira pendência no dia seguinte
  await setClock(context, hora('19', '10:00'))
  await abrirJogo(A); await abrirJogo(B)
  await armar(B, { comodo: 'Escritório', desc: 'Virei o abajur para a parede', altura: 'meio', cor: 'amarelo', tom: 0 })
  await palpitar(A, { comodo: 'Escritório', texto: 'O abajur estava virado' }); await t(A, 'palpite-confirmar').click()
  await t(B, 'julgamento').waitFor()
  await setClock(context, hora('20', '09:00'))   // virou o dia sem o Culpado julgar
  await B.goto(BASE + '#/')
  assert.match(await status(B), /palpite de um dia passado/)
  assert.equal(await t(B, 'jogo-detetive').getAttribute('data-action'), 'sim')
  await shot(B, '17-inicio-pendencia')
  await t(B, 'jogo-detetive').click(); await t(B, 'pendencia').click()
  await t(B, 'julgamento').waitFor(); await julgarComo(B, true)
  await t(B, 'resultado').waitFor(); await B.waitForTimeout(600)
  assert.equal(await saldo(A), 8)
  await abrirJogo(B); await t(B, 'aba-dias').click(); await t(B, 'dia-item').first().waitFor()
  assert.equal(await t(B, 'dia-item').count(), 6)
  await shot(B, '13b-dias-varios')
  ok('dia anterior sem julgamento vira pendência no Início e no jogo; julgar depois pontua (Ana 8)')

  // ============================================================ fim de mês: banner, e virada para a nova temporada
  await setClock(context, hora('30', '10:00'))
  await abrirJogo(A)
  assert.equal(await t(A, 'banner-mes').count(), 0)
  await setClock(context, hora('31', '10:00'))
  await t(A, 'banner-mes').waitFor()
  assert.match(await t(A, 'banner-mes').textContent(), /Quem perder o mês planeja o próximo encontro/)
  assert.match(await t(A, 'banner-mes').textContent(), /Bia está perdendo|Por enquanto/)
  await shot(A, '12-banner-fim-de-mes')
  await t(A, 'aba-temporada').click(); await t(A, 'placar-mes').waitFor()
  assert.equal((await t(A, 'placar-pontos').allTextContents()).join(','), '8,4') // Ana 8, Bia 4 (ordem: eu, outro)
  await shot(A, '12b-temporada-fim')
  await t(A, 'banner-encontro').click(); await A.waitForURL(/jogo\/encontro/)
  ok('último dia do mês: banner "Quem perder o mês planeja o próximo encontro" com link para o Encontro (Ana 8 x Bia 4)')
  await setClock(context, '2027-01-01T10:00:00-03:00')
  await abrirJogo(A); await t(A, 'aba-temporada').click()
  assert.equal((await t(A, 'placar-pontos').allTextContents()).join(','), '0,0')
  assert.equal(await t(A, 'banner-mes').count(), 0)
  assert.match(await t(A, 'placar-mes').textContent(), /janeiro de 2027/)
  ok('1º de janeiro abre uma temporada nova, zerada')

  await resetClock(context)
  assert.deepEqual(errors, [], 'erros de página: ' + errors.join(' | '))
  ok('nenhum erro de JavaScript nas abas')
  console.log(`\n${passed} verificações do Detetive da Casa passaram.`)
} catch (e) {
  console.error('\nFALHOU:', e)
  for (const p of context.pages()) await p.screenshot({ path: `/tmp/claude-0/s/165616689686/scratchpad/falha-${context.pages().indexOf(p)}.png` }).catch(() => {})
  process.exitCode = 1
} finally {
  await browser.close()
}
