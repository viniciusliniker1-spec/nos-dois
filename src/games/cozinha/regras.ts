// Regras de comunicação (uma por etapa), lembretes de segurança e desafios do MasterChef.
// `leve` = não tira a atenção das mãos nem dos olhos de quem cozinha. Só as leves saem em etapa com perigo.
// Ninguém nunca fica de olhos vendados ou fechados: o "às cegas" do nome é só a receita escondida.
import type { Perigo } from './tipos'

export interface Regra {
  id: string
  titulo: string
  /** o que o Chef precisa fazer */
  chef: string
  /** o que o Cozinheiro precisa fazer */
  cook: string
  leve: boolean
  /** mostra o teclado de emojis no celular do Chef (e a mensagem no do Cozinheiro) */
  teclado?: boolean
  /** a regra só vale pelos primeiros N segundos da etapa; depois, podem falar normalmente */
  duracao?: number
  /** variantes sorteadas; `{v}` nos textos vira a variante */
  variantes?: string[]
}

const SOTAQUES = ['paulistano', 'carioca', 'mineiro', 'nordestino', 'gaúcho', 'baiano', 'português de Portugal', 'caipira']
const ESTILOS = ['locutor de futebol', 'narrador de documentário de natureza', 'apresentador de programa de culinária', 'personagem de novela das nove', 'comissário de bordo', 'repórter de plantão']

