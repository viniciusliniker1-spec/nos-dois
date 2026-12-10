// Teclado de emojis de cozinha do Chef (regra "Só emojis"). Emojis só aqui: o resto do app não usa.
export interface GrupoEmoji { nome: string; itens: string[] }
export const GRUPOS_EMOJI: GrupoEmoji[] = [
  { nome: 'Ingredientes', itens: ['🥚', '🥛', '🧈', '🧀', '🍅', '🧅', '🧄', '🥔', '🥕', '🌶️', '🥬', '🥦', '🍄', '🌽', '🥩', '🍗', '🥓', '🐟', '🦐', '🍚', '🍝', '🍞', '🧂', '🍋', '🍌', '🍎', '🥑', '🍫', '🍯', '🥥'] },
  { nome: 'Utensílios', itens: ['🔪', '🥄', '🍴', '🍳', '🥣', '🍲', '🥘', '🫖', '🥫', '🧊', '🧤', '🧽'] },
  { nome: 'Ações', itens: ['🔥', '❄️', '⏱️', '⏳', '🔄', '♨️', '💧', '✂️', '👏', '🤏', '✋', '👌'] },
  { nome: 'Direções', itens: ['➡️', '⬅️', '⬆️', '⬇️', '➕', '➖', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'] },
  { nome: 'Respostas', itens: ['✅', '❌', '👍', '👎', '⚠️', '❓', '😋', '😬', '🤢', '😂'] },
]
export const EMOJIS_MAX = 14
