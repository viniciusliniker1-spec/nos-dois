// Constantes do Detetive da Casa. Os horários valem no fuso do casal (settings.timezone).
export const HORA_ARMAR = '20:00'      // o Culpado tem até aqui para armar o mistério
export const HORA_PALPITE = '22:00'    // o Detetive tem até aqui; às 22h revela sozinho
export const HORA_ARMAR_TXT = '20h'
export const HORA_PALPITE_TXT = '22h'
/** Depois de um "não acertou", o Detetive tem este tempo para tocar "Discordo". Passou, vale o veredito. */
export const JANELA_CONTESTAR_MS = 12 * 3600_000
export const PONTOS_CULPADO = 2
export const MAX_PISTAS = 3
export const GAME = 'detetive' as const
export const ACCENT = '#8fbfae'
