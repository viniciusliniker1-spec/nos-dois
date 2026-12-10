import type { GameId } from '../sync'

// Um ícone simples, desenhado à mão (traço), por jogo. Nada de emoji.
const PATHS: Record<GameId, JSX.Element> = {
  narradores: <path d="M4.500 4.500h9a1.500 1.500 0 0 1 1.500 1.500v5a1.500 1.500 0 0 1-1.500 1.500H9.500L6 15.500v-3H4.500A1.500 1.500 0 0 1 3 11V6a1.500 1.500 0 0 1 1.500-1.500zM16.500 9.500h3a1.500 1.500 0 0 1 1.500 1.500v5a1.500 1.500 0 0 1-1.500 1.500H18v3l-3.500-3H10a1.500 1.500 0 0 1-1.500-1.500V14.500M6.500 8.200h5" />,
  detetive: <path d="M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300 20.500 20.500M7.700 12v-2.200L10.500 7.500l2.800 2.300V12z" />,
  leilao: <path d="m13.500 4.500 4 4M9.500 8.500l4 4M7.500 6.500l5-4.500 4.500 4.500-5 4.500zM10.500 11.500 4 18M3 21h9" />,
  bolao: <path d="M12 3.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zM8 21h8M9.500 18.500 8.500 21M14.500 18.500l1 2.500M8.800 10.500A3.700 3.700 0 0 1 11 8" />,
  cozinha: <path d="M7 14.500v5.500h10v-5.500M7 14.500a3.800 3.800 0 0 1-.8-7.400 4.200 4.200 0 0 1 7.800-1.400 3.800 3.800 0 0 1 2.800 7.200v1.600M7 17.500h10" />,
  encontro: <path d="M3.500 6.500h17v11h-17zM3.800 7l8.200 6 8.200-6M12 17.500c-2.200-1.500-3.200-2.700-3.200-3.900 0-.9.700-1.600 1.500-1.600.7 0 1.300.4 1.700 1 .4-.6 1-1 1.700-1 .8 0 1.500.7 1.500 1.600 0 1.200-1 2.400-3.200 3.900z" />,
}
export function GameIcon({ id, className = 'h-7 w-7' }: { id: GameId; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>{PATHS[id]}</svg>
}