export const REGRAS: Regra[] = [
  // ------------------------------------------------ leves
  { id: 'sim-nao', titulo: 'Só sim ou não', leve: true,
    chef: 'Você só pode responder "sim" ou "não". Mais nenhuma palavra.', cook: 'Você só pode fazer perguntas que se respondem com sim ou não.' },
  { id: 'sem-nomes', titulo: 'Sem nomes de coisas', leve: true,
    chef: 'Proibido dizer o nome de ingredientes e utensílios. Descreva: "aquilo branco e em pó".', cook: 'Proibido dizer o nome de ingredientes e utensílios. Se perguntar, descreva.' },
  { id: 'estilo-tv', titulo: 'Em personagem', leve: true, variantes: ESTILOS,
    chef: 'Fale tudo como um {v}.', cook: 'Aceite a cena: responda ao Chef no mesmo clima, como um {v}.' },
  { id: 'sotaque', titulo: 'Sotaque sorteado', leve: true, variantes: SOTAQUES,
    chef: 'Fale com sotaque {v} durante toda a etapa (com carinho e sem exagero).', cook: 'Entenda o sotaque do Chef e responda normalmente.' },
  { id: 'terceira-pessoa', titulo: 'Terceira pessoa', leve: true,
    chef: 'Fale de você em terceira pessoa: "o Chef acha que...". Nada de "eu".', cook: 'Fale de você em terceira pessoa também. Nada de "eu".' },
  { id: 'repete', titulo: 'Repita antes de fazer', leve: true,
    chef: 'Dê uma instrução por vez e espere o Cozinheiro repetir.', cook: 'Repita cada instrução em voz alta, com suas palavras, antes de fazer.' },
  { id: 'comparacao', titulo: 'Só comparações', leve: true,
    chef: 'Quantidades e tamanhos só por comparação: "do tamanho de uma moeda", "fino como um papel".', cook: 'Peça o tamanho de tudo por comparação, nunca em número.' },
  { id: 'elogio', titulo: 'Elogio primeiro', leve: true,
    chef: 'Toda instrução começa com um elogio sincero ao Cozinheiro.', cook: 'Agradeça cada elogio antes de seguir a instrução.' },
  { id: 'cinco-palavras', titulo: 'Cinco palavras, no máximo', leve: true,
    chef: 'Cada frase tem no máximo cinco palavras.', cook: 'Cada frase tem no máximo cinco palavras.' },
  { id: 'sem-sim-nao', titulo: 'Proibido "sim" e "não"', leve: true,
    chef: 'Ninguém pode dizer "sim" nem "não". Quem escorregar ri e continua.', cook: 'Ninguém pode dizer "sim" nem "não". Quem escorregar ri e continua.' },
  { id: 'apelidos', titulo: 'Só apelidos carinhosos', leve: true,
    chef: 'Só chame o Cozinheiro por apelidos carinhosos, sempre um diferente.', cook: 'Só chame o Chef por apelidos carinhosos, sempre um diferente.' },
  { id: 'so-perguntas', titulo: 'Tudo em pergunta', leve: true,
    chef: 'Fale só em forma de pergunta: "Que tal picar a cebola?".', cook: 'Responda só em forma de pergunta também.' },
  { id: 'sem-apontar', titulo: 'Sem "isso" e "aquilo"', leve: true,
    chef: 'Proibido dizer "isso", "aquilo", "ali" e "aqui". Diga exatamente do que fala.', cook: 'Proibido dizer "isso", "aquilo", "ali" e "aqui".' },
  { id: 'cinco-lentos', titulo: 'Fala devagar', leve: true,
    chef: 'Fale devagar e clareando cada sílaba, como numa aula de culinária.', cook: 'Peça para repetir sempre que algo não ficar 100% claro.' },
  { id: 'resumo-final', titulo: 'Resumo antes de começar', leve: true,
    chef: 'Antes de cada ação, resuma em uma frase o que o Cozinheiro vai fazer.', cook: 'Confirme o resumo com um "combinado" antes de agir.' },
  { id: 'por-favor', titulo: 'Sempre educados', leve: true,
    chef: 'Toda frase termina com "por favor" ou "obrigado".', cook: 'Toda frase termina com "por favor" ou "obrigado".' },
  { id: 'so-filmes', titulo: 'Frases de filme', leve: true,
    chef: 'Dê as instruções adaptando frases famosas de filmes e novelas.', cook: 'Responda também com frases adaptadas de filmes e novelas.' },

  // ------------------------------------------------ não leves (só em etapas sem perigo)
  { id: 'so-emojis', titulo: 'Só emojis', leve: false, teclado: true,
    chef: 'Não fale nada. Use só o teclado de emojis do seu celular.', cook: 'Olhe o celular para ver os emojis do Chef. O Chef não fala. Você pode perguntar em voz alta.' },
  { id: 'mimica-60', titulo: 'Mímica por 60 segundos', leve: false, duracao: 60,
    chef: 'Nos primeiros 60 segundos: só mímica, sem som. Depois, pode falar normalmente.', cook: 'Nos primeiros 60 segundos, o Chef só faz mímica. Olhe para ele e adivinhe.' },
  { id: 'rimando', titulo: 'Só rimando', leve: false,
    chef: 'Toda frase precisa rimar com a anterior. Pode ser rima ruim.', cook: 'Sua resposta também precisa rimar.' },
  { id: 'sussurro', titulo: 'Só sussurrando', leve: false,
    chef: 'Fale só sussurrando, bem baixinho.', cook: 'Sussurre também. Gritos são proibidos.' },
  { id: 'uma-palavra', titulo: 'Uma palavra por vez', leve: false,
    chef: 'Só uma palavra por vez, e depois espere o Cozinheiro agir.', cook: 'Aja a cada palavra e peça a próxima.' },
  { id: 'cantando', titulo: 'Só cantando', leve: false,
    chef: 'Dê todas as instruções cantando, com a melodia que quiser.', cook: 'Responda cantando também.' },
  { id: 'desenho', titulo: 'Só desenhando', leve: false,
    chef: 'Não fale. Desenhe cada instrução numa folha e mostre ao Cozinheiro.', cook: 'Olhe o desenho do Chef e interprete. Pode falar.' },
  { id: 'de-costas', titulo: 'De costas para o Chef', leve: false,
    chef: 'Descreva tudo em voz alta. Você não pode apontar nem mostrar nada.', cook: 'Fique de costas para o Chef, só ouvindo a voz. Nunca de olhos fechados.' },
  { id: 'numeros-cores', titulo: 'Só números e cores', leve: false,
    chef: 'Só pode falar números e cores, nenhuma outra palavra.', cook: 'Pode falar normalmente, mas decifrando o que o Chef quer.' },
  { id: 'soletrando', titulo: 'Soletrando', leve: false,
    chef: 'Toda palavra importante da instrução precisa ser soletrada letra por letra.', cook: 'Anote de cabeça as letras e diga a palavra inteira antes de agir.' },
  { id: 'camera-lenta', titulo: 'Câmera lenta', leve: false,
    chef: 'Fale e gesticule em câmera lenta.', cook: 'Mova-se em câmera lenta. Sem pressa nenhuma.' },
  { id: 'robo', titulo: 'Cozinheiro robô', leve: false,
    chef: 'Dê instruções como se programasse um robô, com comandos pequenos e literais.', cook: 'Você é um robô: só faz exatamente o que foi dito, ao pé da letra.' },
  { id: 'so-sons', titulo: 'Só sons', leve: false,
    chef: 'Não use palavras. Só sons, onomatopeias e gestos.', cook: 'Interprete os sons do Chef. Você pode falar.' },
  { id: 'sem-verbos', titulo: 'Sem verbos', leve: false,
    chef: 'Proibido usar verbos. Só substantivos e adjetivos: "faca, cebola, bem fininha".', cook: 'Entenda e execute. Você pode usar verbos.' },
  { id: 'resposta-pergunta', titulo: 'Responder com pergunta', leve: false,
    chef: 'Toda resposta sua precisa ser outra pergunta.', cook: 'Pergunte à vontade: o Chef só devolve perguntas.' },
  { id: 'ar', titulo: 'Desenhar no ar', leve: false,
    chef: 'Não fale. Desenhe cada instrução no ar com o dedo.', cook: 'Olhe os gestos do Chef e diga em voz alta o que entendeu.' },
  { id: 'dois-segundos', titulo: 'Pausa de dois segundos', leve: false,
    chef: 'Depois de cada instrução, conte "um, dois" antes de falar de novo.', cook: 'Só pergunte depois que o Chef terminar de contar até dois.' },
  { id: 'teatro', titulo: 'Teatro mudo', leve: false, duracao: 45,
    chef: 'Nos primeiros 45 segundos: só gestos e expressões, como no teatro mudo.', cook: 'Nos primeiros 45 segundos, o Chef não fala. Olhe e entenda a cena.' },
  { id: 'so-gerundio', titulo: 'Só gerúndio', leve: false,
    chef: 'Fale só no gerúndio: "picando", "mexendo", "esperando".', cook: 'Traduza o gerúndio em ação e confirme em voz alta.' },
]

