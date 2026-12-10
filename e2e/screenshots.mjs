// Gera screenshots 390x844 @2x em screenshots/ (modo demo, duas abas do mesmo contexto).
import { BASE, launch, t, entrarCasal, lerSegredo, falante, passar, ambosProntos, fotoFalsa } from './helpers.mjs'
import fs from 'node:fs'
const dir = new URL('../screenshots/', import.meta.url).pathname
fs.mkdirSync(dir, { recursive: true })
const { browser, context } = await launch()
const shot = async (p, name) => { await p.waitForTimeout(350); await p.screenshot({ path: dir + name + '.png' }); console.log('  ' + name) }

const A = await context.newPage(); await A.goto(BASE)
await shot(A, '01-boas-vindas')
await t(A, 'comecar').click(); await t(A, 'apelido').fill('Ana'); await shot(A, '02-apelido')
await t(A, 'apelido-ok').click(); await shot(A, '03-criar-ou-entrar')
await t(A, 'criar').click(); await t(A, 'codigo-casal').waitFor()
const code = (await t(A, 'codigo-casal').textContent()).trim()
await shot(A, '04-sala-de-espera')
const B = await entrarCasal(context, 'Bia', code)
await t(A, 'jogo-narradores').waitFor(); await t(B, 'jogo-narradores').waitFor()
await shot(A, '05-inicio')
await A.evaluate(() => window.scrollTo(0, 99999)); await shot(A, '05b-inicio-rolado'); await A.evaluate(() => window.scrollTo(0, 0))

await t(A, 'jogo-narradores').click(); await t(B, 'jogo-narradores').click()
await shot(A, '06-narradores-intro')
await t(A, 'nova-historia').click(); await t(A, 'premissa').waitFor(); await t(B, 'premissa').waitFor()
await shot(A, '07-preparacao')
await t(A, 'premissa').waitFor()
// segredo revelado (dedo pressionado)
const el = t(A, 'segredo').first(); const bx = await el.boundingBox()
await A.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await A.mouse.down(); await shot(A, '08-preparacao-segredo'); await A.mouse.up()
await ambosProntos([A, B])
const frases = ['Quando o padeiro acordou, o cheiro de pão ainda estava lá, mas o forno tinha virado fumaça.', 'Ele vestiu o casaco e foi bater na porta da vizinha, que sorria como quem sabe demais.', 'A vizinha entregou uma chave pequena e disse que o forno nunca foi dele.', 'Do outro lado da rua, um trem apitou sem estação nenhuma por perto.']
for (const f of frases) await passar([A, B], f)
const sp = await falante([A, B]); const ou = sp === A ? B : A
await t(sp, 'frase').fill('O padeiro hesitou, olhou o mapa e')
await shot(sp, '09-partida-minha-vez')
await shot(ou, '10-partida-vez-do-outro')
const goal = await lerSegredo(sp)
await t(ou, 'acusar').click(); await shot(ou, '11-acusacao')
await t(ou, 'opcao').filter({ hasText: goal }).click()
await t(A, 'resultado-titulo').waitFor(); await t(A, 'guardar').filter({ hasText: 'Guardado' }).waitFor({ timeout: 8000 })
await shot(A, '12-resultado')
await A.evaluate(() => window.scrollTo(0, 99999)); await shot(A, '12b-resultado-fim'); await A.evaluate(() => window.scrollTo(0, 0))
await A.goto(BASE + '#/'); await t(A, 'saldo-eu').waitFor(); await shot(A, '13-inicio-com-saldo')
await A.getByRole('link', { name: 'Placar' }).click(); await shot(A, '14-placar')
await A.getByRole('link', { name: 'Loja' }).click(); await t(A, 'loja-saldo').waitFor(); await shot(A, '18-loja')
// uma foto de exemplo no Álbum
await A.goto(BASE + '#/lab'); await t(A, 'camera-input').setInputFiles(await fotoFalsa(A, { cor: '#c2573a', w: 1200, h: 900 })); await t(A, 'camera-previa').waitFor()
await t(A, 'lab-foto-enviar').click(); await t(A, 'lab-fotos').locator('[data-testid=foto]').waitFor()
await A.evaluate(async () => { const ad = window.__nd.adapter, [ph] = await ad.listPhotos('detetive', 'lab'); await ad.addAlbumItem({ kind: 'foto', title: 'Um momento', payload: { game: 'detetive', caption: 'Primeira pista', photo_ids: [ph.id] } }) })
await A.goto(BASE + '#/'); await A.getByRole('link', { name: 'Álbum' }).click(); await A.evaluate(() => window.scrollTo(0, 0)); await shot(A, '15-album')
await A.locator('[data-testid=item-album]').first().click(); await shot(A, '16-album-conto')
await A.keyboard.press('Escape'); await A.goto(BASE + '#/ajustes'); await shot(A, '17-ajustes')
await browser.close()
