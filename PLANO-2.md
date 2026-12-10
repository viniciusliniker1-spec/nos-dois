# Nós Dois — Plano 2: todos os jogos

Fonte das regras: doc "Jogos de Casal — Dissecação" (resumo de cada jogo abaixo, já com as lacunas decididas).
Estado atual: plataforma + Dois Narradores funcionando em produção (Vercel + Supabase). Ler `PLANO.md` e o código existente antes de começar.

Pedido do usuário: "lançar todos os outros jogos, caprichar em todos; no Dois Narradores, aumentar o tempo para 40 s, e as narrações malucas não podem ter fim e nunca podem se repetir".

## Regras gerais (valem para todas as etapas)

- **PT-BR**, tom acolhedor e adulto, nada infantil, nada erótico, nada que exponha um dos dois. Quem perde nunca "paga" nada constrangedor.
- Visual e componentes: os mesmos de hoje (`src/index.css`, `src/platform/components/ui.tsx`). Nada de um jogo parecer outro app. Cada jogo tem um "acento" próprio (cor de detalhe e um ícone SVG desenhado à mão, simples), mantendo a base vinho/âmbar/creme.
- **Lógica pura separada da UI**: cada jogo tem `engine.ts` (estado + ação → novo estado, sem React, sem rede, sem `Date.now()` direto: recebe `now` por parâmetro) com testes Vitest.
- **Relógio único**: `src/lib/clock.ts` com `now()`; em modo demo aceita um deslocamento para testes (`localStorage.__clock_offset_ms`). Fuso: `America/Sao_Paulo` por padrão, guardado nos ajustes do casal. Toda regra de "até as 22h", "domingo à noite", "segunda-feira" usa esse relógio e esse fuso.
- **Sem servidor rodando em segundo plano**: tudo que depende de horário é resolvido "de forma preguiçosa" quando qualquer um dos dois abre o app (liquidar leilão vencido, revelar às 22h, fechar semana do bolão). Toda liquidação é **idempotente** (ids determinísticos de transação, ex.: `leilao:2026-W51:louca:pagamento`), então rodar duas vezes nos dois celulares não duplica nada.
- **Segredos de verdade** (lance, voto, carta escolhida, foto trancada): no Supabase, o parceiro **não consegue ler** antes da hora (RLS), nem pelo DevTools. No modo demo vale só esconder na UI.
- **Fotos**: `<input type="file" accept="image/*" capture="environment">`, comprimidas no aparelho para no máx. 1600 px, JPEG ~0,8 (`src/lib/image.ts`). Supabase Storage em produção, IndexedDB no modo demo.
- Carinhos nunca ficam negativos por causa de jogo, **exceto** no Leilão (ver regra lá), e o saldo negativo aparece com cuidado ("no vermelho"), sem drama.
- Acessibilidade: alvos ≥ 48 px, contraste AA, `prefers-reduced-motion`, nada depende só de cor.
- Não usar IA externa nem APIs pagas. Onde o doc fala em IA ou busca de lugares, usar geradores combinatórios com bancos grandes de conteúdo, mais links de busca do Google Maps (`https://www.google.com/maps/search/?api=1&query=...`). Deixar `TODO(IA)` onde a IA melhoraria.

## Mudanças no banco (uma migração só: `supabase/migrations/002_jogos.sql`)

Idempotente (pode rodar duas vezes). O usuário roda no SQL Editor. Incluir no topo um comentário com o passo a passo, incluindo o Storage.

1. `matches.game`: trocar o `check` para aceitar `narradores, detetive, leilao, bolao, cozinha, encontro`.
2. `settings`: colunas `timezone text default 'America/Sao_Paulo'`, `rooms jsonb` (cômodos do Detetive), `fridge jsonb` (geladeira da Cozinha), `city text` (Encontro).
3. `game_state (couple_id, game, key, state jsonb, rev int, updated_at)` PK `(couple_id, game, key)`. Estado compartilhado genérico (os dois leem/escrevem). Realtime ligado. Mesmo esquema de compare-and-swap por `rev` do `narr_sessions`.
4. `secrets (couple_id, game, key, member_id, payload jsonb, reveal_after timestamptz null, revealed bool default false, created_at)` PK `(couple_id, game, key, member_id)`.
   - RLS select: `member_id = auth.uid() OR (revealed AND couple_id = my_couple_id())`.
   - insert/update: só a própria linha, e só enquanto `revealed = false`.
   - RPC `reveal_secrets(p_game, p_key)` (security definer): marca `revealed = true` em todas as linhas daquela chave do casal **se** os 2 membros já têm linha **ou** `now() >= reveal_after` de alguma linha. Retorna se revelou.
   - RPC `secret_status(p_game, p_key)`: retorna quais `member_id` já enviaram (sem payload), para a UI mostrar "Beto já votou".
   Realtime ligado (o evento chega só para quem pode ler a linha).
