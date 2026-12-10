# Nós Dois

PWA de jogos para casal (ou qualquer dupla), cada pessoa no seu celular. Esta entrega traz a **plataforma comum (Fase 0)**, o jogo **Dois Narradores** (agora com gerador infinito de pontos de partida e objetivos) e a **fundação da Etapa A** (relógio, fotos, segredos, estado compartilhado, Loja de vales, Álbum e Placar por mês). Planos em [`PLANO.md`](PLANO.md) e [`PLANO-2.md`](PLANO-2.md); guia para criar jogos em [`src/games/README-JOGOS.md`](src/games/README-JOGOS.md).

Stack: Vite + React 18 + TypeScript + Tailwind + `vite-plugin-pwa`, rotas com `HashRouter` (funciona em qualquer host estático).

## Rodar (modo demo, sem conta nenhuma)

```bash
npm install
npm run dev          # http://localhost:5173
```

No **modo demo** os dados ficam em `localStorage` e a comunicação entre aparelhos usa `BroadcastChannel`. Para simular dois celulares, abra **duas abas do mesmo navegador** no mesmo endereço: numa crie o casal, na outra entre com o código. Um selo "modo demo" aparece no app.

Limitações do demo: a identidade de cada "celular" fica em `sessionStorage` (por aba), então fechar a aba e abrir outra cria uma pessoa nova. Duas janelas anônimas separadas não compartilham dados.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | checa tipos (`tsc`) e gera `dist/` com o service worker |
| `npm run preview` | serve `dist/` em `http://localhost:4173` |
| `npm run test` | testes Vitest (motor, gerador, relógio, imagem, LocalAdapter) |
| `npm run amostra -- 150 1` | imprime N pontos de partida e N objetivos do gerador (semente 1) para revisão |
| `npm run icons` | regenera os ícones PNG a partir de `public/icon.svg` |
| `npm run e2e` | E2E com Playwright (precisa do `preview` rodando) |
| `npm run shots` | gera screenshots 390x844 @2x em `screenshots/` (precisa do `preview`) |

E2E completo:

```bash
npm run build && (npm run preview &) && npm run e2e && npm run shots
node e2e/pwa.mjs     # instalabilidade do PWA via CDP
```

O E2E usa Chromium já instalado (não roda `playwright install`).

## Ligar o Supabase (produção)

1. Crie um projeto em supabase.com.
2. **Authentication > Providers**: habilite **Anonymous Sign-Ins**.
3. **SQL Editor**: cole e rode `supabase/schema.sql` (tabelas, funções `create_couple`/`join_couple`/`leave_couple`, RLS por casal e Realtime em `members`, `wallet_tx`, `narr_sessions`) e, DEPOIS, `supabase/migrations/002_jogos.sql` (estado dos jogos, segredos, fotos + bucket `fotos`, prompts usados, loja de vales). A 002 é idempotente: pode rodar de novo.
4. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Project Settings > API).
5. `npm run build`. Com as duas variáveis presentes o app usa o `SupabaseAdapter` e o selo de demo some.

> O `SupabaseAdapter` e o `schema.sql` estão completos mas **ainda não foram testados contra um projeto real**. Rode o roteiro do E2E manualmente em dois celulares antes de confiar.

Concorrência no estado ao vivo: `updateSession` faz compare-and-swap pela coluna `rev` de `narr_sessions` (com repetição). Só o dono do turno avança o turno, o resto são ações validadas pelo motor puro.

## Publicar

`npm run build` gera uma pasta estática `dist/` (`base: './'`, rotas por hash). Suba em Netlify, Vercel, Cloudflare Pages, GitHub Pages ou qualquer servidor estático com HTTPS (necessário para PWA, microfone e notificações). As variáveis `VITE_*` são embutidas no build.

## Estrutura

