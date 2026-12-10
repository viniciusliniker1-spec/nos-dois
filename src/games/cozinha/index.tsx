import { useMemo } from 'react'
import { useApp } from '../../platform/store'
import { useGameState } from '../../lib/hooks'
import Cozinha from './Cozinha'
import { candidatas, etapaAtual, totalEtapas } from './engine'
import type { Sessao } from './engine'
import type { Master } from './master'
import { RECEITAS } from './receitas'
import type { Vovo } from './vovo'
import type { HomeStatus } from '../meta'

export default Cozinha

/** Linha de status do Início: o que está acontecendo na cozinha, ou quantas receitas cabem na geladeira. */
export function useHomeStatus(): HomeStatus | null {
  const { me, partner, settings } = useApp()
  const ses = useGameState<Sessao>('cozinha', 'ativa').state
  const mas = useGameState<Master>('cozinha', 'master').state
  const vv = useGameState<Vovo>('cozinha', 'vovo').state
  const geladeira = settings.fridge
  const receitas = vv?.receitas
  const possiveis = useMemo(() => candidatas([...RECEITAS, ...(receitas ?? [])], geladeira).length, [geladeira, receitas])
  if (!me || !partner) return null
  const pn = partner.nickname
  const s = ses && ses.fase !== 'ocioso' ? ses : null
  if (s) {
    const souChef = s.chef === me.id
    const papel = souChef ? 'Chef' : 'Cozinheiro'
    const outroNome = s.names[souChef ? s.cozinheiro : s.chef] ?? pn
    if (s.fase === 'preparo') return souChef ? { text: 'Receita sorteada. Separe tudo e comece quando quiser', action: true } : { text: `Você é o Cozinheiro. Esperando ${outroNome} começar`, action: false }
    if (s.fase === 'cozinhando') {
      if (s.carta) return { text: 'Carta de evento na mesa', action: true }
      const n = `etapa ${s.etapa + 1} de ${totalEtapas(s)}`
      const perigo = etapaAtual(s)?.perigo
      return { text: `Cozinhando: você é o ${papel}, ${n}${perigo ? ', com atenção' : ''}`, action: true }
    }
    if (s.fase === 'foto') return { text: 'Prato pronto. Falta a foto', action: true }
    if (s.fase === 'notas') return s.notas[me.id] ? { text: `Esperando ${pn} dar as notas` } : { text: 'Dê as suas notas ao prato', action: true }
    if (s.fase === 'fim') return { text: `Prato servido: +${s.carinhos ?? 0} Carinhos para cada um` }
  }
  const m = mas && mas.fase !== 'ocioso' && mas.lados[me.id] ? mas : null
  if (m) {
    if (m.fase === 'preparo') return m.prontos[me.id] ? { text: `MasterChef: esperando ${pn} ficar pronto` } : { text: 'MasterChef: separe os ingredientes e avise que está pronto', action: true }
    if (m.fase === 'cozinhando') { const l = m.lados[me.id]; return l.pronto ? { text: `MasterChef: esperando ${pn} terminar` } : { text: `MasterChef: etapa ${l.etapa + 1} de ${l.receita.etapas.length}`, action: true } }
    if (m.fase === 'notas') return m.notas[me.id] ? { text: `MasterChef: esperando as notas de ${pn}` } : { text: `MasterChef: dê as notas ao prato de ${pn}`, action: true }
    if (m.fase === 'fim') return { text: m.resultado?.vencedor ? `MasterChef: ${m.names[m.resultado.vencedor]} venceu` : 'MasterChef: empate' }
  }
  if (geladeira.length === 0) return { text: 'Marque o que tem na geladeira para sortear uma receita' }
  return { text: possiveis > 0 ? `Dá para cozinhar ${possiveis} ${possiveis === 1 ? 'receita' : 'receitas'} com a sua geladeira` : 'Faltam itens na geladeira para sortear' }
}