5. `photos (id, couple_id, game, key, owner_id, path, secret bool, created_at)`. Bucket de Storage privado `fotos`, caminho `{couple_id}/{game}/{key}/{id}.jpg`.
   - Storage policies (em `storage.objects`): insert só dentro de `{my_couple_id()}/`; select se existir linha em `photos` com aquele `path` do meu casal **e** (`owner_id = auth.uid()` **ou** `not secret` **ou** existe linha em `secrets` revelada com o mesmo `game/key`).
   - A UI usa URL assinada (`createSignedUrl`, 1 h).
6. `used_prompts (couple_id, kind, prompt_id, used_at)` PK `(couple_id, kind, prompt_id)`, para nunca repetir enunciado no Dois Narradores.
7. `vouchers (id, couple_id, title, price int, emoji_free_icon text, created_by, custom bool)` catálogo; `voucher_items (id, couple_id, voucher_id, owner_id, bought_at, redeemed_at, confirmed_at)`.

Manter `schema.sql` como está (ele cria a base) e documentar no README: novo projeto = `schema.sql` + `002_jogos.sql`.

## SyncAdapter: o que acrescentar (as duas implementações)

```ts
// estado compartilhado genérico
subscribeState<T>(game, key, cb): Unsub
updateState<T>(game, key, patch | (prev)=>next): Promise<T|null>
listStates<T>(game, keyPrefix): Promise<{key, state}[]>
// segredos
putSecret(game, key, payload, opts?: { revealAfter?: Date }): Promise<void>
getMySecret<T>(game, key): Promise<T|null>
secretStatus(game, key): Promise<string[]>          // member_ids que já enviaram
revealSecrets(game, key): Promise<boolean>
getRevealed<T>(game, key): Promise<Record<memberId, T>>   // vazio se ainda não revelado
subscribeSecrets(game, key, cb): Unsub
// fotos
uploadPhoto(game, key, blob, { secret }): Promise<Photo>
listPhotos(game, key?): Promise<Photo[]>
photoUrl(photo): Promise<string|null>              // null se ainda trancada
// prompts usados (Narradores)
markPromptsUsed(kind, ids[]): Promise<void>
listUsedPrompts(kind): Promise<Set<string>>
// vales
listVouchers(); createVoucher(); buyVoucher(id); redeemVoucher(itemId); confirmVoucher(itemId); listVoucherItems()
```
`narr_sessions` continua existindo (não migrar o Narradores para `game_state`).

## Etapa A — Fundação + Dois Narradores 2.0 (um agente, antes dos jogos)

### A1. Fundação
- Tudo da seção "Mudanças no banco" + SyncAdapter (Local e Supabase) + `clock.ts` + `image.ts`.
- `src/games/registry.ts`: os 6 jogos **ativos**, cada um com `id, name, tagline, accent, icon, path`, e um hook opcional `useHomeStatus()` que devolve uma linha de status para o cartão do Início (ex.: "Hoje você é o Culpado", "Leilão aberto até domingo 23h", "Bolão: falta você responder"). Na Etapa A cada jogo novo tem uma página "em construção" em `src/games/<id>/index.tsx` e status `null`.
- Rotas `/jogo/<id>` para os 6.
- **Início**: cartões dos 6 jogos com a linha de status; os que pedem ação do usuário sobem para o topo com um destaque discreto.
- **Loja de vales** (nova aba ou dentro de Carinhos): catálogo inicial (Escolho o filme 15, Café na cama 25, Massagem de 15 min 30, Folga total do sábado 80, Eu lavo a louça hoje 20, Escolho o restaurante 35) + criar vale próprio. Comprar → debita → vai para "Meus vales" → "Usar" → o outro confirma "cumprido".
- **Álbum**: mostra contos e fotos (grade, abrir em tela cheia), filtro por jogo.
- **Placar**: por jogo, geral e por mês (temporada).
- **Ajustes**: cômodos da casa (Detetive), fuso, cidade (Encontro).
- Utilitário `<CameraButton>` (tira/escolhe foto, comprime, mostra prévia).
- Utilitário `<SecretBadge>` ("Beto já enviou", "esperando você").

