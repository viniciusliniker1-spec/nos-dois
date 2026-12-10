# Nós Dois — Plano de execução (PWA)

Fonte: doc "Jogos de Casal — Dissecação" (https://claude.ai/artifact/S2GAhcLfonv67odUTTCP6L).
Escopo deste plano: **Fase 0 (plataforma comum) + Fase 1 (Dois Narradores)**. Os outros 5 jogos entram depois, um por vez, na ordem da tabela de priorização do doc.

## Decisões de arquitetura (já tomadas, não reabrir)

| Tema | Decisão | Motivo |
|---|---|---|
| Stack | Vite + React 18 + TypeScript + Tailwind CSS + `vite-plugin-pwa` | PWA instalável com pouco código |
| Rotas | `react-router-dom` (HashRouter, funciona em qualquer host estático) | |
| Estado/tempo real | Camada `src/sync/` com **interface única** e 2 implementações: `SupabaseAdapter` (produção: Postgres + Realtime) e `LocalAdapter` (demo: `localStorage` + `BroadcastChannel`, dois abas do mesmo navegador = dois celulares) | Dá para testar sem conta; troca por variável de ambiente |
| Escolha do adapter | Se `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` existirem → Supabase; senão → Local, com um selo discreto "modo demo" | |
| Identidade | Sem login. Cada aparelho gera um `deviceId` (UUID em localStorage) + apelido. Supabase: auth anônima (`signInAnonymously`) | Menor atrito |
| Voz | Web Speech API (`webkitSpeechRecognition`, `pt-BR`). Sem suporte → campo de texto para digitar a frase | iOS/Firefox têm suporte parcial |
| IA (conto ilustrado) | **Fora da Fase 1.** No fim, gera um "conto" em texto bonito (cartão com título, frases, autores) salvo no Álbum. Deixar `TODO(IA)` marcado | IA pesada fica para depois, como o doc pede |
| Idioma/tom | Tudo em PT-BR. Visual acolhedor, adulto, nada infantil | Requisito do doc |

## Modelo de dados (mesmo formato nos dois adapters)

```
couples      { id, code(6 chars, sem 0/O/1/I), created_at }
members      { id(deviceId), couple_id, nickname, color, joined_at }   // máx. 2 por casal
wallet_tx    { id, couple_id, member_id, amount(int), reason, game, created_at }  // saldo = soma
matches      { id, couple_id, game('narradores'), winner_member_id|null, data(jsonb), created_at }
album_items  { id, couple_id, kind('conto'|'foto'), title, payload(jsonb), created_at }
settings     { couple_id, notify_from('19:00'), notify_to('22:30') }
narr_sessions{ id, couple_id, state(jsonb), updated_at }   // estado ao vivo da partida
```
Supabase: criar `supabase/schema.sql` com essas tabelas, RLS por `couple_id` (membro só lê/escreve o próprio casal) e Realtime ligado em `narr_sessions`, `wallet_tx`, `members`.

## Interface do sync (`src/sync/types.ts`)

```ts
interface SyncAdapter {
  me(): Member | null
  createCouple(nickname): Promise<{couple, code}>
  joinCouple(code, nickname): Promise<Couple>        // erro se cheio/inexistente
  leaveCouple(): Promise<void>
  subscribeCouple(cb): Unsub                          // members + saldo
  addTx(tx): Promise<void>; balance(memberId): number
  saveMatch(m); listMatches(): Promise<Match[]>
  addAlbumItem(i); listAlbum()
  getSettings(); saveSettings(s)
  // estado ao vivo genérico, reaproveitável pelos próximos jogos:
  subscribeSession(game, cb): Unsub
  updateSession(game, patch | (prev)=>next): Promise<void>
}
```
Regra de concorrência no estado ao vivo: cada ação vira um evento com `seq`; só o membro "dono do turno" pode avançar o turno. Evitar duas escritas simultâneas no mesmo campo.

## Fase 0 — Plataforma comum

Telas:
1. **Boas-vindas** → apelido → "Criar casal" (mostra código grande + botão copiar/compartilhar via `navigator.share`) ou "Entrar com código".
2. **Sala de espera** até o 2º entrar (tempo real).
3. **Início**: os dois nomes, saldo de Carinhos de cada um, placar geral (vitórias por pessoa), grade dos 6 jogos — Dois Narradores ativo; os outros 5 como cartões "em breve" com 1 linha de descrição tirada do doc.
4. **Placar**: vitórias por jogo e geral, lista das últimas partidas.
5. **Álbum**: lista de contos (e fotos no futuro).
6. **Ajustes**: apelido, janela de notificação (from/to), sair do casal, modo demo/produção visível.

Notificações: só guardar a janela de horário e pedir permissão (`Notification.requestPermission`). Envio de push real fica para depois (`TODO(push)`); nesta fase, notificação local só quando o app está aberto e for a vez da pessoa, respeitando a janela.

PWA: `manifest` (nome "Nós Dois", `display: standalone`, `lang: pt-BR`, tema escuro quente), ícones 192/512 + maskable (gerar SVG simples → PNG com script), service worker com cache do shell (offline mostra o app; ações de rede exibem aviso).

## Fase 1 — Dois Narradores (regras do doc, implementar exatamente)

Fluxo:
1. **Preparação**: qualquer um toca "Nova história". O app sorteia 1 ponto de partida e 1 objetivo secreto para cada um (diferentes entre si). Cada celular mostra **só o próprio objetivo** (toque e segure para ver, para ninguém espiar). Botão "Pronto"; começa quando os dois tocarem.
2. **Turnos**: alternam frases, **20 s cada**, timer grande e visível nos dois aparelhos. Quem está na vez fala; o app transcreve (Speech API) e o falante pode corrigir o texto antes de "Passar a vez". Se o tempo acaba, a frase transcrita até ali é aceita automaticamente.
3. **Acusar**: botão sempre disponível para quem **não** está falando ou entre turnos. Abre lista de 4 objetivos (o real do outro + 3 iscas do mesmo banco) → escolhe 1. Acertou: ganha a rodada, fim. Errou: perde 1 frase (sua próxima vez é pulada). Máx. 1 acusação por pessoa a cada 4 frases.
4. **Fim**: em **16 frases**, ou quando alguém toca "Cumpri meu objetivo" — o outro confirma ("foi natural?" sim/não). Sim → quem cumpriu vence. Não → a história segue.
5. **Resultado**: revela os dois objetivos, mostra o conto completo, vencedor, Carinhos creditados, botão "Guardar no Álbum" (salva automaticamente também).

Carinhos (constantes em `src/games/narradores/config.ts`, fáceis de ajustar):
- participar até o fim: +5 cada
- vencer por acusação ou por objetivo cumprido: +10
- empate em 16 frases sem vencedor: +8 cada

Conteúdo (`src/games/narradores/content.ts`): **mínimo 40 pontos de partida e 60 objetivos** em PT-BR, divertidos, nada erótico, nada constrangedor. Incluir os exemplos do doc ("um padeiro acorda e o forno sumiu", "o padeiro tem que terminar em Paris", "alguém precisa adotar um bode"). Variação "objetivos com a vida do casal" e modo 4 pessoas: **não fazer agora**, deixar `TODO(variação)`.

Modo só voz: opção "Narração em voz alta" que usa `speechSynthesis` para anunciar "Vez de Ana — 20 segundos" e o fim do tempo, para jogar no carro sem olhar a tela.

## Estrutura de pastas

```
src/
  sync/ types.ts LocalAdapter.ts SupabaseAdapter.ts index.ts
  platform/ pages (Welcome, Lobby, Home, Score, Album, Settings), components
  games/narradores/ config.ts content.ts engine.ts (lógica pura) Narradores.tsx
  games/registry.ts   // os 6 jogos com status ativo/em breve
  lib/ speech.ts timer.ts notify.ts
supabase/schema.sql
README.md   // como rodar, modo demo, como ligar o Supabase, como publicar
```

`engine.ts` deve ser **lógica pura** (estado + ação → novo estado), sem React nem rede, para os próximos jogos seguirem o mesmo padrão.

## Visual

Tema escuro quente (fundo vinho/berinjela profundo, destaque âmbar/coral, texto creme), tipografia com serifa elegante nos títulos (ex.: "Fraunces") e sans legível no corpo (ex.: "Inter"), fontes auto-hospedadas via `@fontsource`. Cantos generosos, sombras suaves, alvos de toque ≥ 48 px, `safe-area-inset`. Evitar cara de "app gerado por IA": sem gradientes roxo-azul genéricos, sem emojis como ícone principal, sem cards todos iguais. Movimento sóbrio (transições de 150–250 ms; o timer pode pulsar nos últimos 5 s). Respeitar `prefers-reduced-motion`.

## Critérios de aceite (verificar antes de entregar)

1. `npm run build` passa sem erros de TypeScript; `npm run test` (Vitest) cobre `engine.ts`: alternância de turno, perda de frase após acusação errada, fim em 16, limite de acusação, cálculo de Carinhos.
2. Teste E2E com Playwright (Chromium já instalado; **não** rodar `playwright install`; usar `--trace off`): dois contextos de navegador no modo demo **não compartilham localStorage**, então para o E2E usar **duas abas do mesmo contexto** (BroadcastChannel funciona entre elas). Roteiro: A cria casal → B entra com o código → partida completa até o resultado → saldo atualizado nas duas abas → conto no Álbum.
3. Lighthouse/PWA: manifest válido, service worker registrado, instalável.
4. Screenshots mobile (viewport 390×844, deviceScaleFactor 2) de: Boas-vindas, Início, partida em andamento, Resultado → salvar em `screenshots/`.
5. README em PT-BR.

## Fora de escopo agora
Push real em segundo plano, conto ilustrado por IA, os outros 5 jogos, monetização/parcerias, login com e-mail.
