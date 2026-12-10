// Banco de cartas de restrição do Encontro às Cegas Cruzado (mais de 60, em 13 categorias).
// Cada carta é uma regra que o roteiro inteiro precisa cumprir (orçamento, "tudo a pé"...) ou que precisa
// aparecer em pelo menos N envelopes ("algo amarelo", "um doce"...). A compatibilidade entre cartas é calculada
// a partir do próprio banco de atividades (ver `compativeis`), então o sorteio das cartas evita pares impossíveis.
import { ATIVIDADES } from './atividades'
import type { Atividade, Carta, Categoria, Cor, Ctx, Pred, Sentido } from './tipos'

export const comida = (a: Atividade) => a.tema === 'sabor' || a.doce || a.lanche || a.refeicao || a.cozinha

const alg = (f: Pred, n = 1) => ({ k: 'alguma' as const, f, n })
const todas = (f: (a: Atividade) => boolean) => ({ k: 'todas' as const, f: (a: Atividade) => f(a) })
const hora = (h: number, m = 0) => h * 60 + m

function cor(id: string, c: Cor, art: string): Carta {
  return {
    id: 'cor-' + id, categoria: 'cor', titulo: `Algo ${c}`, dificuldade: 1,
    texto: `Em algum envelope, ${art} ${c} precisa aparecer: uma roupa, uma flor, um sabor ou um objeto.`,
    regra: alg((a) => a.cores.includes(c)),
    twist: `Regra do envelope: algo ${c} tem que aparecer (uma roupa, uma flor, um sabor, um objeto) e o outro precisa notar.`,
  }
}