```
src/sync/            types.ts (interface SyncAdapter), LocalAdapter, SupabaseAdapter, index (escolha automática)
src/platform/        store, pages (Welcome, Lobby, Home, Loja, Score, Album, Settings, Lab), components (CameraButton, SecretBadge, PhotoImg...)
src/games/narradores config.ts, content.ts (textos escritos à mão), bancos-*.ts + generator.ts (gerador), engine.ts (lógica pura), Narradores.tsx (UI)
src/games/registry.tsx os 6 jogos (rota /jogo/<id>, useHomeStatus de cada um); meta.ts, icons.tsx
src/games/<id>/      detetive, leilao, bolao, cozinha, encontro: páginas "em construção" até a Etapa B
src/lib/             clock.ts (relógio e fuso), image.ts, hooks.ts, speech.ts, timer.ts, notify.ts
supabase/schema.sql e supabase/migrations/002_jogos.sql
e2e/                 run.mjs (E2E), screenshots.mjs, pwa.mjs, helpers.mjs
```

Novos jogos seguem o padrão do Dois Narradores: `engine.ts` puro (estado + ação -> novo estado), UI separada, estado ao vivo via `subscribeSession` / `updateSession` (acrescente o jogo em `SESSION_TABLE` e uma tabela no schema).

## Regras do Dois Narradores (como implementadas)

- Cada um recebe um objetivo secreto (diferentes) e veem o mesmo ponto de partida. O objetivo só aparece enquanto o dedo está pressionado.
- Turnos alternados de 40 s; fala (Web Speech `pt-BR`) ou digitação; pode corrigir antes de "Passar a vez". Ao zerar, o que foi transcrito é aceito (frase vazia vira "…").
- **Acusar**: quem não está falando. O tempo fica parado enquanto a lista está aberta. 4 opções (o objetivo real do outro + 3 iscas). Acerto vence; erro perde a próxima vez (o turno pulado conta como frase). Máx. 1 acusação por pessoa a cada 4 frases.
- **Fim** em 16 frases (empate) ou "Cumpri meu objetivo" + confirmação do outro ("foi natural?"). Sim: vence. Não: a história segue.
- Carinhos (`config.ts`): participar +5 cada; vencer +10 (somado ao +5); empate +8 cada.
- **Gerador**: pontos de partida e objetivos são montados por moldes + bancos de palavras (`generator.ts`, `bancos-*.ts`), com concordância de gênero; cerca de 25% das vezes entra um texto escrito à mão (`content.ts`). Cada id sorteado é gravado em `used_prompts` e nunca volta para o mesmo casal. Os dois objetivos são de famílias diferentes e as iscas da acusação são da mesma família e do mesmo estilo do objetivo real. Espaço: ~2 bilhões de pontos de partida e ~22 milhões de objetivos (`npm run amostra`).
- Antes de os dois tocarem Pronto, "Sortear outro ponto de partida" troca só o ponto de partida (máx. 2 vezes por história) e zera os "Pronto".
- Resultado salvo uma única vez (partida, conto no Álbum, Carinhos) com ids idempotentes.
- Opção "Narração" usa `speechSynthesis` ("Vez de Ana. 40 segundos.", "Tempo!").

Decisões onde o plano era omisso (ajuste em `config.ts`/`engine.ts` se quiser outro comportamento):
- Etapa A: Loja de vales virou aba da barra de baixo (5 itens); o catálogo é do casal (qualquer um compra, o saldo debitado é o de quem compra); os 6 vales padrão são semeados por casal (`seed_vouchers`).
- Chaves de estado/segredo/foto não podem conter `/` (viram caminho no Storage).
- Foto no Álbum: item `kind: 'foto'` com `payload { game, caption, photo_ids }`.
- Registro dos jogos é `registry.tsx`; rota `#/lab` (só demo) exercita câmera, segredos e fotos.
- Placar e Álbum agora atualizam no outro aparelho mesmo sem Carinhos (LocalAdapter e Realtime em `matches`/`album_items`).
- Quem diz "Cumpri" e é negado só pode tentar de novo após 4 frases (`CLAIM_EVERY`).
- Para o outro decidir "foi natural?", o app mostra a ele o objetivo declarado.
- Turnos pulados por acusação errada contam para as 16 frases.
- O objetivo do outro está no estado compartilhado (jogo de confiança entre dois; quem abrir o DevTools consegue ver).

## Limitações conhecidas e TODOs

- **Etapa B pendente**: os 5 jogos novos só têm a página "em construção"; cada um será feito em `src/games/<id>/` (veja `src/games/README-JOGOS.md`).
- `002_jogos.sql` e a parte nova do `SupabaseAdapter` (estado, segredos, fotos/Storage, vales) **não foram executados contra um projeto real**; os testes são no modo demo.