### A2. Dois Narradores 2.0
- `TURN_SECONDS = 40` (atualizar textos, testes e E2E que falam em 20 s).
- **Enunciados infinitos e nunca repetidos**:
  - `src/games/narradores/generator.ts`: gramática combinatória para **pontos de partida**, **objetivos** e **iscas** da acusação.
    - Pontos de partida: ≥ 20 moldes de frase × bancos de personagens (≥ 150, com artigo e gênero), situações absurdas (≥ 150), lugares (≥ 100), complicações (≥ 100). Ex.: "{Uma astronauta aposentada} descobre que {o elevador do prédio só desce para o passado}, bem no meio de {um casamento na roça}."
    - Objetivos: ≥ 15 moldes × verbos/objetos/destinos/modos (≥ 100 cada). Ex.: "Alguém precisa {devolver} {um guarda-chuva amarelo} {para uma pessoa que nunca existiu}." / "A história tem que terminar {numa feira de Caruaru}."
    - **Concordância de gênero** feita direito: cada entrada tem gênero; moldes usam marcadores `{o|a}`, `{-o|-a}`; nada de "um astronauta aposentada".
    - Cada enunciado tem id determinístico (molde + índices). Gerar **contando**: o teste prova ≥ 1 milhão de pontos de partida distintos e ≥ 1 milhão de objetivos distintos.
    - Os 44 + 64 escritos à mão continuam como banco "curado" e entram misturados (≈ 25% das vezes, enquanto houver curados não usados).
  - **Nunca repetir**: ao começar uma história, o app sorteia evitando ids em `used_prompts` do casal e grava os ids usados (ponto de partida + 2 objetivos). Também evita repetir o mesmo personagem/lugar em histórias seguidas (memória das últimas 20 no estado).
  - Os 2 objetivos da partida são de famílias diferentes (ex.: um "terminar em", um "alguém precisa"), e as 3 iscas da acusação são do mesmo estilo do objetivo real, para não ficar óbvio.
  - Botão "Sortear outro ponto de partida" (só antes de os dois tocarem "Pronto", máx. 2 vezes), e o descartado também conta como usado.
  - Revisar a qualidade: gerar 300 exemplos em `scripts/amostra-narradores.mjs`, **ler** e corrigir moldes que produzem frases estranhas, sem graça ou agramaticais. "Malucas" sim, sem sentido não.
- Testes: unicidade em 5.000 sorteios seguidos sem repetição, concordância de gênero em 2.000 amostras (regex de casos proibidos), contagem combinatória, 40 s no engine.

Critério da Etapa A: `npm run build`, `npm run test` e `npm run e2e` (atualizado) passam; screenshots novas do Início, Loja e Álbum; nenhuma tela quebrada.

## Etapa B — os 5 jogos (5 agentes em paralelo, cada um só na sua pasta `src/games/<id>/`)

Cada jogo entrega: `engine.ts` + testes, UI, conteúdo, `useHomeStatus`, E2E próprio em `e2e/<id>.mjs` (modo demo, duas abas, usando o deslocamento de relógio para simular horários e dias), screenshots em `screenshots/<id>/`, e uma seção no README.

### B1. Detetive da Casa (`detetive`)
Jogo dos 7 erros na vida real, assíncrono, diário.
- **Culpado do dia** alterna todo dia automaticamente (dia par/ímpar desde a criação do casal). O Início mostra de manhã "Hoje você é o Culpado" ou "Hoje você é o Detetive".
- **Culpado** (até 20h): tira foto ANTES e DEPOIS (fotos **secretas**), escolhe o cômodo (lista dos ajustes) e registra em segredo: descrição da mudança, altura (chão / meio / alto) e cor principal. A tela mostra as regras de sutileza: proibido mexer em trabalho, remédio ou chave; tem que ser visível sem abrir gavetas. Sugestões de mudanças sutis (≥ 40 ideias) para quem estiver sem criatividade.
- **Detetive** (até 22h): quando o mistério está armado, recebe "Tem algo diferente na casa". Pode pedir pistas na ordem cômodo → altura → cor (cada uma revela mais um campo do segredo; guardar como segredo separado por pista com revelação pelo RPC, ou como estado compartilhado que o Culpado publica quando a pista é pedida). Envia **um** palpite: cômodo + texto.
- **Revelação**: quando o Detetive envia o palpite **ou** às 22h (o que vier primeiro). As fotos antes/depois aparecem lado a lado, com um controle deslizante de comparação. O **Culpado** julga "Acertou?" (sim/não); o Detetive pode tocar "Discordo" e aí os dois conversam e o Culpado decide de novo (só uma vez).
- **Pontos**: acertou sem pista 3, com 1 pista 2, com 2 ou 3 pistas 1; errou ou não palpitou: Culpado leva 2. Culpado não armou até 20h: ninguém pontua ("dia de folga do mistério"). Pontos viram Carinhos 1:1 e contam na **temporada mensal**.
- **Temporada**: placar do mês; no último dia, banner "Quem perder o mês planeja o próximo encontro", com link para o Encontro às Cegas Cruzado.
- Histórico: cada dia revelado vira um item do Álbum (as duas fotos + a descrição).