export const REGRA_POR_ID: Record<string, Regra> = Object.fromEntries(REGRAS.map((r) => [r.id, r]))

export interface RegraSorteada { id: string; v?: string }
export function textoRegra(rs: RegraSorteada, quem: 'chef' | 'cook'): string {
  const r = REGRA_POR_ID[rs.id]
  if (!r) return ''
  return r[quem].replace('{v}', rs.v ?? '')
}

// ------------------------------------------------------------------ segurança
export const AVISO_GERAL = 'Atenção total nas mãos e nos olhos. Se algo parecer arriscado, a regra acaba na hora: falem normalmente e parem.'
export const AVISO_POR_PERIGO: Record<Perigo, string> = {
  faca: 'Faca ou ralador na mão: olhos na tábua, dedos em garra, longe da lâmina. Faca nunca sai da bancada com a ponta para cima.',
  fogo: 'Panela quente ou fogo: cabo virado para dentro, nada de pano perto da chama e nunca deixe a panela sozinha.',
  oleo: 'Óleo quente espirra: mãos secas, tudo seco antes de entrar na panela, e rosto afastado. Se pegar fogo, tampe a panela e desligue, nunca jogue água.',
  forno: 'Forno e coisas quentes: use luvas, apoie a assadeira antes de soltar e nunca tire nada de olho fechado ou distraído.',
  vapor: 'Vapor e água fervente: abra tampas afastando o rosto, escorra com calma e longe de quem está perto.',
}

// ------------------------------------------------------------------ MasterChef: desafios para a noite toda (todos leves)
export interface Desafio { id: string; titulo: string; texto: string }
export const DESAFIOS: Desafio[] = [
  { id: 'narrador', titulo: 'Narrador da própria cozinha', texto: 'Narre em voz alta tudo o que faz, como apresentador de programa de TV.' },
  { id: 'anuncia', titulo: 'Anuncie antes de agir', texto: 'Antes de cada ação, anuncie em voz alta o que vai fazer e por quê.' },
  { id: 'sem-palavra', titulo: 'Palavra proibida', texto: 'Você não pode dizer "acho que" nem "talvez" até o fim da noite.' },
  { id: 'elogia', titulo: 'Elogie o adversário', texto: 'A cada etapa que você terminar, faça um elogio sincero ao prato do outro.' },
  { id: 'sotaque', titulo: 'Chef internacional', texto: 'Cozinhe falando com um sotaque inventado de chef estrangeiro, sem exagerar.' },
  { id: 'musica', titulo: 'Trilha sonora do outro', texto: 'O outro escolhe uma música e você cozinha ao som dela, em volume baixo.' },
  { id: 'capricho', titulo: 'Capricho no prato', texto: 'Capriche no empratamento: o outro vai olhar com atenção a apresentação.' },
  { id: 'organizado', titulo: 'Bancada impecável', texto: 'Mantenha sua bancada limpa o tempo todo; a cada etapa, enxugue o que sujou.' },
  { id: 'sem-pressa', titulo: 'Sem correr', texto: 'Proibido correr: tudo no seu ritmo, com calma, mesmo quando o outro acelerar.' },
  { id: 'dica-secreta', titulo: 'Dica secreta', texto: 'Invente uma dica de cozinha por etapa e conte ao outro em um sussurro de teatro.' },
  { id: 'gentileza', titulo: 'Gentileza obrigatória', texto: 'Todas as frases que você disser para o outro começam com "por favor" ou "obrigado".' },
  { id: 'cozinheiro-famoso', titulo: 'Cozinheiro famoso', texto: 'Escolha um cozinheiro famoso e cozinhe como ele, com o jeito de falar e os bordões.' },
]
export const DESAFIO_POR_ID: Record<string, Desafio> = Object.fromEntries(DESAFIOS.map((d) => [d.id, d]))
