// Gera uma amostra dos enunciados do Dois Narradores para LEITURA e revisão de qualidade.
// Uso: npm run amostra            (300 amostras: 150 pontos de partida + 150 objetivos)
//      npm run amostra -- 40 7    (40 de cada, semente 7)
import {
  BANK_SIZES, VERB_COUNT, countGoals, countGoalsByFamily, countPremises, drawGoalPair, drawPremise, goalTemplateCount, premiseTemplateCount,
} from '../src/games/narradores/generator.ts'

const n = Number(process.argv[2] || 150)
let x = Number(process.argv[3] || 12345)
const rng = () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296)

console.log(`Moldes: ${premiseTemplateCount()} de ponto de partida, ${goalTemplateCount()} de objetivo. Verbos: ${VERB_COUNT}.`)
console.log('Bancos:', JSON.stringify(BANK_SIZES))
console.log(`Pontos de partida distintos: ${countPremises().toLocaleString('pt-BR')}`)
console.log(`Objetivos distintos: ${countGoals().toLocaleString('pt-BR')}`, JSON.stringify(countGoalsByFamily()))
console.log(`\n=== ${n} PONTOS DE PARTIDA (só gerados) ===`)
for (let i = 1; i <= n; i++) console.log(String(i).padStart(3) + '. ' + drawPremise(rng, { curatedShare: 0 }).text)
console.log(`\n=== ${n} OBJETIVOS (só gerados) ===`)
for (let i = 1; i <= n / 2; i++) { const [a, b] = drawGoalPair(rng, { curatedShare: 0 }); console.log(String(2 * i - 1).padStart(3) + '. [' + a.family + '] ' + a.text); console.log(String(2 * i).padStart(3) + '. [' + b.family + '] ' + b.text) }
