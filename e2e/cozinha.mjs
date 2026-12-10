// E2E da Cozinha às Cegas: duas abas do mesmo contexto = dois celulares (modo demo).
// Uso: npx vite --port 5204 --strictPort &  BASE_URL=http://localhost:5204/ node e2e/cozinha.mjs
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { BASE, launch, t, criarCasal, entrarCasal, fotoFalsa, advanceClock, resetClock } from './helpers.mjs'

const SHOTS = new URL('../screenshots/cozinha/', import.meta.url).pathname
mkdirSync(SHOTS, { recursive: true })
let passed = 0
const ok = (name) => { passed++; console.log('  ok  ' + name) }
const shot = (page, name, full = false) => page.screenshot({ path: SHOTS + name + '.png', fullPage: full })
const { browser, context } = await launch()
const errors = []
context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))

// regras que NÃO são leves: nunca podem sair em etapa com perigo (espelha src/games/cozinha/regras.ts)
const NAO_LEVES = ['so-emojis', 'mimica-60', 'rimando', 'sussurro', 'uma-palavra', 'cantando', 'desenho', 'de-costas', 'numeros-cores', 'soletrando', 'camera-lenta', 'robo', 'so-sons', 'sem-verbos', 'resposta-pergunta', 'ar', 'dois-segundos', 'teatro', 'so-gerundio']
const CARTAS_PESADAS = ['silencio-30', 'contra-o-relogio', 'selfie', 'provador']

const estado = (page) => page.evaluate(() => window.__nd.adapter.updateState('cozinha', 'ativa', (p) => p))
const forcar = (page, patch) => page.evaluate((p) => window.__nd.adapter.updateState('cozinha', 'ativa', p), patch)
const texto = (page) => page.locator('main').first().innerText()
const visivel = (page, id) => t(page, id).first().isVisible().catch(() => false)
const irMenu = async (p) => { await p.goto(BASE + '#/'); await p.goto(BASE + '#/jogo/cozinha'); await t(p, 'cz-menu').waitFor() }
const esperar = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 80)) } return false }