export const CARTAS: Carta[] = [
  // ---------------------------------------------------------------- orçamento
  { id: 'orc-zero', categoria: 'orcamento', titulo: 'Nenhum real gasto', texto: 'O encontro inteiro tem que custar R$ 0. Só criatividade, tempo e carinho.', dificuldade: 3, regra: { k: 'soma', max: 0 } },
  { id: 'orc-30', categoria: 'orcamento', titulo: 'Até R$ 30', texto: 'O roteiro todo cabe em R$ 30 para os dois, somando tudo.', dificuldade: 2, regra: { k: 'soma', max: 30 } },
  { id: 'orc-60', categoria: 'orcamento', titulo: 'Até R$ 60', texto: 'O roteiro todo cabe em R$ 60 para os dois.', dificuldade: 1, regra: { k: 'soma', max: 60 } },
  { id: 'orc-100', categoria: 'orcamento', titulo: 'Até R$ 100', texto: 'O roteiro todo cabe em R$ 100 para os dois.', dificuldade: 1, regra: { k: 'soma', max: 100 } },
  { id: 'orc-150', categoria: 'orcamento', titulo: 'Até R$ 150', texto: 'Um teto de R$ 150 para o encontro todo.', dificuldade: 1, regra: { k: 'soma', max: 150 } },
  { id: 'orc-capricho', categoria: 'orcamento', titulo: 'Dia de capricho', texto: 'Hoje vale caprichar: o roteiro tem que gastar pelo menos R$ 120 (sem passar do razoável).', dificuldade: 2, regra: { k: 'soma', min: 120 } },

  // ---------------------------------------------------------------- sentidos
  { id: 'sen-paladar', categoria: 'sentidos', titulo: 'Um envelope para o paladar', texto: 'Pelo menos um envelope tem que envolver o paladar: algo para provar com atenção.', dificuldade: 1,
    regra: alg((a) => a.sentidos.includes('paladar')), twist: 'Regra do envelope: o paladar manda. Provem com atenção e deem notas aos sabores.' },
  { id: 'sen-olfato', categoria: 'sentidos', titulo: 'Um envelope para o olfato', texto: 'Pelo menos um envelope tem que envolver o olfato: cheiros para notar e descrever.', dificuldade: 1,
    regra: alg((a) => a.sentidos.includes('olfato')), twist: 'Regra do envelope: o olfato manda. Cada um escolhe um cheiro e descreve para o outro com uma lembrança.' },
  { id: 'sen-tato', categoria: 'sentidos', titulo: 'Um envelope para o tato', texto: 'Pelo menos um envelope tem que envolver o tato: texturas, temperaturas, mãos na massa.', dificuldade: 1,
    regra: alg((a) => a.sentidos.includes('tato')), twist: 'Regra do envelope: o tato manda. Cada um escolhe uma textura para o outro descobrir de olhos fechados.' },
  { id: 'sen-audicao', categoria: 'sentidos', titulo: 'Um envelope para os ouvidos', texto: 'Pelo menos um envelope tem que envolver a audição: música, voz, sons.', dificuldade: 1,
    regra: alg((a) => a.sentidos.includes('audicao')), twist: 'Regra do envelope: os ouvidos mandam. Por um minuto, fechem os olhos e escutem tudo ao redor.' },
  { id: 'sen-tres', categoria: 'sentidos', titulo: 'Três sentidos além da visão', texto: 'Ao longo do roteiro, tem que aparecer três sentidos diferentes, sem contar a visão.', dificuldade: 2,
    regra: { k: 'cobre', n: 3, de: (a) => a.sentidos.filter((s: Sentido) => s !== 'visao') } },
  { id: 'sen-cinco', categoria: 'sentidos', titulo: 'Os cinco sentidos', texto: 'Visão, audição, olfato, paladar e tato: os cinco precisam aparecer em algum momento do roteiro.', dificuldade: 3,
    regra: { k: 'cobre', n: 5, de: (a) => a.sentidos } },

  // ---------------------------------------------------------------- cor
  cor('amarelo', 'amarelo', 'algo'), cor('vermelho', 'vermelho', 'algo'), cor('azul', 'azul', 'algo'), cor('verde', 'verde', 'algo'),
  cor('rosa', 'rosa', 'algo'), cor('laranja', 'laranja', 'algo'), cor('roxo', 'roxo', 'algo'), cor('branco', 'branco', 'algo'),

  // ---------------------------------------------------------------- tela
  { id: 'tela-zero', categoria: 'tela', titulo: 'Nada de tela', texto: 'Nenhum envelope com filme, série ou jogo em tela. Olhos livres o encontro inteiro.', dificuldade: 1, regra: todas((a) => !a.tela) },
  { id: 'tela-uma', categoria: 'tela', titulo: 'No máximo uma tela', texto: 'Se aparecer filme, série ou jogo, só em um envelope.', dificuldade: 1, regra: { k: 'max', f: (a) => a.tela, n: 1 } },
  { id: 'tela-quero', categoria: 'tela', titulo: 'Uma tela, por favor', texto: 'Pelo menos um envelope tem que ser com tela: filme, série ou jogo.', dificuldade: 2,
    regra: alg((a) => a.tela), twist: 'Regra do envelope: aqui vale tela. Escolham juntos o filme, a série ou o jogo e desliguem as notificações.' },

  // ---------------------------------------------------------------- novidade
  { id: 'nov-uma', categoria: 'novidade', titulo: 'Algo que nenhum dos dois fez', texto: 'Pelo menos um envelope tem que ser uma novidade total para os dois.', dificuldade: 1,
    regra: alg((a) => a.novo), twist: 'Regra do envelope: tem que ser algo que nenhum dos dois fez. Se já fizeram, mudem uma regra até virar novidade.' },
  { id: 'nov-duas', categoria: 'novidade', titulo: 'Duas novidades', texto: 'Pelo menos dois envelopes têm que ser coisas que nenhum dos dois nunca fez.', dificuldade: 2,
    regra: alg((a) => a.novo, 2), twist: 'Regra do envelope: este é uma novidade para os dois. Sem comparar com o que já conhecem.' },
  { id: 'nov-tres', categoria: 'novidade', titulo: 'Três novidades', texto: 'Pelo menos três envelopes têm que ser inéditos para os dois. Hoje é dia de se surpreender.', dificuldade: 3,
    regra: alg((a) => a.novo, 3), twist: 'Regra do envelope: este é inédito para os dois. Perder a vergonha de errar é parte do jogo.' },
  { id: 'nov-lugar', categoria: 'novidade', titulo: 'Um lugar novo', texto: 'Pelo menos um envelope acontece em um lugar onde os dois nunca estiveram.', dificuldade: 2,
    regra: alg((a) => a.novo && a.local !== 'casa'), twist: 'Regra do envelope: tem que ser num lugar que nenhum dos dois conhece. Se já foram, escolham outro igualzinho, só que diferente.' },
  { id: 'nov-sabor', categoria: 'novidade', titulo: 'Um sabor novo', texto: 'Pelo menos um envelope tem que apresentar uma comida ou bebida que nenhum dos dois provou.', dificuldade: 2,
    regra: alg((a) => a.novo && comida(a)), twist: 'Regra do envelope: tem que ter um sabor que nenhum dos dois provou. Quem hesitar ganha direito a uma segunda colherada.' },

  // ---------------------------------------------------------------- deslocamento
  { id: 'des-pe', categoria: 'deslocamento', titulo: 'Tudo a pé de casa', texto: 'O encontro inteiro acontece a pé, saindo de casa. Nada de carro, ônibus ou aplicativo.', dificuldade: 1, regra: todas((a) => a.desloc === 'pe') },
  { id: 'des-carro1', categoria: 'deslocamento', titulo: 'No máximo uma saída de carro', texto: 'Só um envelope pode exigir carro, ônibus ou aplicativo. O resto é a pé.', dificuldade: 1, regra: { k: 'max', f: (a) => a.desloc === 'carro', n: 1 } },
  { id: 'des-casa', categoria: 'deslocamento', titulo: 'Encontro dentro de casa', texto: 'Todo o roteiro acontece em casa. Sair é proibido (até a hora do fim do encontro).', dificuldade: 2, regra: todas((a) => a.local === 'casa') },
  { id: 'des-sair', categoria: 'deslocamento', titulo: 'Sair do bairro', texto: 'Pelo menos um envelope exige sair do bairro, de carro, ônibus ou aplicativo.', dificuldade: 3,
    regra: alg((a) => a.desloc === 'carro'), twist: 'Regra do envelope: este fica longe da vizinhança. Pegue carro, ônibus ou aplicativo, e curtam a viagem.' },

  // ---------------------------------------------------------------- ambiente
  { id: 'amb-ar2', categoria: 'ambiente', titulo: 'Pelo menos dois ao ar livre', texto: 'Dois ou mais envelopes têm que acontecer ao ar livre, com vento na cara.', dificuldade: 1,
    regra: alg((a) => a.local === 'ar', 2), twist: 'Regra do envelope: tem que ser ao ar livre. Se chover, achem uma marquise e deem um jeito.' },
  { id: 'amb-ar-tudo', categoria: 'ambiente', titulo: 'Tudo ao ar livre', texto: 'O encontro inteiro acontece ao ar livre. Bom para quem gosta de céu e de vento.', dificuldade: 3, regra: todas((a) => a.local === 'ar') },
  { id: 'amb-ceu', categoria: 'ambiente', titulo: 'Sob o céu', texto: 'Pelo menos um envelope acontece com o céu à vista: nuvens, sol, lua ou estrelas.', dificuldade: 2,
    regra: alg((a) => a.ceu), twist: 'Regra do envelope: tem que ter o céu à vista. Reservem um minuto para olhar para cima, sem falar.' },
  { id: 'amb-casa', categoria: 'ambiente', titulo: 'Um pouco de casa', texto: 'Pelo menos um envelope acontece dentro de casa, no conforto de vocês.', dificuldade: 1,
    regra: alg((a) => a.local === 'casa'), twist: 'Regra do envelope: este é dentro de casa. Escolham a luz, a música e o sofá.' },
  { id: 'amb-coberto', categoria: 'ambiente', titulo: 'Sem sol nem vento', texto: 'Nenhum envelope ao ar livre: tudo em casa ou em lugares fechados.', dificuldade: 2, regra: todas((a) => a.local !== 'ar') },

  // ---------------------------------------------------------------- comida
  { id: 'com-refeicao', categoria: 'comida', titulo: 'Uma refeição de verdade', texto: 'Pelo menos um envelope é uma refeição completa: com prato, talher e sentados à mesa.', dificuldade: 2,
    regra: alg((a) => a.refeicao), twist: 'Regra do envelope: tem que ser uma refeição de verdade, com prato, talher e sem pressa.' },
  { id: 'com-doce', categoria: 'comida', titulo: 'Um doce obrigatório', texto: 'Pelo menos um envelope tem que ter um doce: sobremesa, sorvete, chocolate, bolo.', dificuldade: 1,
    regra: alg((a) => a.doce), twist: 'Regra do envelope: tem que ter um doce. Dividam com colher só e escolham o último pedaço no par ou ímpar.' },
  { id: 'com-lanche', categoria: 'comida', titulo: 'Um lanche de rua', texto: 'Pelo menos um envelope tem que ser um lanche: algo para comer com as mãos.', dificuldade: 1,
    regra: alg((a) => a.lanche), twist: 'Regra do envelope: tem que ser um lanche, de mão, sem talher. Quem acabar primeiro divide a parte do outro.' },
  { id: 'com-cozinha', categoria: 'comida', titulo: 'Cozinhar juntos', texto: 'Pelo menos um envelope é cozinhar juntos, nem que seja um prato simples.', dificuldade: 2,
    regra: alg((a) => a.cozinha), twist: 'Regra do envelope: tem que ter fogão, forno ou liquidificador. Cada um com sua função e só vale reclamar do próprio trabalho.' },
  { id: 'com-duas', categoria: 'comida', titulo: 'Dois envelopes de comida', texto: 'Pelo menos dois envelopes têm que girar em torno de comida e bebida.', dificuldade: 1,
    regra: alg(comida as Pred, 2), twist: 'Regra do envelope: aqui a comida é a estrela. Provem sem pressa e deem nota ao que comeram.' },
  { id: 'com-so-casa', categoria: 'comida', titulo: 'Comida só em casa', texto: 'Quando houver comida no roteiro, é feita ou servida em casa. Nada de restaurante.', dificuldade: 2,
    regra: todas((a) => !comida(a) || a.local === 'casa') },

  // ---------------------------------------------------------------- criatividade
  { id: 'cri-uma', categoria: 'criatividade', titulo: 'Criar algo com as mãos', texto: 'Pelo menos um envelope termina com algo feito por vocês dois: desenho, objeto, receita, texto.', dificuldade: 1,
    regra: alg((a) => a.criativo), twist: 'Regra do envelope: no fim, tem que existir algo que os dois fizeram com as mãos. Pode ser torto, mas tem que ser de vocês.' },
  { id: 'cri-duas', categoria: 'criatividade', titulo: 'Duas criações', texto: 'Pelo menos dois envelopes são para criar algo juntos.', dificuldade: 2,
    regra: alg((a) => a.criativo, 2), twist: 'Regra do envelope: aqui vocês criam. Tem que sobrar uma obra para guardar ou para comer.' },
  { id: 'cri-escrever', categoria: 'criatividade', titulo: 'Palavras no papel', texto: 'Pelo menos um envelope exige escrever: bilhete, carta, lista ou poema.', dificuldade: 1,
    regra: alg((a) => a.escrever), twist: 'Regra do envelope: tem que escrever à mão, com letra feia ou bonita. O papel fica com quem escreveu menos.' },
  { id: 'cri-musica', categoria: 'criatividade', titulo: 'Uma trilha para o encontro', texto: 'Pelo menos um envelope tem música como protagonista: ouvir, escolher, dançar ou tocar.', dificuldade: 1,
    regra: alg((a) => a.tema === 'musica'), twist: 'Regra do envelope: a música é protagonista. Cada um escolhe uma faixa e explica por quê.' },
  { id: 'cri-lembranca', categoria: 'criatividade', titulo: 'Uma lembrança para guardar', texto: 'Pelo menos um envelope deixa algo físico para guardar: objeto, desenho, carta, planta.', dificuldade: 2,
    regra: alg((a) => a.criativo && !a.cozinha), twist: 'Regra do envelope: tem que sobrar um objeto para guardar. Escolham juntos onde ele vai ficar.' },

  // ---------------------------------------------------------------- nostalgia
  { id: 'nos-uma', categoria: 'nostalgia', titulo: 'Uma viagem no tempo', texto: 'Pelo menos um envelope mexe com o passado: infância, juventude ou o começo da história de vocês.', dificuldade: 1,
    regra: alg((a) => a.nostalgia), twist: 'Regra do envelope: viagem no tempo. Cada um conta uma lembrança que o outro não conhece.' },
  { id: 'nos-duas', categoria: 'nostalgia', titulo: 'Duas viagens no tempo', texto: 'Pelo menos dois envelopes têm que mexer com lembranças e com o passado.', dificuldade: 2,
    regra: alg((a) => a.nostalgia, 2), twist: 'Regra do envelope: memória em primeiro lugar. Vale chorar de rir.' },
  { id: 'nos-lugar', categoria: 'nostalgia', titulo: 'Voltar a um lugar que importa', texto: 'Pelo menos um envelope acontece num lugar que carrega lembranças.', dificuldade: 2,
    regra: alg((a) => a.nostalgia && a.local !== 'casa'), twist: 'Regra do envelope: tem que ser num lugar que carrega memória. Contem o que sentiam quando estiveram ali pela primeira vez.' },
  { id: 'nos-sabor', categoria: 'nostalgia', titulo: 'Gosto e cheiro de infância', texto: 'Pelo menos um envelope traz memória por meio de sabor ou cheiro.', dificuldade: 2,
    regra: alg((a) => a.nostalgia && (a.sentidos.includes('paladar') || a.sentidos.includes('olfato'))), twist: 'Regra do envelope: um sabor ou um cheiro que leva a infância de volta. Contem a primeira lembrança que vier.' },

  // ---------------------------------------------------------------- conversa e silêncio
  { id: 'con-uma', categoria: 'conversa', titulo: 'Uma conversa de verdade', texto: 'Pelo menos um envelope tem uma conversa para valer, de pergunta e resposta, sem celular.', dificuldade: 1,
    regra: alg((a) => a.conversa), twist: 'Regra do envelope: conversa de verdade. Celulares longe, olhos no outro, uma pergunta de cada vez.' },
  { id: 'con-duas', categoria: 'conversa', titulo: 'Duas conversas de verdade', texto: 'Pelo menos dois envelopes são para conversar com profundidade.', dificuldade: 2,
    regra: alg((a) => a.conversa, 2), twist: 'Regra do envelope: aqui só se pergunta e escuta. Quem interromper dá um beijo no outro, mas só depois.' },
  { id: 'con-silencio', categoria: 'conversa', titulo: 'Um silêncio a dois', texto: 'Pelo menos um envelope é em silêncio, boa parte dele sem falar.', dificuldade: 2,
    regra: alg((a) => a.silencio), twist: 'Regra do envelope: boa parte dele é sem falar. Só gestos, olhares e sorrisos valem.' },
  { id: 'con-palavras', categoria: 'conversa', titulo: 'Dizer com palavras escritas', texto: 'Pelo menos um envelope junta conversa e escrita: cartas, listas ou bilhetes para o outro.', dificuldade: 2,
    regra: alg((a) => a.conversa && a.escrever), twist: 'Regra do envelope: algo escrito para o outro. Entreguem só no fim do encontro.' },

  // ---------------------------------------------------------------- ritmo
  { id: 'rit-cinco', categoria: 'ritmo', titulo: 'Cinco envelopes', texto: 'O roteiro tem que ter cinco envelopes, um ritmo de maratona. Precisa de um encontro de pelo menos 3 horas.', dificuldade: 3,
    regra: { k: 'tamanho', min: 5 }, req: (j) => j.fim - j.ini >= 180 },
  { id: 'rit-tres', categoria: 'ritmo', titulo: 'Só três envelopes', texto: 'O roteiro tem que ter apenas três envelopes: poucos, longos e sem pressa.', dificuldade: 2,
    regra: { k: 'tamanho', max: 3 }, req: (j) => j.fim - j.ini <= 210 },
  { id: 'rit-curtos', categoria: 'ritmo', titulo: 'Envelopes curtos', texto: 'Nenhum envelope passa de 45 minutos. Hoje é dia de dar muitas voltas.', dificuldade: 2, regra: todas((a) => a.dur <= 45), req: (j) => j.fim - j.ini >= 150 },
  { id: 'rit-longo', categoria: 'ritmo', titulo: 'Um envelope bem longo', texto: 'Pelo menos um envelope dura 75 minutos ou mais, sem pressa nenhuma.', dificuldade: 2,
    regra: alg((a) => a.dur >= 75), twist: 'Regra do envelope: este é o mais demorado. Sem pressa, sem relógio, com um bom assunto.' },
  { id: 'rit-calmo', categoria: 'ritmo', titulo: 'Ritmo de domingo', texto: 'Nenhum envelope é agitado: o encontro todo é calmo ou médio, sem correria.', dificuldade: 1, regra: todas((a) => a.energia !== 'animada') },
  { id: 'rit-animado', categoria: 'ritmo', titulo: 'Pelo menos uma bagunça boa', texto: 'Pelo menos um envelope é animado, para mexer o corpo e rir alto.', dificuldade: 2,
    regra: alg((a) => a.energia === 'animada'), twist: 'Regra do envelope: aqui é para se mexer e rir. Coragem e fôlego são bem-vindos.' },

  // ---------------------------------------------------------------- horário
  { id: 'hor-dourada', categoria: 'horario', titulo: 'Hora dourada', texto: 'Pelo menos um envelope cai no fim da tarde (entre 17h e 19h), quando a luz muda de cor.', dificuldade: 2,
    regra: alg((_a, c: Ctx) => c.per === 'E'), twist: 'Regra do envelope: é a hora dourada. Olhem a luz por um minuto e escolham a cor do dia.', req: (j) => j.ini < hora(18, 30) && j.fim > hora(17, 30) },
  { id: 'hor-manha', categoria: 'horario', titulo: 'Algo logo cedo', texto: 'Um envelope cai de manhã, logo no começo do encontro.', dificuldade: 1,
    regra: alg((_a, c: Ctx) => c.per === 'M'), twist: 'Regra do envelope: é de manhã. Café, luz e a vontade de começar o dia juntos.', req: (j) => j.ini >= hora(6) && j.ini < hora(11) },
  { id: 'hor-noite', categoria: 'horario', titulo: 'Um envelope de noite', texto: 'Pelo menos um envelope cai depois das 19h, com a noite já chegando.', dificuldade: 1,
    regra: alg((_a, c: Ctx) => c.per === 'N'), twist: 'Regra do envelope: é à noite. Luz baixa, voz baixa e uma conversa mais devagar.', req: (j) => j.fim > hora(19, 30) },
  { id: 'hor-tarde-noite', categoria: 'horario', titulo: 'Passar das nove da noite', texto: 'Pelo menos um envelope começa depois das 21h. O encontro vai até tarde.', dificuldade: 2,
    regra: alg((_a, c: Ctx) => c.min >= hora(21)), twist: 'Regra do envelope: já é tarde, e a cidade está mais calma. Aproveitem o silêncio.', req: (j) => j.fim > hora(22, 15) },
]