- `TODO(IA)`: conto ilustrado por IA (hoje é um cartão de texto no Álbum).
- `TODO(push)`: notificação real em segundo plano. Hoje só notificação local com o app aberto em segundo plano e dentro da janela de horário.
- `TODO(variação)`: objetivos com a vida do casal e modo para 4 pessoas.
- Reconhecimento de voz depende do navegador (Chrome/Edge/Safari parcial; Firefox sem). Sem suporte, só digitação.
- Timer é contado localmente em cada aparelho (sem depender de relógios sincronizados); se o falante sumir, o outro aparelho encerra o turno após 6 s de folga.
- As descrições dos 5 jogos "em breve" foram escritas a partir do plano (o doc de origem não estava acessível); revise o texto.
- Supabase não testado contra projeto real. Lighthouse não foi rodado; a instalabilidade foi checada via CDP (`node e2e/pwa.mjs`).

## Supabase (produção)

1. Rode `supabase/schema.sql` no SQL Editor do projeto e ligue *Allow anonymous sign-ins* em Authentication → Sign In / Providers.
2. Crie `.env.local` com `VITE_SUPABASE_URL` (sem `/rest/v1/`) e `VITE_SUPABASE_ANON_KEY` (a chave **publishable**, nunca a secret).
3. `npm run build && npx vite preview --port 4174`, depois `BASE_URL=http://localhost:4174/ npm run e2e:live`: dois navegadores separados jogam uma partida inteira contra o banco real.

## Cozinha às Cegas

Um é o **Chef** e vê a receita; o outro é o **Cozinheiro** e cozinha sem ver. Só se comunicam pela regra sorteada a cada etapa. Ao fim, foto do prato e notas.

- **Conteúdo**: 100 ingredientes em 9 categorias, 50 receitas reais (18 fáceis, 17 médias, 15 ousadas, 5 a 10 etapas cada), 36 regras de comunicação (17 leves), 23 cartas de evento (incluindo "Troquem de papel", que troca as telas) e 12 desafios do MasterChef.
- **Geladeira**: usa `settings.fridge` (compartilhada pelo casal). O sorteio só considera receitas com no máximo 2 ingredientes faltando e mostra a lista de compras. Exige ao menos 5 itens marcados.
- **Segurança**: toda etapa com faca, fogo, óleo quente, forno ou vapor tem `perigo`. Nelas só saem regras e cartas leves, aparece um aviso, e "Parar a regra" fica à mão de qualquer um. Ninguém usa venda nos olhos.
- **Teclado de emojis**: o Chef monta a mensagem e ela aparece no celular do Cozinheiro.
- **Variações**: *Receita da Vovó* (o casal cadastra receitas da família, 3 a 12 etapas, e sorteia em "Da família") e *MasterChef de Casal* (cada um faz um prato fácil diferente e um desafio, cada um no seu ritmo, e dá 3 notas ao prato do outro).
- **Pontos**: Carinhos = soma das 6 notas (3 de cada um, de 1 a 5), iguais para os dois. No MasterChef, maior total ganha +10, ambos +5; empate sem vencedor.
- **Estado**: `game_state` do jogo `cozinha`, chaves `ativa` (sessão Chef/Cozinheiro), `master` e `vovo`. A lógica é pura em `engine.ts`, `master.ts` e `vovo.ts` (recebem `now` e `rng`).
- **Limitação (modelo de confiança do demo)**: a receita fica no estado compartilhado e a tela do Cozinheiro só a esconde; quem abrir o DevTools consegue ler. Mesmo modelo dos Narradores.
- **Testes**: `VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run test`. E2E: `npx vite --port 5204 --strictPort` e `BASE_URL=http://localhost:5204/ node e2e/cozinha.mjs --trace off` (screenshots em `screenshots/cozinha/`).
- **Decisões**: o Chef pode ser sorteado, escolhido ou combinado; o MasterChef usa desafios próprios e seguros em vez das regras de comunicação; foto é opcional; tipo extra de perigo `vapor`.
- Supabase não foi testado contra projeto real.
