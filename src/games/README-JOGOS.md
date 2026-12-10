# Como fazer um jogo (Etapa B)

Cada jogo mora só em `src/games/<id>/`, com o E2E em `e2e/<id>.mjs` e as imagens em `screenshots/<id>/`. Não mexa em `src/sync/`, `src/lib/`, `src/platform/` nem no registro; se faltar algo na fundação, avise em vez de editar.

Ids: `narradores` (pronto), `detetive`, `leilao`, `bolao`, `cozinha`, `encontro`. Nome, frase de apresentação e cor de cada um estão em `src/games/meta.ts`.

## Onde a página mora

`src/games/<id>/index.tsx` já existe como página "em construção". Troque o conteúdo mantendo dois exports:

- `export default` a página (rota `/jogo/<id>`, registrada em `registry.tsx`; a barra de baixo some em `/jogo/*`, então use `TopBar` com `back={() => nav('/')}` de `platform/components/ui`).
- `export function useHomeStatus(): HomeStatus | null` com a linha de status do cartão no Início: `{ text: 'Beto escondeu algo. Ache até as 22h', action: true }`. `action: true` faz o cartão subir para "Esperando por você". Devolva `null` quando não há nada a dizer. É um hook: use `useApp()`, `useGameState`, `useClock`, etc. dentro dele.

## Estado, segredos, fotos (`src/lib/hooks.ts`)

```ts
const { state, update } = useGameState<MeuEstado>('leilao', '2026-W51') // tabela game_state; key sem '/'
update((prev) => ({ ...prev!, lances: [...] }))   // função pura, atômico (CAS); devolver prev não grava
update({ aberto: false })                          // ou patch raso

const s = useSecrets<{ palpite: number }>('bolao', key)   // s.sent, s.mine, s.revealed, s.all, s.put(payload, { revealAfter })
const fotos = usePhotos('detetive', key)                    // Photo[] | undefined
```

- Segredo de verdade: o outro NÃO consegue ler antes da revelação (RLS no Supabase; no demo só a UI esconde). Revela quando os dois enviaram ou quando passa `revealAfter`; o hook tenta revelar sozinho (ao abrir, a cada envio, a cada 20 s). Não guarde segredo em `game_state`.
- Mostre o estado dos segredos com `<SecretBadge sent={s.sent} revealed={s.revealed} verb={['enviou','enviaram']} />`.
- Foto: `<CameraButton onChange={setBlob} />` (câmera direto no celular, galeria opcional, já comprime para 1600 px / JPEG 0,8). Depois `adapter.uploadPhoto(game, key, blob, { secret: true })`; `secret` tranca para o outro até o segredo `game/key` ser revelado. Mostre com `<PhotoImg photo={p} />` (cadeado quando trancada) e `<Lightbox>`.
- `adapter` vem de `useApp()`. Outras chamadas úteis: `adapter.listStates(game, prefixo)` (histórico), `adapter.subscribeState`.

## Carinhos, placar e Álbum

Tudo idempotente: use ids determinísticos (`${game}:${key}:${memberId}`) para que dois aparelhos gravando a mesma coisa não duplicam.

- Carinhos: `adapter.addTx({ id, member_id, amount, reason, game })` (`amount` negativo gasta).
- Placar: `adapter.saveMatch({ id, game, winner_member_id /* null = empate */, data })`. O Placar agrupa por mês e por jogo sozinho.
- Álbum de fotos do jogo: `adapter.addAlbumItem({ id, kind: 'foto', title, payload: { game, caption, photo_ids: [..] } })`. Conto/texto: `kind: 'conto'` com `payload.game`.
- Tipos em `src/sync/types.ts`.

## Relógio

Nunca use `Date.now()` nem `new Date()` em regra de horário. Use `src/lib/clock.ts` (`now()`, `zoned`, `ymd`, `weekKey`, `atLocalTime`, `fmtRemaining`, ...) e o fuso `settings.timezone` (de `useApp().settings`). Na tela use `useClock()` (re-renderiza quando o relógio muda). Fechamentos (fim do dia, da semana, do mês) devem ser lazy e idempotentes: quem abrir primeiro fecha, com ids determinísticos.

## Narradores (modelo)

`src/games/narradores/` mostra a separação: `engine.ts` puro (estado + ação -> novo estado, com testes em `engine.test.ts`), UI em `Narradores.tsx`, constantes em `config.ts`. Prefira esse padrão para lógica com regras.

## Testes

- Lógica pura: Vitest, `src/games/<id>/*.test.ts` (`npm run test`; roda sempre em modo demo).
- E2E: `e2e/<id>.mjs` com Playwright usando `e2e/helpers.mjs` (`launch`, `criarCasal`, `entrarCasal`, `t(page, testid)`, `fotoFalsa`, `setClock`, `advanceClock`, `resetClock`). Duas abas do mesmo contexto = dois celulares. Não rode `playwright install`; use `--trace off`.
- Simular o tempo: `await setClock(context, '2026-12-14T23:30:00-03:00')` ou `await advanceClock(context, 3600_000)` muda o relógio do app nas duas abas (grava `localStorage.__clock_offset_ms` e dispara `nd:clock`). Só funciona no demo. `resetClock(context)` volta ao real.
- No demo o adapter está em `window.__nd.adapter` para montar situações no teste (por exemplo gravar uma partida em outro mês).
- Rota `#/lab` (só demo) tem exemplo vivo de câmera, segredo e foto.

## Portas

- `npm run preview` serve o build em `http://localhost:4173/` (padrão do E2E).
- 4174 é do app ao vivo (`e2e/supabase-live.mjs`, precisa das chaves reais).
- Se vários agentes rodam ao mesmo tempo, cada um sobe o seu `npx vite preview --port <outra>` (de preferência com o `dist/` construído por si mesmo) e chama o E2E com `BASE_URL=http://localhost:<outra>/`. Build em demo: `VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run build`.

## Estilo

Português do Brasil, tom caloroso e adulto, sem emojis. Paleta e classes em `tailwind.config` e `index.css` (`.panel`, `.btn`, `.eyebrow`, `.h-serif`, `.page`). Alvos de toque de pelo menos 44 px; teste em 390x844.