export const CARTA_POR_ID: Record<string, Carta> = Object.fromEntries(CARTAS.map((c) => [c.id, c]))
export const carta = (id: string): Carta => {
  const c = CARTA_POR_ID[id]
  if (!c) throw new Error('Carta desconhecida: ' + id)
  return c
}
export const CATEGORIAS: Categoria[] = ['orcamento', 'sentidos', 'cor', 'tela', 'novidade', 'deslocamento', 'ambiente', 'comida', 'criatividade', 'nostalgia', 'conversa', 'ritmo', 'horario']
export const CATEGORIA_NOME: Record<Categoria, string> = {
  orcamento: 'Orçamento', sentidos: 'Sentidos', cor: 'Cor', tela: 'Tela', novidade: 'Novidade', deslocamento: 'Deslocamento', ambiente: 'Ambiente',
  comida: 'Comida', criatividade: 'Criatividade', nostalgia: 'Nostalgia', conversa: 'Conversa', ritmo: 'Ritmo', horario: 'Horário',
}

// ---------------------------------------------------------------- compatibilidade entre cartas
const CTXS: Ctx[] = [{ per: 'M', min: hora(9) }, { per: 'T', min: hora(14) }, { per: 'E', min: hora(18) }, { per: 'N', min: hora(20) }, { per: 'N', min: hora(22) }]
/** Atividades que, em algum horário em que podem acontecer, satisfazem o predicado. */
function satisfazem(f: Pred, base: Atividade[] = ATIVIDADES): Atividade[] {
  return base.filter((a) => CTXS.some((c) => a.periodos.includes(c.per) && f(a, c)))
}
const dominio = (c: Carta): Atividade[] => (c.regra.k === 'todas' ? ATIVIDADES.filter((a) => (c.regra as any).f(a, CTXS[1])) : ATIVIDADES)
const comOrcamento = (base: Atividade[], r: { max?: number; min?: number }) => base.filter((a) => a.custo <= (r.max ?? Infinity))

