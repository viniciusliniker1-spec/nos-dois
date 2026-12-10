export interface GameInfo {
  id: string; name: string; tagline: string; status: 'ativo' | 'em-breve'; path?: string
}
export const GAMES: GameInfo[] = [
  { id: 'narradores', name: 'Dois Narradores', tagline: 'Cada um narra uma frase por vez, escondendo um objetivo secreto. Quem descobre o do outro, ganha.', status: 'ativo', path: '/jogo/narradores' },
  { id: 'detetive', name: 'Detetive da Casa', tagline: 'Todo dia um muda um detalhe da casa e o outro tem até as 22h para achar.', status: 'em-breve' },
  { id: 'leilao', name: 'Leilão de Tarefas', tagline: 'As tarefas da semana vão a leilão em Carinhos: quem topa fazer, enriquece.', status: 'em-breve' },
  { id: 'bolao', name: 'Bolão da Vida', tagline: 'Previsões sobre a semana do casal, com grau de certeza. Quem é o melhor profeta?', status: 'em-breve' },
  { id: 'cozinha', name: 'Cozinha às Cegas', tagline: 'Um tem a receita, o outro tem as mãos, e as regras de conversa são sorteadas.', status: 'em-breve' },
  { id: 'encontro', name: 'Encontro às Cegas Cruzado', tagline: 'Cada um escolhe em segredo metade das regras do encontro; o app monta o roteiro.', status: 'em-breve' },
]