### B2. Leilão de Tarefas (`leilao`)
As tarefas da casa viram leilão semanal em Carinhos.
- **Cadastro** de tarefas: nome, frequência (diária, N vezes por semana, semanal, quinzenal), esforço (leve / médio / pesado). Sugestões prontas (≥ 25 tarefas comuns de casa) para cadastrar em 1 toque.
- **Leilão da semana** (semana = segunda a domingo): abre domingo 18h para a semana seguinte; fecha quando os dois deram lance em tudo ou na segunda 10h. Na primeira vez, botão "Abrir o primeiro leilão agora".
- **Lances secretos** (segredos reais): para cada tarefa, quanto quer **receber** para fazê-la naquela semana (0 a 60 Carinhos). Menor lance ganha a tarefa e recebe o valor do lance do **outro** (o outro paga). Empate: quem fez menos carga na semana anterior ganha; empate de novo, sorteio. Lance 0 = "faço de graça".
- **Pagamento em garantia**: no fechamento, o valor sai do saldo de quem perdeu e fica reservado. Tarefa feita (foto de prova, botão "Feita") → o vencedor recebe. Não feita até o prazo (cada ocorrência tem prazo: diária = fim do dia; semanal = domingo 23h59) → o valor volta **em dobro** para o outro (a reserva + o mesmo valor tirado do vencedor). Saldo pode ficar negativo **só aqui**, mostrado como "no vermelho".
- **Termômetro de carga** semanal (por esforço ponderado, não por número de tarefas): barra dos dois e alerta gentil quando alguém passa de 65%: "Está pesado para a Ana esta semana. Que tal um vale de presente?"
- **Por que funciona**: tela "O que a casa descobriu" com as tarefas que cada um mais odeia (média dos lances) depois de 3 semanas.
- Os Carinhos daqui alimentam a Loja de vales (já feita na Etapa A).

### B3. Bolão da Vida (`bolao`)
Previsões semanais com grau de certeza; o app descobre quem é o melhor profeta.
- **Semana** segunda a domingo. Segunda a quarta: cada um propõe **3 previsões** verificáveis até domingo (texto + ajuda: ≥ 60 sugestões de previsões engraçadas do cotidiano de casal para inspirar, nunca preenchidas automaticamente).
- Quando as 6 existem: os dois respondem **todas as 6** (inclusive as próprias) com sim/não + certeza de 50% a 99% (controle deslizante com marcas 50/60/70/80/90/99). Respostas **secretas** até os dois terminarem (prazo: quarta 23h59).
- **Sábado 18h a domingo 23h59**: marcar cada previsão como aconteceu / não aconteceu. Precisa da confirmação dos dois; se discordarem, a previsão é anulada (e vira piada interna marcada "polêmica").
- **Pontuação de calibração** (Brier escalado): para cada resposta, `q` = probabilidade dada ao que aconteceu (`certeza` se acertou, `1 - certeza` se errou); pontos = `round(10 * (1 - 4 * (1 - q)^2), 1)`. Assim 50% vale 0, acertar com 60% vale 3,6, acertar com 99% vale ~10, errar com 99% custa ~-29. Quem soma mais na semana leva +10 Carinhos; os dois ganham +3 por participar. Carinhos nunca ficam negativos aqui (os pontos podem).
- **Profeta do Mês** + **gráfico de calibração** dos dois (faixas 50–59, 60–69, 70–79, 80–89, 90–99 × % de acerto, com a diagonal ideal). Usar a skill `dataviz` ao fazer o gráfico.
- **Diário do casal**: lista de todas as previsões passadas com o resultado, filtrável, ótimo de rolar.