/** Duas cartas podem aparecer juntas? Categorias diferentes e sem choque evidente no banco de atividades. */
export function compativeis(a: Carta, b: Carta): boolean {
  if (a.categoria === b.categoria) return false
  const [x, y] = [a, b]
  for (const [p, q] of [[x, y], [y, x]] as [Carta, Carta][]) {
    const dp = dominio(p)
    if (p.regra.k === 'todas') {
      if (q.regra.k === 'todas') { if (dp.filter((a) => dominio(q).includes(a)).length < 28) return false }
      else if (q.regra.k === 'alguma') { if (satisfazem(q.regra.f, dp).length < q.regra.n + 3) return false }
      else if (q.regra.k === 'soma') {
        const ok = comOrcamento(dp, q.regra)
        if (ok.length < 22) return false
        if (q.regra.min && dp.filter((a) => a.custo >= 40).length < 6) return false
      } else if (q.regra.k === 'cobre') {
        if (new Set(dp.flatMap(q.regra.de)).size < q.regra.n) return false
      }
    } else if (p.regra.k === 'soma' && q.regra.k === 'alguma') {
      if (satisfazem(q.regra.f, comOrcamento(ATIVIDADES, p.regra)).length < q.regra.n + 3) return false
      if (p.regra.min && satisfazem(q.regra.f).filter((a) => a.custo >= 30).length < 2 && q.regra.n > 1) return false
    } else if (p.regra.k === 'soma' && q.regra.k === 'cobre') {
      if (new Set(comOrcamento(ATIVIDADES, p.regra).flatMap(q.regra.de)).size < q.regra.n) return false
    }
  }
  return true
}
let matriz: Map<string, boolean> | null = null
export function compat(aId: string, bId: string): boolean {
  if (!matriz) {
    matriz = new Map()
    for (const a of CARTAS) for (const b of CARTAS) matriz.set(a.id + '|' + b.id, a.id !== b.id && compativeis(a, b))
  }
  return matriz.get(aId + '|' + bId) ?? false
}
