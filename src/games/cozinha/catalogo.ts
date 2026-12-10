// Catálogo de ingredientes da Cozinha às Cegas: ids canônicos usados pelas receitas e pela geladeira do casal.
export type Cat = 'frutas-legumes' | 'verduras-ervas' | 'carnes-ovos' | 'laticinios' | 'graos-massas' | 'despensa' | 'doces' | 'padaria' | 'temperos'

export interface Ingrediente { id: string; nome: string; cat: Cat }

export const CATEGORIAS: { id: Cat; nome: string }[] = [
  { id: 'frutas-legumes', nome: 'Frutas e legumes' },
  { id: 'verduras-ervas', nome: 'Verduras e ervas' },
  { id: 'carnes-ovos', nome: 'Carnes, peixes e ovos' },
  { id: 'laticinios', nome: 'Laticínios' },
  { id: 'graos-massas', nome: 'Grãos, massas e farinhas' },
  { id: 'despensa', nome: 'Despensa (óleos, molhos e enlatados)' },
  { id: 'doces', nome: 'Doces e confeitaria' },
  { id: 'padaria', nome: 'Padaria' },
  { id: 'temperos', nome: 'Temperos' },
]

const I = (cat: Cat, itens: [string, string][]): Ingrediente[] => itens.map(([id, nome]) => ({ id, nome, cat }))

export const INGREDIENTES: Ingrediente[] = [
  ...I('frutas-legumes', [
    ['cebola', 'Cebola'], ['alho', 'Alho'], ['tomate', 'Tomate'], ['batata', 'Batata'], ['batata-doce', 'Batata-doce'],
    ['cenoura', 'Cenoura'], ['abobrinha', 'Abobrinha'], ['pimentao', 'Pimentão'], ['abobora', 'Abóbora'], ['mandioca', 'Mandioca'],
    ['chuchu', 'Chuchu'], ['pepino', 'Pepino'], ['gengibre', 'Gengibre'], ['banana', 'Banana'], ['maca', 'Maçã'],
    ['laranja', 'Laranja'], ['limao', 'Limão'], ['abacate', 'Abacate'], ['maracuja', 'Maracujá'], ['quiabo', 'Quiabo'],
  ]),
  ...I('verduras-ervas', [
    ['alface', 'Alface'], ['couve', 'Couve'], ['brocolis', 'Brócolis'], ['espinafre', 'Espinafre'], ['repolho', 'Repolho'],
    ['salsinha', 'Salsinha'], ['cebolinha', 'Cebolinha'], ['coentro', 'Coentro'], ['manjericao', 'Manjericão'], ['alecrim', 'Alecrim'],
  ]),
  ...I('carnes-ovos', [
    ['ovo', 'Ovos'], ['frango-peito', 'Peito de frango'], ['frango-sobrecoxa', 'Sobrecoxa de frango'], ['carne-moida', 'Carne moída'],
    ['bife', 'Bife (contrafilé ou alcatra)'], ['linguica-calabresa', 'Linguiça calabresa'], ['bacon', 'Bacon'], ['presunto', 'Presunto'],
    ['file-tilapia', 'Filé de tilápia'], ['camarao', 'Camarão limpo'], ['atum-lata', 'Atum em lata'], ['sardinha-lata', 'Sardinha em lata'],
  ]),
  ...I('laticinios', [
    ['leite', 'Leite'], ['manteiga', 'Manteiga'], ['queijo-mussarela', 'Queijo mussarela'], ['queijo-parmesao', 'Queijo parmesão ralado'],
    ['queijo-minas', 'Queijo minas'], ['requeijao', 'Requeijão'], ['creme-de-leite', 'Creme de leite'], ['leite-condensado', 'Leite condensado'],
    ['iogurte-natural', 'Iogurte natural'],
  ]),
  ...I('graos-massas', [
    ['arroz', 'Arroz'], ['arroz-arboreo', 'Arroz arbóreo'], ['feijao-carioca', 'Feijão carioca'], ['feijao-preto', 'Feijão preto'],
    ['espaguete', 'Espaguete'], ['massa-lasanha', 'Massa de lasanha'], ['farinha-trigo', 'Farinha de trigo'], ['farinha-mandioca', 'Farinha de mandioca'],
    ['fuba', 'Fubá'], ['flocao-milho', 'Flocão de milho'], ['goma-tapioca', 'Goma de tapioca'], ['aveia', 'Aveia em flocos'],
    ['amido-milho', 'Amido de milho'], ['farinha-rosca', 'Farinha de rosca'],
  ]),
  ...I('despensa', [
    ['oleo', 'Óleo de cozinha'], ['azeite', 'Azeite'], ['vinagre', 'Vinagre'], ['molho-tomate', 'Molho de tomate'], ['extrato-tomate', 'Extrato de tomate'],
    ['milho-lata', 'Milho em lata'], ['ervilha-lata', 'Ervilha em lata'], ['champignon-lata', 'Champignon em conserva'], ['molho-shoyu', 'Molho shoyu'],
    ['mostarda', 'Mostarda'], ['ketchup', 'Ketchup'], ['maionese', 'Maionese'], ['leite-coco', 'Leite de coco'], ['caldo-galinha', 'Caldo de galinha (tablete)'],
  ]),
  ...I('doces', [
    ['acucar', 'Açúcar'], ['acucar-mascavo', 'Açúcar mascavo'], ['chocolate-po', 'Chocolate em pó'], ['chocolate-meio-amargo', 'Chocolate meio amargo'],
    ['coco-ralado', 'Coco ralado'], ['fermento-quimico', 'Fermento em pó'], ['fermento-biologico', 'Fermento biológico seco'], ['mel', 'Mel'],
    ['essencia-baunilha', 'Essência de baunilha'],
  ]),
  ...I('padaria', [['pao-forma', 'Pão de forma'], ['pao-frances', 'Pão francês']]),
  ...I('temperos', [
    ['sal', 'Sal'], ['pimenta-do-reino', 'Pimenta-do-reino'], ['oregano', 'Orégano'], ['louro', 'Folhas de louro'], ['paprica', 'Páprica'],
    ['cominho', 'Cominho'], ['pimenta-calabresa', 'Pimenta calabresa'], ['noz-moscada', 'Noz-moscada'], ['canela', 'Canela em pó'], ['acafrao', 'Açafrão-da-terra'],
  ]),
]

export const POR_ID: Record<string, Ingrediente> = Object.fromEntries(INGREDIENTES.map((i) => [i.id, i]))
export const nomeIng = (id: string, fallback?: string) => POR_ID[id]?.nome ?? fallback ?? id

/** Itens que quase toda casa brasileira tem: atalho para quem não quer marcar um por um. */
export const BASICO_CASA = [
  'cebola', 'alho', 'tomate', 'batata', 'limao', 'ovo', 'leite', 'manteiga', 'queijo-mussarela', 'arroz', 'feijao-carioca', 'espaguete',
  'farinha-trigo', 'acucar', 'sal', 'oleo', 'azeite', 'vinagre', 'molho-tomate', 'pao-forma', 'pimenta-do-reino', 'oregano', 'louro', 'cebolinha', 'salsinha',
]
