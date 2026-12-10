// Receita da Vovó: receitas de família cadastradas pelo casal. Entram no sorteio junto com as do app.
import { POR_ID } from './catalogo'
import type { Etapa, IngredienteReceita, Nivel, Perigo, Receita } from './tipos'

export interface RascunhoReceita {
  nome: string; autoria: string; nivel: Nivel; rendimento: string
  ingredientes: IngredienteReceita[]
  etapas: Etapa[]
}
export const VAZIA: RascunhoReceita = { nome: '', autoria: '', nivel: 'medio', rendimento: '', ingredientes: [], etapas: [{ texto: '', min: 5 }] }

/** Palpite de perigo pelo texto da etapa (o casal pode corrigir). */
export function sugerirPerigo(texto: string): Perigo | undefined {
  const t = texto.toLowerCase()
  if (/\b(forno|asse|assar|micro-?ondas|gratin)/.test(t)) return 'forno'
  if (/(óleo quente|frit|refog|doure|dourar|grelh|chapa)/.test(t)) return 'oleo'
  if (/(panela de press|pressão|escorr|ferv|vapor|água quente|caldo quente)/.test(t)) return 'vapor'
  if (/\b(corte|cortar|pique|picar|fatie|fatiar|rale|ralar|descasque|descascar|faca|fatias finas)/.test(t)) return 'faca'
  if (/(fogo|chama|panela|caramelo|calda|cozinh)/.test(t)) return 'fogo'
  return undefined
}

/** Problemas que impedem salvar (lista vazia = ok). */
export function validarRascunho(r: RascunhoReceita): string[] {
  const erros: string[] = []
  if (r.nome.trim().length < 3) erros.push('Dê um nome à receita.')
  if (r.ingredientes.filter((i) => i.id).length < 2) erros.push('Coloque pelo menos 2 ingredientes.')
  const et = r.etapas.filter((e) => e.texto.trim())
  if (et.length < 3) erros.push('Escreva pelo menos 3 etapas.')
  if (r.etapas.length > 12) erros.push('No máximo 12 etapas.')
  if (r.etapas.some((e) => !e.texto.trim())) erros.push('Tem etapa em branco: preencha ou remova.')
  if (r.etapas.some((e) => !(e.min >= 1 && e.min <= 600))) erros.push('O tempo de cada etapa vai de 1 a 600 minutos.')
  return erros
}
/** Etapas que parecem perigosas mas não foram marcadas (aviso, não impede salvar). */
export function etapasSemMarca(r: RascunhoReceita): number[] {
  return r.etapas.map((e, i) => (!e.perigo && sugerirPerigo(e.texto) ? i : -1)).filter((i) => i >= 0)
}

export function montarReceita(r: RascunhoReceita, id: string): Receita {
  const etapas: Etapa[] = r.etapas.filter((e) => e.texto.trim()).map((e) => (e.perigo ? { texto: e.texto.trim(), min: Math.round(e.min), perigo: e.perigo } : { texto: e.texto.trim(), min: Math.round(e.min) }))
  return {
    id, nome: r.nome.trim(), nivel: r.nivel, rendimento: r.rendimento.trim() || 'a gosto',
    minutos: etapas.reduce((t, e) => t + e.min, 0),
    ingredientes: r.ingredientes.filter((i) => i.id).map((i) => (POR_ID[i.id] ? { id: i.id, qtd: i.qtd.trim() || 'a gosto', ...(i.opcional ? { opcional: true } : {}) } : { id: i.id, qtd: i.qtd.trim() || 'a gosto', nome: i.nome ?? i.id, ...(i.opcional ? { opcional: true } : {}) })),
    etapas, autoria: r.autoria.trim() || undefined, familia: true,
  }
}
export interface Vovo { receitas: Receita[] }
/** id de ingrediente fora do catálogo (texto livre). */
export const idLivre = (nome: string) => 'x:' + nome.trim().toLowerCase().replace(/[^a-z0-9à-ú]+/g, '-').replace(/^-|-$/g, '')