### B4. Cozinha às Cegas (`cozinha`)
Jogo cooperativo: um tem a receita, o outro tem as mãos, e a comunicação é limitada por regras sorteadas.
- **Geladeira**: checklist de ≥ 90 ingredientes comuns no Brasil (por categoria), salvo nos ajustes. O sorteio só escolhe receitas a que faltem no máximo 2 ingredientes, e mostra a lista do que comprar.
- **Receitas**: ≥ 45 receitas reais e testáveis em 3 níveis (fácil, médio, ousado), com ingredientes (ids canônicos), rendimento, tempo e 5–10 etapas. Cada etapa marca `perigo` (faca, fogo alto, óleo quente, forno). Conteúdo correto e seguro (ponto de carne, frango bem cozido).
- **Papéis**: Chef (vê a receita, não toca em nada) e Cozinheiro (executa, não vê a receita). Cada um no próprio celular: o do Chef mostra a etapa; o do Cozinheiro mostra só a regra atual, o timer e as cartas.
- **Regra de comunicação por etapa** (≥ 35 regras): só perguntas de sim ou não; só emojis (o celular do Chef tem um teclado de emojis de cozinha que aparece no celular do Cozinheiro); proibido dizer o nome dos ingredientes; só mímica por 60 s; falar rimando; só sussurrando; uma palavra por vez; com sotaque sorteado; etc. **Segurança**: em etapa com `perigo`, só sai regra leve (nenhuma regra que tire a atenção das mãos ou dos olhos), e aparece um lembrete de segurança.
- **Cartas de evento** (≥ 20), com chance entre etapas: "troquem de papel" (os celulares trocam de tela), "o Chef pode dar uma dica livre", "30 segundos de silêncio total", "o Cozinheiro escolhe a próxima regra", etc.
- **Timer por etapa** (tempo da etapa + folga), o Chef avança.
- **Final**: foto do prato (vai para o Álbum) e notas dos dois: sabor, aparência e quanto riram (1–5 cada). Carinhos = soma das 6 notas, para os dois.
- **Variações** (no menu do jogo):
  - **Receita da Vovó**: o casal cadastra receitas de família (ingredientes + etapas + marcar perigo); elas entram no sorteio.
  - **MasterChef de Casal**: cada um sorteia uma receita fácil e uma regra própria para a noite toda, cozinham ao mesmo tempo, e depois cada um dá nota ao prato do outro; quem tiver a maior nota leva +10.

### B5. Encontro às Cegas Cruzado (`encontro`)
Cada um escolhe em segredo metade das regras do encontro; o app monta um programa que nenhum dos dois controlou.
- **Marcar o encontro**: dia, horário de início, duração (2 a 4 h) e cidade (dos ajustes).
- **Cartas**: cada um recebe 3 cartas de restrição (de um banco ≥ 50, com categorias: orçamento, sentidos, cor, sem tela, novidade, a pé, ao ar livre, comida, criatividade, nostalgia...) e escolhe 2 em **segredo**. Exemplos do doc: orçamento máximo, "envolver um dos 5 sentidos", "algo amarelo", "nada de tela", "algo que nenhum dos dois fez", "a pé de casa". O sorteio das 3 cartas evita pares impossíveis de combinar.
- **Gerar 3 roteiros**: gerador por restrições sobre um banco de **≥ 150 atividades** com atributos (custo, sentidos, cores possíveis, tem tela, novidade, a pé, dentro/fora, período do dia, duração, tipo de lugar). Cada roteiro tem 3 a 5 envelopes que, juntos, cumprem as 4 restrições (algumas valem para o roteiro todo, como orçamento; outras precisam aparecer pelo menos uma vez, como "algo amarelo"). Os 3 roteiros devem ser **bem diferentes** entre si. Se não houver solução, relaxar a restrição mais difícil e avisar no roteiro qual foi.
- Cada envelope tem texto em tom de missão ("Agora: caminhem até a praça mais próxima e comprem algo amarelo para o outro, sem mostrar") e, quando for um lugar, botão **"Achar perto"** que abre o Google Maps com a busca `<tipo de lugar> em <cidade>`.
- **Veto**: cada um veta 1 roteiro em segredo (vendo só o título e um resumo sem revelar as cartas). O que sobrar é o encontro; se os dois vetarem o mesmo, o app sorteia entre os 2 restantes.
- **No dia**: envelopes revelados um de cada vez; o próximo só abre quando os dois tocam "Feito". Foto opcional em cada envelope (vai para o Álbum). Antes do dia, os envelopes ficam fechados, com contagem regressiva.
- **Final**: cada um adivinha quais 2 das 4 restrições foram do outro. Cada acerto vale +5 Carinhos. Tela final com o roteiro completo, as fotos e quem escolheu o quê.
- `TODO(IA)`: roteiros por IA e busca de lugares reais.

## Etapa C — integração (eu, o orquestrador)
Juntar os 5 ramos, rodar tudo, revisar telas, entregar a migração ao usuário, testar contra o Supabase real e só então publicar no `main`.