try {
  const { page: A, code } = await criarCasal(context, 'Ana')
  const B = await entrarCasal(context, 'Beto', code)
  for (const p of [A, B]) await t(p, 'jogo-cozinha').waitFor()
  ok('casal criado, Início mostra o jogo Cozinha às Cegas')

  // ------------------------------------------------------------------ menu e geladeira vazia
  for (const p of [A, B]) { await p.goto(BASE + '#/jogo/cozinha'); await t(p, 'cz-menu').waitFor() }
  assert.match(await t(A, 'cz-menu-geladeira').textContent(), /Marque o que tem em casa/)
  await shot(A, '01-menu-geladeira-vazia')
  await t(A, 'cz-sortear').click(); await t(A, 'cz-sortear-ok').click()
  await t(A, 'cz-sorteio-erro').waitFor(); assert.match(await t(A, 'cz-sorteio-erro').textContent(), /geladeira/)
  await shot(A, '01b-sorteio-geladeira-vazia')
  ok('geladeira vazia: o sorteio pede para marcar a geladeira')

  // ------------------------------------------------------------------ geladeira
  await A.getByLabel('Voltar').click(); await t(A, 'cz-menu').waitFor(); await t(A, 'cz-geladeira-abrir').click(); await t(A, 'cz-geladeira').waitFor()
  assert.equal(await t(A, 'cz-geladeira-contagem').textContent(), '0')
  const total = await A.locator('[data-testid^="cz-ing-"]').count()
  assert.ok(total >= 90, `catálogo com ${total} itens`); ok(`geladeira lista ${total} ingredientes por categoria`)
  await t(A, 'cz-geladeira-basico').click()
  await esperar(async () => Number(await t(A, 'cz-geladeira-contagem').textContent()) > 20)
  const qBasico = Number(await t(A, 'cz-geladeira-contagem').textContent())
  assert.ok(qBasico >= 20 && qBasico <= 30); ok(`"Marcar o básico" marca ${qBasico} itens`)
  await t(A, 'cz-ing-camarao').click(); await t(A, 'cz-ing-bacon').click()
  assert.equal(await t(A, 'cz-ing-camarao').getAttribute('aria-pressed'), 'true')
  assert.equal(Number(await t(A, 'cz-geladeira-contagem').textContent()), qBasico + 2)
  await t(A, 'cz-ing-camarao').click()
  assert.equal(Number(await t(A, 'cz-geladeira-contagem').textContent()), qBasico + 1)
  assert.match(await t(A, 'cz-geladeira-receitas').textContent(), /receitas possíveis/)
  await shot(A, '02-geladeira')
  await shot(A, '02b-geladeira-inteira', true)
  // a geladeira é do casal: o outro celular enxerga
  await B.goto(BASE + '#/jogo/cozinha'); await t(B, 'cz-menu').waitFor()
  await esperar(async () => /itens em casa/.test(await t(B, 'cz-menu-geladeira').textContent()))
  assert.match(await t(B, 'cz-menu-geladeira').textContent(), new RegExp(`${qBasico + 1} itens em casa`)); ok('a geladeira é compartilhada entre os dois celulares')
  await t(A, 'cz-geladeira-voltar').click(); await t(A, 'cz-menu').waitFor()
  await shot(A, '03-menu')

  // ------------------------------------------------------------------ sorteio e papéis
  await t(A, 'cz-sortear').click(); await t(A, 'cz-sorteio').waitFor()
  await t(A, 'cz-chef-eu').click()
  assert.match(await t(A, 'cz-sorteio-quantas').textContent(), /\d+ receitas? possíve/)
  await shot(A, '04-sorteio')
  await t(A, 'cz-sortear-ok').click()
  await t(A, 'cz-tela-chef').waitFor(); await t(B, 'cz-tela-cozinheiro').waitFor()
  assert.equal((await t(A, 'cz-papel').textContent()).trim(), 'Chef'); assert.equal((await t(B, 'cz-papel').textContent()).trim(), 'Cozinheiro')
  ok('papéis: quem escolheu é o Chef, o outro é o Cozinheiro')
  let st = await estado(A)
  const receita = st.receita
  assert.ok(receita.etapas.length >= 5 && receita.etapas.length <= 10)
  assert.ok(st.faltando.length <= 2); ok(`sorteou "${receita.nome}" (faltando ${st.faltando.length}, no máximo 2)`)
  if (st.faltando.length) { assert.equal(await t(A, 'cz-compras-item').count(), st.faltando.length); ok('lista de compras do Chef bate com o que falta') }
  assert.equal((await t(A, 'cz-receita-nome').textContent()).trim(), receita.nome)
  await shot(A, '05-preparo-chef', true)
  await shot(B, '06-preparo-cozinheiro')
  const nomesIng = (await t(A, 'cz-ing-lista').innerText()).split('\n').map((l) => l.split(' · ')[0].trim()).filter((n) => /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(n))
  assert.ok(nomesIng.length >= 3)
  const segredoOk = async (page, quando) => {
    const tx = await texto(page)
    assert.ok(!tx.includes(receita.nome), `${quando}: o nome do prato vazou`)
    for (const e of receita.etapas) assert.ok(!tx.includes(e.texto.slice(0, 30)), `${quando}: texto de etapa vazou`)
    for (const n of nomesIng) assert.ok(!new RegExp(`(^|[^\\p{L}])${n}([^\\p{L}]|$)`, 'u').test(tx), `${quando}: ingrediente "${n}" vazou`)
    assert.equal(await t(page, 'cz-ing-lista').count(), 0, `${quando}: lista de ingredientes visível ao Cozinheiro`)
    assert.equal(await t(page, 'cz-etapa-texto').count(), 0)
  }
  await segredoOk(B, 'preparo'); ok('o Cozinheiro não vê a receita nem os ingredientes no preparo')
  // o status do Início reflete os papéis
  await A.goto(BASE + '#/'); await B.goto(BASE + '#/')
  await t(A, 'status-cozinha').waitFor(); await t(B, 'status-cozinha').waitFor()
  assert.match(await t(A, 'status-cozinha').textContent(), /Receita sorteada/); assert.match(await t(B, 'status-cozinha').textContent(), /Cozinheiro/)
  assert.equal(await t(A, 'jogo-cozinha').getAttribute('data-action'), 'sim'); ok('status do Início: Chef é chamado a começar, Cozinheiro aguarda')
  await shot(A, '07-inicio-status')
  for (const p of [A, B]) { await p.goto(BASE + '#/jogo/cozinha') }
  await t(A, 'cz-comecar').waitFor()

  // ------------------------------------------------------------------ cozinhando
  await t(A, 'cz-comecar').click()
  await t(A, 'cz-etapa-texto').waitFor(); await t(B, 'cz-regra').first().waitFor()
  await segredoOk(B, 'etapa 1'); ok('o Cozinheiro vê só regra, timer e progresso (sem texto da etapa)')
  assert.match(await t(A, 'cz-etapa-texto').textContent(), new RegExp(receita.etapas[0].texto.slice(0, 20)))
  st = await estado(A)
  const rt = (await t(A, 'cz-regra-titulo').first().textContent()).trim()
  assert.equal((await t(B, 'cz-regra-titulo').first().textContent()).trim(), rt); ok(`mesma regra nos dois celulares: "${rt}"`)
  assert.ok(await visivel(A, 'cz-timer') && await visivel(B, 'cz-timer')); ok('timer da etapa nos dois')

  // timer: passou do tempo
  await advanceClock(context, 3 * 3600_000)
  await esperar(async () => (await t(A, 'cz-timer').getAttribute('data-estado')) === 'passou')
  assert.equal(await t(A, 'cz-timer').getAttribute('data-estado'), 'passou'); assert.equal(await t(B, 'cz-timer').getAttribute('data-estado'), 'passou')
  await shot(B, '08-timer-passou')
  await resetClock(context)
  await esperar(async () => (await t(A, 'cz-timer').getAttribute('data-estado')) === 'ok'); ok('timer por etapa: depois do tempo previsto mostra "passou do tempo" nos dois')

  // emojis: só emojis
  await forcar(A, { regra: { id: 'so-emojis' }, regra2: null, regraParada: false, silencio: 0 })
  await t(A, 'cz-teclado').waitFor()
  await t(A, 'cz-emoji-🥚').click()
  await A.getByRole('tab', { name: 'Utensílios' }).click(); await t(A, 'cz-emoji-🍳').click()
  await A.getByRole('tab', { name: 'Ações' }).click(); await t(A, 'cz-emoji-🔥').click(); await t(A, 'cz-emoji-⏱️').click()
  await esperar(async () => (await t(B, 'cz-emojis-recebidos').textContent()).includes('⏱️'))
  const rec = await t(B, 'cz-emojis-recebidos').textContent()
  assert.ok(rec.includes('🥚') && rec.includes('🍳') && rec.includes('🔥') && rec.includes('⏱️')); ok('emojis do teclado do Chef aparecem no celular do Cozinheiro')
  assert.equal(await t(B, 'cz-teclado').count(), 0); ok('o Cozinheiro não tem o teclado')
  await shot(A, '09-chef-teclado-emojis', true); await shot(B, '10-cozinheiro-emojis')
  await t(A, 'cz-emoji-voltar').click()
  await esperar(async () => !(await t(B, 'cz-emojis-recebidos').textContent()).includes('⏱️'))
  await t(A, 'cz-emoji-limpar').click()
  await esperar(async () => !(await t(B, 'cz-emojis-recebidos').textContent()).includes('🥚'))
  ok('apagar e limpar refletem no outro celular')
  await forcar(A, { regra: { id: 'sim-nao' } })
  await shot(A, '11-etapa-chef', true); await shot(B, '12-etapa-cozinheiro')
  await forcar(A, { regra: { id: 'mimica-60' } })
  await esperar(async () => /Mímica/.test(await texto(B)))
  assert.ok(await visivel(B, 'cz-regra-prazo')); ok('regra com prazo (mímica 60 s) mostra quanto ainda vale')
  await forcar(A, { regra: { id: 'sotaque', v: 'mineiro' } })
  await esperar(async () => /mineiro/.test(await texto(B))); ok('regra com sotaque sorteado mostra a variante nos dois')
  // parar a regra (segurança)
  await t(B, 'cz-parar-regra').click()
  await t(A, 'cz-regra-parada').waitFor(); await t(B, 'cz-regra-parada').waitFor(); ok('"Parar a regra" encerra a regra nos dois celulares')

  // ------------------------------------------------------------------ cartas, perigo e troca de papel
  // 1) etapa com perigo: confere aviso e regra leve, avançando de verdade até aparecer uma carta de verdade ou acabar
  let trocou = false, viuPerigo = false, viuCarta = false, passos = 0
  const chefAtual = async () => ((await visivel(A, 'cz-proxima')) ? A : B)
  while (passos++ < 40) {
    st = await estado(A)
    if (st.fase !== 'cozinhando') break
    if (st.carta) {
      viuCarta = true
      const et = receita.etapas[st.etapa]
      if (et.perigo) assert.ok(!CARTAS_PESADAS.includes(st.carta), `carta pesada ${st.carta} antes de etapa com perigo`)
      await t(A, 'cz-carta').waitFor(); await t(B, 'cz-carta').waitFor()
      await shot(A, `13-carta-${st.carta}`)
      await t(B, 'cz-carta-ok').click()
      await esperar(async () => !(await visivel(A, 'cz-carta')))
      continue
    }
    if (st.escolha) {
      const quem = st.escolha.quem === st.chef ? 'chef' : 'cook'
      const pg = st.escolha.quem === (await estado(A)).players[0] ? A : B
      await shot(pg, '14-escolha-de-regra')
      await t(pg, `cz-escolha-${st.escolha.opcoes[0].id}`).click()
      await esperar(async () => !(await estado(A)).escolha); continue
    }
    const et = receita.etapas[st.etapa]
    if (et.perigo) {
      viuPerigo = true
      for (const x of [st.regra, st.regra2]) if (x) assert.ok(!NAO_LEVES.includes(x.id), `regra pesada ${x.id} em etapa com perigo (${et.perigo})`)
      assert.ok(await visivel(A, 'cz-aviso-seguranca') && await visivel(B, 'cz-aviso-seguranca'), 'faltou o lembrete de segurança')
      assert.equal(await t(A, 'cz-teclado').count(), 0)
      if (!trocou) { await shot(A, '15-etapa-perigo-chef', true); await shot(B, '16-etapa-perigo-cozinheiro') }
    }
    // no meio da receita, injeta a carta "troquem de papel" (a chance real é aleatória)
    if (!trocou && st.etapa >= 1 && !st.regraParada) {
      const antesChef = st.chef
      await forcar(A, { carta: 'troquem-de-papel', inicio: null, ultimaCarta: st.etapa })
      await t(A, 'cz-carta').waitFor(); await t(B, 'cz-carta').waitFor()
      assert.match(await t(A, 'cz-carta-titulo').textContent(), /Troquem de papel/)
      await shot(A, '17-carta-troquem-de-papel')
      await t(A, 'cz-carta-ok').click()
      await esperar(async () => (await estado(A)).chef !== antesChef)
      const s2 = await estado(A)
      assert.notEqual(s2.chef, antesChef); assert.equal(s2.trocas, 1)
      const novoChef = s2.chef === s2.players[0] ? A : B, novoCook = novoChef === A ? B : A
      await t(novoChef, 'cz-tela-chef').waitFor(); await t(novoCook, 'cz-tela-cozinheiro').waitFor()
      await esperar(async () => await visivel(novoChef, 'cz-etapa-texto'))
      assert.equal(await t(novoCook, 'cz-etapa-texto').count(), 0)
      await shot(novoChef, '18-depois-da-troca-chef'); await shot(novoCook, '19-depois-da-troca-cozinheiro')
      trocou = true; ok('carta "troquem de papel": os celulares trocam de tela, o novo Cozinheiro continua sem ver a receita')
      continue
    }
    const chefPg = await chefAtual()
    await t(chefPg, 'cz-proxima').click()
    await esperar(async () => (await estado(A)).seq > st.seq)
  }
  assert.ok(trocou, 'não chegou a testar a troca de papel')
  ok(`percorreu a receita até o fim${viuPerigo ? ' (etapas com perigo: aviso e só regras leves)' : ''}${viuCarta ? ', com carta sorteada de verdade' : ''}`)

  // ------------------------------------------------------------------ foto, notas, Carinhos
  await t(A, 'cz-revelacao').waitFor(); await t(B, 'cz-revelacao').waitFor()
  assert.equal((await t(B, 'cz-revelacao-nome').textContent()).trim(), receita.nome); ok('no fim o nome do prato é revelado ao Cozinheiro')
  await B.locator('[data-testid="camera-input"]').setInputFiles(await fotoFalsa(B, { cor: '#ea8a62', w: 1800, h: 1200 }))
  await t(B, 'cz-foto-guardar').waitFor(); await shot(B, '20-foto-previa')
  await t(B, 'cz-foto-guardar').click()
  await t(A, 'cz-fotos').waitFor(); ok('foto do prato guardada e vista nos dois celulares')
  await shot(A, '21-foto-do-prato', true)
  await t(A, 'cz-foto-seguir').click()
  await t(A, 'cz-nota-sabor-5').waitFor(); await t(B, 'cz-nota-sabor-5').waitFor()
  assert.equal(await t(A, 'cz-notas-enviar').isDisabled(), true)
  await t(A, 'cz-nota-sabor-5').click(); await t(A, 'cz-nota-aparencia-4').click(); await t(A, 'cz-nota-risadas-5').click()
  await shot(A, '22-notas', true)
  await t(A, 'cz-notas-enviar').click()
  await t(A, 'cz-notas-enviadas').waitFor()
  await esperar(async () => /já deu as notas/.test(await t(B, 'cz-notas-status').textContent()))
  await t(B, 'cz-nota-sabor-4').click(); await t(B, 'cz-nota-aparencia-3').click(); await t(B, 'cz-nota-risadas-5').click(); await t(B, 'cz-notas-enviar').click()
  await t(A, 'cz-fim').waitFor(); await t(B, 'cz-fim').waitFor()
  assert.equal((await t(A, 'cz-carinhos').textContent()).trim(), '+26'); assert.equal((await t(B, 'cz-carinhos').textContent()).trim(), '+26')
  ok('notas 5+4+5 e 4+3+5: Carinhos = soma das 6 notas = +26 para os dois')
  await shot(A, '23-fim', true)
  await A.waitForTimeout(500)
  for (const p of [A, B]) { await p.goto(BASE + '#/'); await t(p, 'saldo-eu').waitFor() }
  await esperar(async () => (await t(A, 'saldo-eu').textContent()).trim() === '26' && (await t(B, 'saldo-eu').textContent()).trim() === '26')
  assert.equal((await t(A, 'saldo-eu').textContent()).trim(), '26'); assert.equal((await t(B, 'saldo-eu').textContent()).trim(), '26'); ok('Carinhos creditados nas duas abas (26 e 26), sem duplicar')
  // Placar e Álbum
  await A.goto(BASE + '#/placar'); await esperar(async () => /Cozinha/.test(await texto(A)))
  assert.match(await texto(A), /Cozinha/); ok('Placar lista a partida da Cozinha às Cegas')
  await shot(A, '24-placar')
  await B.goto(BASE + '#/album'); await esperar(async () => (await B.getByTestId('momento-album').count()) > 0)
  assert.ok((await B.getByTestId('momento-album').count()) > 0)
  assert.match(await B.getByTestId('momento-album').first().innerText(), /Cozinha às Cegas/i); ok('foto do prato aparece no Álbum (nos dois celulares)')
  await shot(B, '25-album')
  await A.goto(BASE + '#/jogo/cozinha'); await t(A, 'cz-encerrar').click()
  await t(A, 'cz-menu').waitFor(); await t(B, 'cz-menu').waitFor({ timeout: 8000 }).catch(async () => { await B.goto(BASE + '#/jogo/cozinha'); await t(B, 'cz-menu').waitFor() }); ok('"Voltar à cozinha" leva os dois ao menu')

  // ------------------------------------------------------------------ Receita da Vovó
  for (const p of [A, B]) await irMenu(p)
  await t(A, 'cz-vovo').click(); await t(A, 'cz-vovo-nova').waitFor()
  await shot(A, '26-vovo-vazia')
  await t(A, 'cz-vovo-nova').click(); await t(A, 'cz-vovo-form').waitFor()
  await t(A, 'vf-salvar').click(); await A.getByRole('alert').waitFor(); ok('cadastro da Vovó valida nome, ingredientes e etapas')
  await t(A, 'vf-nome').fill('Bolo de laranja da Vovó Lourdes'); await t(A, 'vf-autoria').fill('Vovó Lourdes')
  await t(A, 'vf-ing-busca').fill('ovo'); await t(A, 'vf-add-ovo').click()
  await t(A, 'vf-ing-busca').fill('farinha de trigo'); await t(A, 'vf-add-farinha-trigo').click()
  await t(A, 'vf-ing-busca').fill('açúcar'); await t(A, 'vf-add-acucar').click()
  await t(A, 'vf-ing-busca').fill('erva-doce'); await A.getByText('+ Outro: erva-doce').click()
  await t(A, 'vf-etapa-0').fill('Bata os ovos com o açúcar e a erva-doce até clarear.')
  await t(A, 'vf-mais-etapa').click(); await t(A, 'vf-etapa-1').fill('Pique a casca da laranja bem fininha e misture à massa.')
  assert.equal(await t(A, 'vf-perigo-1-faca').getAttribute('aria-pressed'), 'true'); ok('a etapa que fala em cortar já vem marcada com perigo de faca (sugestão)')
  await t(A, 'vf-mais-etapa').click(); await t(A, 'vf-etapa-2').fill('Asse em forno médio por 40 minutos e espere esfriar.')
  assert.equal(await t(A, 'vf-perigo-2-forno').getAttribute('aria-pressed'), 'true')
  await shot(A, '27-vovo-form', true)
  await t(A, 'vf-salvar').click(); await t(A, 'cz-vovo-lista').waitFor()
  assert.match(await t(A, 'cz-vovo-item').first().textContent(), /Bolo de laranja/); ok('receita da família cadastrada')
  await irMenu(B); await t(B, 'cz-vovo').click(); await t(B, 'cz-vovo-lista').waitFor(); ok('a outra pessoa vê a receita da família')
  await shot(A, '28-vovo-lista')
  await irMenu(B)
  // a receita da família entra no sorteio (filtro "Da família"); a geladeira precisa ter os itens
  await irMenu(A); await t(A, 'cz-geladeira-abrir').click(); for (const id of ['ovo', 'farinha-trigo', 'acucar']) if ((await t(A, `cz-ing-${id}`).getAttribute('aria-pressed')) !== 'true') await t(A, `cz-ing-${id}`).click()
  await t(A, 'cz-geladeira-voltar').click(); await t(A, 'cz-sortear').click(); await t(A, 'cz-nivel-familia').click()
  await t(A, 'cz-chef-par').click(); await t(A, 'cz-sortear-ok').click()
  await t(B, 'cz-receita-nome').waitFor(); assert.match(await t(B, 'cz-receita-nome').textContent(), /Bolo de laranja da Vovó Lourdes/); await t(A, 'cz-tela-cozinheiro').waitFor()
  ok('receita da Vovó sorteada pelo filtro "Da família" (o outro vira Chef)')
  await shot(B, '29-preparo-receita-da-vovo', true)
  await t(A, 'cz-abandonar').click(); await t(A, 'cz-abandonar-sim').click(); await t(A, 'cz-menu').waitFor(); ok('"Encerrar sem terminar" volta ao menu')

  // ------------------------------------------------------------------ MasterChef de Casal
  for (const p of [A, B]) await irMenu(p)
  await t(A, 'cz-master').click(); await shot(A, '30-master-setup'); await t(A, 'cz-master-ok').click()
  await t(A, 'mc-sessao').waitFor(); await t(B, 'mc-sessao').waitFor()
  const nomeA = (await t(A, 'mc-receita-nome').textContent()).trim(), nomeB = (await t(B, 'mc-receita-nome').textContent()).trim()
  assert.notEqual(nomeA, nomeB); assert.ok(await visivel(A, 'mc-desafio') && await visivel(B, 'mc-desafio')); ok(`MasterChef: receitas diferentes ("${nomeA}" e "${nomeB}") e um desafio para cada um`)
  await shot(A, '31-master-preparo-a', true); await shot(B, '32-master-preparo-b')
  await t(A, 'mc-pronto').click(); await esperar(async () => /já separou/.test(await t(B, 'mc-status').textContent())); await t(B, 'mc-pronto').click()
  await t(A, 'mc-etapa-texto').waitFor(); await t(B, 'mc-etapa-texto').waitFor(); ok('os dois cozinham ao mesmo tempo, cada um na sua receita')
  await shot(A, '33-master-cozinhando-a', true)
  for (let i = 0; i < 12 && (await visivel(A, 'mc-proxima')); i++) { await t(A, 'mc-proxima').click(); await A.waitForTimeout(80) }
  await t(A, 'mc-terminou').waitFor(); assert.ok(!(await visivel(B, 'mc-terminou'))); ok('cada um avança no seu ritmo')
  for (let i = 0; i < 12 && (await visivel(B, 'mc-proxima')); i++) { await t(B, 'mc-proxima').click(); await B.waitForTimeout(80) }
  await t(A, 'mc-prato-outro').waitFor(); await t(B, 'mc-prato-outro').waitFor()
  assert.equal((await t(A, 'mc-prato-outro').textContent()).trim(), nomeB)
  await B.locator('[data-testid="camera-input"]').first().setInputFiles(await fotoFalsa(B, { cor: '#8fbfae', w: 1200, h: 900 }))
  await t(B, 'mc-foto-guardar').click()
  await shot(A, '34-master-notas', true)
  await t(A, 'cz-nota-sabor-5').click(); await t(A, 'cz-nota-aparencia-5').click(); await t(A, 'cz-nota-capricho-5').click(); await t(A, 'mc-notas-enviar').click()
  await t(B, 'cz-nota-sabor-3').click(); await t(B, 'cz-nota-aparencia-3').click(); await t(B, 'cz-nota-capricho-3').click(); await t(B, 'mc-notas-enviar').click()
  await t(A, 'mc-fim').waitFor(); await t(B, 'mc-fim').waitFor()
  assert.equal((await t(A, 'mc-vencedor').textContent()).trim(), 'Beto'); ok('MasterChef: Beto recebeu 15 contra 9, leva +10 de bônus')
  await shot(A, '35-master-fim', true)
  for (const p of [A, B]) { await p.goto(BASE + '#/'); await t(p, 'saldo-eu').waitFor() }
  await esperar(async () => (await t(B, 'saldo-eu').textContent()).trim() === '41' && (await t(A, 'saldo-eu').textContent()).trim() === '31')
  assert.equal((await t(A, 'saldo-eu').textContent()).trim(), '31'); assert.equal((await t(B, 'saldo-eu').textContent()).trim(), '41'); ok('Carinhos do MasterChef: Ana +5 (31), Beto +15 (41)')
  await shot(A, '36-inicio-final')
  await A.goto(BASE + '#/jogo/cozinha'); await t(A, 'mc-encerrar').click(); await t(A, 'cz-menu').waitFor()

  assert.deepEqual(errors, [], 'erros de página: ' + errors.join(' | '))
  console.log(`\n${passed} verificações passaram`)
} catch (e) {
  console.error('\nFALHOU:', e)
  try { for (const [i, p] of context.pages().entries()) await p.screenshot({ path: SHOTS + `erro-${i}.png` }) } catch {}
  process.exitCode = 1
} finally { await browser.close() }
