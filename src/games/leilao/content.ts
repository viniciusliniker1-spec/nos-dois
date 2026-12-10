// Conteúdo do Leilão de Tarefas: tarefas sugeridas para cadastrar em 1 toque e textos.
import type { Esforco, Freq } from './engine'

export interface Sugestao { slug: string; nome: string; freq: Freq; vezes?: number; esforco: Esforco }

export const SUGESTOES: Sugestao[] = [
  { slug: 'louca', nome: 'Lavar a louça do jantar', freq: 'diaria', esforco: 'leve' },
  { slug: 'cafe', nome: 'Arrumar a cozinha depois do café', freq: 'diaria', esforco: 'leve' },
  { slug: 'cama', nome: 'Arrumar a cama', freq: 'diaria', esforco: 'leve' },
  { slug: 'lixo', nome: 'Tirar o lixo', freq: 'vezes', vezes: 3, esforco: 'leve' },
  { slug: 'pet', nome: 'Dar comida e água para o pet', freq: 'diaria', esforco: 'leve' },
  { slug: 'passeio', nome: 'Passear com o cachorro', freq: 'diaria', esforco: 'medio' },
  { slug: 'janta', nome: 'Cozinhar o jantar', freq: 'vezes', vezes: 4, esforco: 'medio' },
  { slug: 'marmita', nome: 'Preparar as marmitas da semana', freq: 'semanal', esforco: 'medio' },
  { slug: 'varrer', nome: 'Varrer a casa', freq: 'vezes', vezes: 3, esforco: 'leve' },
  { slug: 'aspirar', nome: 'Aspirar ou passar pano no chão', freq: 'semanal', esforco: 'medio' },
  { slug: 'banheiro', nome: 'Limpar o banheiro', freq: 'semanal', esforco: 'pesado' },
  { slug: 'box', nome: 'Esfregar o box e o rejunte', freq: 'quinzenal', esforco: 'pesado' },
  { slug: 'roupa-lavar', nome: 'Lavar e estender a roupa', freq: 'vezes', vezes: 2, esforco: 'medio' },
  { slug: 'roupa-dobrar', nome: 'Dobrar e guardar a roupa', freq: 'vezes', vezes: 2, esforco: 'medio' },
  { slug: 'passar', nome: 'Passar roupa', freq: 'semanal', esforco: 'pesado' },
  { slug: 'roupa-cama', nome: 'Trocar a roupa de cama', freq: 'quinzenal', esforco: 'medio' },
  { slug: 'toalhas', nome: 'Trocar e lavar as toalhas', freq: 'semanal', esforco: 'leve' },
  { slug: 'mercado', nome: 'Fazer a compra do mercado', freq: 'semanal', esforco: 'pesado' },
  { slug: 'feira', nome: 'Ir à feira ou ao hortifrúti', freq: 'semanal', esforco: 'medio' },
  { slug: 'geladeira', nome: 'Limpar a geladeira', freq: 'quinzenal', esforco: 'medio' },
  { slug: 'fogao', nome: 'Limpar o fogão e a bancada', freq: 'semanal', esforco: 'medio' },
  { slug: 'micro', nome: 'Limpar o micro-ondas e o forno', freq: 'quinzenal', esforco: 'leve' },
  { slug: 'poeira', nome: 'Tirar o pó dos móveis', freq: 'semanal', esforco: 'leve' },
  { slug: 'vidros', nome: 'Limpar vidros e espelhos', freq: 'quinzenal', esforco: 'leve' },
  { slug: 'plantas', nome: 'Regar as plantas', freq: 'vezes', vezes: 2, esforco: 'leve' },
  { slug: 'caixa-areia', nome: 'Limpar a caixa de areia do gato', freq: 'diaria', esforco: 'leve' },
  { slug: 'banho-pet', nome: 'Dar banho no pet', freq: 'quinzenal', esforco: 'pesado' },
  { slug: 'contas', nome: 'Pagar as contas e organizar os boletos', freq: 'semanal', esforco: 'leve' },
  { slug: 'carro', nome: 'Lavar ou aspirar o carro', freq: 'quinzenal', esforco: 'pesado' },
  { slug: 'varanda', nome: 'Limpar a varanda ou a área de serviço', freq: 'quinzenal', esforco: 'medio' },
  { slug: 'armario', nome: 'Organizar um armário ou uma gaveta', freq: 'quinzenal', esforco: 'medio' },
  { slug: 'reciclavel', nome: 'Separar e levar o reciclável', freq: 'semanal', esforco: 'leve' },
]

export const MAX_TAREFAS = 40

export const ESFORCOS: { id: Esforco; nome: string; dica: string }[] = [
  { id: 'leve', nome: 'Leve', dica: 'até 15 minutos' },
  { id: 'medio', nome: 'Médio', dica: 'cerca de meia hora' },
  { id: 'pesado', nome: 'Pesado', dica: 'toma tempo ou cansa' },
]
export const FREQS: { id: Freq; nome: string }[] = [
  { id: 'diaria', nome: 'Todo dia' },
  { id: 'vezes', nome: 'Várias vezes' },
  { id: 'semanal', nome: 'Semanal' },
  { id: 'quinzenal', nome: 'Quinzenal' },
]

export const ACENTO = '#e3c05a'

export const REGRAS = [
  'Cada um dá um lance, em segredo, para cada tarefa: quanto quer receber para fazê-la na semana (de 0 a 60 Carinhos).',
  'Quem pediu menos fica com a tarefa e recebe o valor do lance do outro. Lance 0 é "faço de graça".',
  'Quando o leilão fecha, o valor fica em garantia (sai do saldo de quem perdeu). Tarefa feita: o valor vai para quem fez.',
  'Passou do prazo sem fazer? O valor volta em dobro para o outro. O saldo pode ficar no vermelho só aqui.',
]
