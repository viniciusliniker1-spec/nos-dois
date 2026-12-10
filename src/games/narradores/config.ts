// Constantes do jogo "Dois Narradores" — fáceis de ajustar.
export const TURN_SECONDS = 40          // tempo de cada frase
export const REROLLS_MAX = 2            // quantas vezes a dupla pode trocar o ponto de partida (antes de os dois estarem prontos)
export const MAX_SENTENCES = 16         // fim da história (turnos pulados contam como frase)
export const ACCUSE_EVERY = 4           // máx. 1 acusação por pessoa a cada 4 frases
export const CLAIM_EVERY = 4            // após um "cumpri" negado, só pode tentar de novo depois de 4 frases
export const DECOYS = 3                 // iscas na lista de acusação (+1 objetivo real = 4 opções)
export const TIMEOUT_GRACE_SECONDS = 6  // se o falante sumiu, o outro aparelho pode forçar o fim do turno

// Carinhos (moeda do casal)
export const CARINHOS = {
  participar: 5,   // quem joga até o fim (cada um)
  vencer: 10,      // bônus de quem vence (por acusação certa ou objetivo cumprido), somado ao de participar
  empate: 8,       // empate em 16 frases sem vencedor (cada um, no lugar do de participar)
}
