// Cartas de evento: aparecem, com alguma chance, entre uma etapa e a próxima.
export type EfeitoCarta = 'trocar' | 'dica' | 'silencio' | 'escolher' | 'sem-regra' | 'tempo' | 'nova-regra' | 'dupla' | 'nenhum'

export interface Carta {
  id: string; titulo: string; texto: string; efeito: EfeitoCarta
  /** pode sair antes de uma etapa com perigo */
  leve: boolean
  /** efeito 'tempo': segundos a mais (ou a menos) na etapa; 'silencio': duração */
  segundos?: number
  /** quem escolhe, no efeito 'escolher' */
  quem?: 'chef' | 'cook'
}

export const CARTAS: Carta[] = [
  { id: 'troquem-de-papel', titulo: 'Troquem de papel', efeito: 'trocar', leve: true,
    texto: 'Larguem o que estiver nas mãos. O Chef vira Cozinheiro e o Cozinheiro vira Chef: os celulares trocam de tela agora.' },
  { id: 'danca-das-cadeiras', titulo: 'Dança das cadeiras', efeito: 'trocar', leve: true,
    texto: 'A música parou! Cada um assume o papel do outro a partir desta etapa. Os celulares trocam de tela.' },
  { id: 'dica-livre', titulo: 'Dica livre do Chef', efeito: 'dica', leve: true,
    texto: 'O Chef pode dar uma dica livre: nesta etapa, sem regra, conversem normalmente.' },
  { id: 'silencio-30', titulo: '30 segundos de silêncio total', efeito: 'silencio', leve: false, segundos: 30,
    texto: 'Nos primeiros 30 segundos da etapa, ninguém fala. O Chef só pode apontar para o celular, e o Cozinheiro descobre sozinho.' },
  { id: 'cozinheiro-escolhe', titulo: 'O Cozinheiro escolhe', efeito: 'escolher', leve: true, quem: 'cook',
    texto: 'O Cozinheiro escolhe a regra desta etapa entre três opções.' },
  { id: 'chef-escolhe', titulo: 'O Chef escolhe', efeito: 'escolher', leve: true, quem: 'chef',
    texto: 'O Chef escolhe a regra desta etapa entre três opções, e o Cozinheiro só descobre depois.' },
  { id: 'tempo-extra', titulo: 'Tempo de bônus', efeito: 'tempo', leve: true, segundos: 60,
    texto: 'Ganharam 1 minuto extra nesta etapa. Respirem e aproveitem.' },
  { id: 'respiro', titulo: 'Respiro', efeito: 'sem-regra', leve: true,
    texto: 'Esta etapa é livre: nenhuma regra de comunicação. Falem do jeito que quiserem.' },
  { id: 'regra-dupla', titulo: 'Regra dupla', efeito: 'dupla', leve: true,
    texto: 'Duas regras ao mesmo tempo nesta etapa. Boa sorte.' },
  { id: 'regra-nova', titulo: 'Outra regra', efeito: 'nova-regra', leve: true,
    texto: 'O destino mudou de ideia: a regra desta etapa é sorteada de novo.' },
  { id: 'brinde', titulo: 'Brinde', efeito: 'nenhum', leve: true,
    texto: 'Antes de seguir, brindem com o que tiverem no copo. Ao Chef, ao Cozinheiro e ao prato que vem aí.' },
  { id: 'elogio', titulo: 'Elogio sincero', efeito: 'nenhum', leve: true,
    texto: 'Cada um diz ao outro uma coisa que admira nele ou nela na cozinha.' },
  { id: 'musica', titulo: 'Trilha sonora', efeito: 'nenhum', leve: true,
    texto: 'O Chef escolhe uma música e deixa tocar baixinho durante esta etapa.' },
  { id: 'lembranca', titulo: 'Memória de cozinha', efeito: 'nenhum', leve: true,
    texto: 'Cada um conta, em uma frase, uma lembrança de comida de infância.' },
  { id: 'agua', titulo: 'Pausa para a água', efeito: 'nenhum', leve: true,
    texto: 'Bebam um copo de água e lavem as mãos. Cozinhar cansa.' },
  { id: 'tres-perguntas', titulo: 'Três perguntas livres', efeito: 'dica', leve: true,
    texto: 'O Cozinheiro pode fazer até três perguntas livres ao Chef. Só nesta etapa, sem regra.' },
  { id: 'resposta-curta', titulo: 'Respostas curtas', efeito: 'nenhum', leve: true,
    texto: 'Nesta etapa, o Chef responde a cada pergunta com no máximo duas palavras.' },
  { id: 'cozinheiro-narra', titulo: 'O Cozinheiro narra', efeito: 'nenhum', leve: true,
    texto: 'O Cozinheiro narra em voz alta tudo o que faz, como em um programa de TV.' },
  { id: 'contra-o-relogio', titulo: 'Contra o relógio', efeito: 'tempo', leve: false, segundos: -30,
    texto: 'Desafio: 30 segundos a menos nesta etapa. Sem tropeçar, sem pressa em panela quente: se não der, é só passar do tempo.' },
  { id: 'selfie', titulo: 'Selfie da bagunça', efeito: 'nenhum', leve: false,
    texto: 'Parem um instante e tirem uma selfie com a bagunça da cozinha ao fundo, mãos limpas e longe da faca e do fogo.' },
  { id: 'provador', titulo: 'Provador oficial', efeito: 'nenhum', leve: false,
    texto: 'Se a etapa anterior deixou algo já cozido e morno, o Cozinheiro prova e dá uma nota de 0 a 10. Nada cru, nada quente.' },
  { id: 'duelo-de-elogios', titulo: 'Duelo de elogios', efeito: 'nenhum', leve: true,
    texto: 'Cada um faz três elogios ao outro, o mais criativo que conseguir, um por vez.' },
]
export const CARTA_POR_ID: Record<string, Carta> = Object.fromEntries(CARTAS.map((c) => [c.id, c]))
