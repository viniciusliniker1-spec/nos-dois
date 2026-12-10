// Conteúdo do Detetive da Casa (PT-BR). Nada aqui mexe em trabalho, remédio, chave ou gaveta.
export type Altura = 'chao' | 'meio' | 'alto'
export const ALTURAS: { id: Altura; nome: string; dica: string }[] = [
  { id: 'chao', nome: 'Perto do chão', dica: 'Do chão até a altura do joelho' },
  { id: 'meio', nome: 'Na altura das mãos', dica: 'Mesa, bancada, sofá, estante do meio' },
  { id: 'alto', nome: 'Lá em cima', dica: 'Da altura dos olhos para cima' },
]
export const altura = (id: string) => ALTURAS.find((a) => a.id === id)

export const CORES: { id: string; nome: string; hex: string }[] = [
  { id: 'vermelho', nome: 'Vermelho', hex: '#d9473f' },
  { id: 'laranja', nome: 'Laranja', hex: '#e8832f' },
  { id: 'amarelo', nome: 'Amarelo', hex: '#e9c63d' },
  { id: 'verde', nome: 'Verde', hex: '#4f9c5a' },
  { id: 'azul', nome: 'Azul', hex: '#3f78c4' },
  { id: 'roxo', nome: 'Roxo', hex: '#8153b5' },
  { id: 'rosa', nome: 'Rosa', hex: '#e07fa6' },
  { id: 'branco', nome: 'Branco', hex: '#f1ede4' },
  { id: 'preto', nome: 'Preto', hex: '#2b2a2c' },
  { id: 'cinza', nome: 'Cinza', hex: '#8d8d92' },
  { id: 'marrom', nome: 'Marrom', hex: '#8b5a3c' },
  { id: 'madeira', nome: 'Bege ou madeira', hex: '#cba982' },
]
export const cor = (id: string) => CORES.find((c) => c.id === id)

/** Regras de sutileza mostradas ao Culpado antes de armar. */
export const REGRAS_SUTILEZA = [
  'Uma mudança só, pequena e que dê para desfazer em segundos.',
  'Tem que ser visível sem abrir gavetas, armários ou caixas.',
  'Proibido mexer em coisas de trabalho, remédios, chaves ou documentos.',
  'Nada que quebre, derrame, esquente ou dê trabalho para arrumar.',
  'Nada que atrapalhe o dia do outro: o objetivo é achar, não tropeçar.',
]

/** Ideias para quem está sem criatividade. Nunca são preenchidas sozinhas. */
export const IDEIAS: string[] = [
  'Virar para o outro lado a foto de um porta-retrato.',
  'Trocar de lugar duas almofadas de cores diferentes.',
  'Inclinar levemente um quadro da parede.',
  'Trocar a ordem de dois livros na estante.',
  'Mudar o vaso de planta uns palmos para o lado.',
  'Trocar o sabonete de lado na saboneteira.',
  'Pendurar a toalha de outro jeito, ou em outro gancho.',
  'Trocar de lugar o controle remoto.',
  'Deixar a cortina meio aberta, se ela costuma ficar fechada.',
  'Virar o abajur para a parede.',
  'Trocar duas canecas de lugar na prateleira.',
  'Virar uma xícara de boca para baixo no escorredor.',
  'Pôr uma fruta de outra cor na fruteira.',
  'Pendurar o pano de prato em outro puxador.',
  'Girar um enfeite em meia-volta.',
  'Girar um tapete pequeno em 90 graus.',
  'Afastar uma cadeira da mesa, só um pouco.',
  'Trocar a posição dos travesseiros na cama.',
  'Trocar de lugar dois pares de sapatos na entrada.',
  'Inverter a ordem de dois jogos de tabuleiro na pilha.',
  'Pôr um objeto pequeno novo onde nunca esteve, como uma pedrinha ou uma concha.',
  'Cobrir a fruteira com um pano de prato.',
  'Trocar de lugar dois temperos na prateleira à vista.',
  'Trocar o sabonete líquido por outro frasco.',
  'Mudar o porta-retrato para a outra ponta do móvel.',
  'Dobrar o cobertor do sofá em vez de deixá-lo aberto.',
  'Pôr uma vela decorativa, apagada, onde não havia.',
  'Deixar um livro aberto sobre a mesa de centro.',
  'Trocar a capa de uma almofada.',
  'Mudar a lixeira pequena para o outro lado do móvel.',
  'Trocar um casaco de gancho.',
  'Passar as frutas para outra tigela.',
  'Dobrar o tapete do banheiro ao meio.',
  'Encostar uma almofada na parede em vez de deixá-la no sofá.',
  'Deslocar um enfeite uns dez centímetros.',
  'Trocar de lugar o jarro e a fruteira na mesa.',
  'Estender um pano diferente sobre a mesa.',
  'Trocar de lugar dois frascos na prateleira do banheiro.',
  'Mudar o relógio de mesa para outro móvel.',
  'Inverter o lado em que o chinelo fica ao lado da cama.',
  'Pôr a toalha de rosto em outro lugar do banheiro.',
  'Trocar a ordem dos potes de mantimentos que ficam à vista.',
  'Virar o quadro pequeno de ponta-cabeça, se o desenho permitir.',
  'Mudar a posição do pote de sal ou do açucareiro.',
  'Dobrar a manta de um jeito diferente e deixá-la em outro canto.',
  'Pôr uma planta pequena em outra janela ou prateleira.',
  'Trocar o copo que fica ao lado da pia por outro.',
]

export const PISTAS = [
  { id: 'comodo', titulo: 'Em que cômodo', curta: 'Cômodo' },
  { id: 'altura', titulo: 'A que altura', curta: 'Altura' },
  { id: 'cor', titulo: 'De que cor', curta: 'Cor' },
] as const
export type PistaId = typeof PISTAS[number]['id']

/** Sorteia uma ideia diferente da última mostrada. `rng` devolve [0,1). */
export function sortearIdeia(rng: () => number = Math.random, evitar?: string): string {
  const pool = IDEIAS.filter((i) => i !== evitar)
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}
