// Bancos de palavras dos OBJETIVOS gerados (ver generator.ts). Mesma notação de bancos-premissa.ts.
// Todos os objetivos são escritos como instrução para quem joga ("Faça ..."), igual aos curados.
// Regra de gênero: "um personagem", "alguém" e "dois personagens" são masculinos; nada de adjetivo feminino neles.

const m = (...xs: string[]) => xs.map((x) => 'm:' + x)
const f = (...xs: string[]) => xs.map((x) => 'f:' + x)

/** Coisas que se pode devolver, esconder, perder, consertar... (≥ 100) */
export const THINGS_SRC: readonly string[] = [
  ...m('guarda-chuva amarelo', 'bule de porcelana', 'relógio de bolso', 'violão sem cordas', 'chapéu de palha', 'mapa rasgado', 'espelho de mão', 'baú trancado',
    'lampião a querosene', 'binóculo emprestado', 'ventilador de teto', 'cobertor xadrez', 'sino de bronze', 'ioiô vermelho', 'tamanco de madeira', 'saxofone amassado',
    'abajur de bolinhas', 'dicionário velho', 'caderno de receitas', 'telefone de disco', 'rádio de pilha', 'carrinho de mão', 'tapete persa', 'balde furado',
    'pente de osso', 'laço de fita azul', 'bumerangue', 'cofre de porquinho', 'jarro de barro', 'quadro torto', 'lençol bordado', 'regador de lata',
    'telescópio de brinquedo', 'baralho incompleto', 'vaso de samambaia', 'candelabro de prata', 'cachecol listrado', 'chapéu de mágico', 'diário de capa dura', 'globo terrestre',
    'colar de contas', 'cesto de vime', 'pião de madeira', 'envelope lacrado', 'tabuleiro de xadrez', 'sapato de salto', 'casaco de lã', 'livro sem capa',
    'apito de árbitro', 'balão amarelo', 'jornal de ontem', 'estojo de óculos', 'carretel de linha', 'copo de cristal', 'martelo de brinquedo', 'envelope com um bilhete',
    'pacote embrulhado em jornal', 'cartão-postal antigo', 'ventilador portátil', 'microfone de karaokê'),
  ...f('chave enferrujada', 'bicicleta sem freio', 'máquina de escrever', 'mala de couro', 'lanterna sem pilha', 'cadeira de balanço', 'carta sem selo', 'caixa de costura',
    'sombrinha rendada', 'vassoura de palha', 'escada de madeira', 'colher de pau', 'panela de pressão', 'almofada bordada', 'corda de pular', 'fotografia desbotada',
    'garrafa vazia', 'bússola quebrada', 'gaita de boca', 'caixa de música', 'moeda antiga', 'pipa de papel de seda', 'bola de futebol furada', 'pilha de cartas',
    'lupa de aumento', 'toalha de mesa xadrez', 'caneta-tinteiro', 'agenda de capa vermelha', 'bengala de cabo de prata', 'chaleira de ferro', 'mochila de acampamento', 'peruca de carnaval',
    'maleta de ferramentas', 'cesta de piquenique', 'pasta de documentos', 'corneta de plástico', 'tesoura de jardim', 'lata de biscoitos antiga', 'rede de pesca', 'sacola de feira',
    'luva de boxe', 'bolsa de água quente', 'fita cassete', 'bandeira de time', 'cortina de renda', 'lista de compras amassada', 'xícara lascada', 'caixa de sapatos cheia de bilhetes'),
]

export const ANIMALS_SRC: readonly string[] = [
  ...m('bode', 'papagaio', 'jabuti', 'galo', 'pavão', 'porco-espinho', 'cavalo velho', 'jumento', 'coelho', 'porquinho-da-índia', 'cabrito',
    'gato de três patas', 'cachorro vira-lata caramelo', 'pato de borracha vivo', 'peru', 'ganso mal-humorado', 'filhote de coruja', 'camaleão', 'cágado', 'sapo falante', 'burrinho'),
  ...f('tartaruga', 'ovelha', 'galinha d’angola', 'cabra teimosa', 'vaca leiteira', 'cobra de estimação', 'arara', 'lhama', 'andorinha ferida'),
]

export const PLANTS_SRC: readonly string[] = [
  ...f('mangueira', 'roseira', 'samambaia', 'jabuticabeira', 'bananeira', 'goiabeira', 'palmeira pequena', 'orquídea', 'figueira', 'pitangueira'),
  ...m('pé de limão', 'jasmim', 'cacto', 'girassol', 'pé de alecrim', 'ipê amarelo', 'bambuzal', 'pé de pimenta'),
]

export const FOODS_SRC: readonly string[] = [
  ...m('bolo de laranja', 'pão de queijo', 'brigadeiro', 'cuscuz', 'caldo de feijão', 'pastel de feira', 'bolo de fubá', 'arroz-doce', 'pão francês quentinho', 'cachorro-quente',
    'sorvete de manga', 'cafezinho', 'pudim', 'quindim', 'churrasco de domingo', 'prato de macarrão', 'bife acebolado', 'cozido de domingo', 'acarajé', 'pirão'),
  ...f('feijoada', 'sopa de abóbora', 'tapioca', 'coxinha', 'torta de limão', 'pamonha', 'canjica', 'omelete gigante', 'moqueca', 'salada de frutas', 'paçoca', 'pizza de banana', 'panqueca', 'bandeja de empadinhas', 'rabanada', 'sopa de cebola'),
]

export const FIXABLES_SRC: readonly string[] = [
  ...m('relógio de parede', 'rádio velho', 'ventilador', 'chuveiro', 'portão enferrujado', 'violão desafinado', 'abajur', 'varal quebrado', 'telhado de um galinheiro', 'fogão antigo', 'carrinho de feira', 'poste de luz', 'toca-discos', 'barco a remo'),
  ...f('torneira pingando', 'cadeira bamba', 'bicicleta', 'campainha', 'janela emperrada', 'geladeira barulhenta', 'máquina de costura', 'cerca do quintal', 'ponte de madeira', 'lanterna de bicicleta', 'televisão de tubo', 'porta que range'),
]

/** Frases soltas para dizer (com aspas). (≥ 100) */
export const FALAS: readonly string[] = [
  '“com licença”', '“eu avisei”', '“isso nunca esteve aqui”', '“quem mexeu no meu chapéu?”', '“a culpa é do vento”', '“juro que estava aqui agora há pouco”',
  '“não é o que parece”', '“eu sempre quis dizer isso”', '“alguém trouxe guardanapo?”', '“foi sem querer, mas ficou bom”', '“nunca mais volto aqui”', '“isso resolve tudo”',
  '“eu conheço um atalho”', '“é só um minutinho”', '“quem tem fome tem pressa”', '“eu nasci para isso”', '“alguém viu minha sombra?”', '“calma, tudo sob controle”',
  '“isso eu aprendi com a minha avó”', '“só mais uma pergunta”', '“hoje eu acordei diferente”', '“vamos fingir que nada aconteceu”', '“o troco pode ficar”', '“quem diria”',
  '“é uma longa história”', '“depois eu explico”', '“eu tenho um plano”', '“posso levar para viagem?”', '“ninguém me contou nada”', '“esse barulho é normal?”',
  '“eu não esperava por essa”', '“já era hora”', '“aqui é lugar de gente séria”', '“que cheiro bom é esse?”', '“me dá uma mãozinha”', '“tudo vai dar certo”',
  '“não me olhe assim”', '“eu estava só de passagem”', '“o segredo é a paciência”', '“prometo que é a última vez”', '“quem pariu Mateus que o embale”', '“nunca fui tão feliz”',
  '“vamos com calma”', '“eu pago a próxima”', '“isso aqui tem história”', '“me empresta uma caneta?”', '“qual é a graça?”', '“essa eu não vou perder”',
  '“o mundo dá voltas”', '“toda regra tem exceção”', '“eu vi o que vi”', '“não conta pra ninguém”', '“já passei por coisa pior”', '“faz tempo que eu não rio assim”',
  '“alguém aqui sabe assobiar?”', '“quem for pegando um agasalho”', '“tem alguém aí?”', '“acho que perdi o ônibus”', '“o que é que eu estava dizendo?”', '“já deu a minha hora”',
  '“que dia mais comprido”', '“é tudo culpa do relógio”', '“eu sabia que ia chover”', '“tem lugar sobrando aí?”', '“só falta o final”', '“que coisa mais esquisita”',
  '“hoje não é dia de mudança”', '“é sempre assim”', '“deixa que eu levo”', '“a vida é curta, mas o caminho é longo”', '“aqui ninguém dorme”', '“o cheiro vem de lá”',
  '“eu tenho uma ideia ruim”', '“já pensou em ser feliz?”', '“mudei de ideia”', '“nada como um dia depois do outro”', '“foi tudo planejado”', '“isso daqui é de quem?”',
  '“devagar se vai ao longe”', '“me chamaram de louco”', '“acho que foi por aqui”', '“eu juro que não fui eu”', '“só um segundinho”', '“chegou a hora”',
  '“que falta de educação”', '“isso é pra levar a sério”', '“não vale rir”', '“eu preciso de um café”', '“quem muito fala pouco acerta”', '“que sorte a minha”',
  '“sem pressa, a noite é longa”', '“agora não dá”', '“vocês estão me ouvindo?”', '“por que ninguém me avisou?”', '“lembrei de uma coisa”', '“o que não tem remédio remediado está”',
  '“tem mais onde isso saiu”', '“é por minha conta”', '“aqui não é a minha casa”', '“já passou da hora de dormir”', '“meu coração disse que sim”', '“quem avisa amigo é”',
  '“eu sou a favor”', '“que seja eterno enquanto dure”', '“olha só o que eu achei”', '“não era bem assim”',
]

export const NUMS: readonly string[] = ['duas', 'três', 'quatro', 'cinco']

/** Circunstâncias (vão no FIM da frase): só tempo, ocasião e jeito de fazer; nada que possa grudar no objeto. (≥ 60) */
export const MODES: readonly string[] = [
  'no pior momento possível', 'de madrugada', 'na frente de todo mundo', 'durante uma discussão', 'em plena chuva', 'pela segunda vez', 'enquanto alguém dorme',
  'enquanto todos cantam parabéns', 'depois do almoço', 'logo depois de um susto', 'antes do café da manhã', 'no meio de um apagão', 'em pleno domingo', 'de manhãzinha',
  'ao entardecer', 'na última hora', 'a pedido de uma criança', 'a mando de um desconhecido', 'só para provar que consegue', 'só para ver o que acontece',
  'em homenagem a um velho amigo', 'quando ninguém está olhando', 'na hora do aperto', 'debaixo de um sol de rachar', 'no escuro', 'três vezes seguidas',
  'bem na hora do telejornal', 'num dia de muito vento', 'no último minuto', 'num dia de sorte', 'em meio ao burburinho', 'de uma vez por todas', 'só por hoje',
  'a pretexto de uma urgência', 'em câmera lenta', 'no intervalo de uma conversa', 'diante de uma plateia desconfiada', 'em um gesto de gentileza',
  'logo depois de uma gargalhada', 'logo depois de uma boa notícia', 'no meio de uma festa', 'sem olhar para trás', 'sem fazer alarde', 'sem explicar nada a ninguém',
  'sem pressa nenhuma', 'sem nenhum motivo aparente', 'como quem não quer nada', 'com muita pressa', 'com toda a calma do mundo', 'ainda hoje', 'antes do pôr do sol',
  'na hora do almoço', 'na véspera de um feriado', 'num domingo de preguiça', 'na segunda-feira de manhã', 'depois de muito pensar', 'a pedido de um velho amigo',
  'num momento de distração', 'em meio a uma chuva de confete', 'bem na hora do cafezinho', 'debaixo de uma árvore', 'na beira da estrada', 'no meio da rua',
  'de manhã bem cedo', 'à luz de velas', 'ao som de um acordeão', 'ao som de uma música antiga', 'durante um cochilo', 'durante o intervalo', 'durante o noticiário',
  'durante um jogo de truco', 'durante um temporal', 'sob a luz da lua', 'a contragosto', 'na surdina', 'às escondidas',
]

/** Jeito da pessoa (vai ENTRE VÍRGULAS logo depois de "alguém"/"um personagem"; sempre no masculino). (≥ 40) */
export const MODES_PESSOA: readonly string[] = [
  'de olhos fechados', 'de pijama', 'de sapato trocado', 'de chinelo', 'de chapéu na cabeça', 'com a boca cheia', 'com uma colher na mão', 'com a chave na mão',
  'com as mãos ocupadas', 'de braços cruzados', 'dando risada', 'chorando de rir', 'com cara de paisagem', 'pensando em outra coisa', 'com o coração na mão',
  'com um sorriso enorme', 'com a roupa do avesso', 'tropeçando nas próprias palavras', 'cercado de curiosos', 'cheio de dúvidas', 'ainda meio dormindo',
  'com medo de ser descoberto', 'com a maior cara de pau', 'com pose de quem entende do assunto', 'sem querer', 'de propósito', 'sem ninguém perceber',
  'sem saber por quê', 'sem pedir licença', 'com o maior orgulho', 'com ar de mistério', 'de cabeça erguida', 'morrendo de vergonha', 'rindo sozinho', 'assobiando',
  'suando frio', 'com a voz tremendo', 'num ataque de coragem', 'com as mãos nos bolsos', 'de cara lavada', 'com um guarda-chuva debaixo do braço', 'de óculos escuros',
  'de botas de chuva', 'com uma flor na lapela',
]

/** Finais: já trazem a preposição. Servem depois de "terminar", "acabar", "chegar ao fim" . (≥ 100) */
export const ENDS: readonly string[] = [
  'em Paris', 'numa feira de Caruaru', 'no alto de uma torre de sino', 'debaixo de uma mangueira', 'na porta de um cinema fechado', 'dentro de um ônibus parado',
  'a bordo de um barco a remo', 'à beira de um rio calmo', 'no telhado de um sobrado', 'com todo mundo dançando forró', 'com um abraço entre desconhecidos',
  'com um brinde coletivo', 'ao nascer do sol', 'no meio da madrugada', 'numa segunda-feira de manhã', 'na noite de Réveillon', 'logo depois do almoço de domingo',
  'em Lisboa', 'em Ouro Preto', 'num trem noturno', 'num balão que sobe devagar', 'no porão de uma biblioteca', 'no meio de um campo de girassóis', 'numa ilha deserta',
  'com um bolo no centro da mesa', 'com uma chuva de verão', 'com um coro de pássaros', 'com todos rindo de si mesmos', 'com uma salva de palmas', 'com o último ônibus indo embora',
  'num barco que atravessa a baía', 'numa festa de aniversário surpresa', 'num elevador que não para', 'numa estação de trem vazia', 'no meio de uma ponte', 'ao pé de uma montanha',
  'numa pousada à beira-mar', 'no quintal da casa da avó', 'na praça da matriz', 'num cinema de bairro', 'na cozinha de um restaurante', 'no último andar de um prédio',
  'no fundo de um poço de desejos', 'em Recife', 'em Belém', 'em Florianópolis', 'em Tóquio', 'em Buenos Aires', 'em Marrakech', 'em Veneza',
  'numa vila de pescadores', 'num trem que nunca chega', 'numa sala de espera lotada', 'numa lanchonete de beira de estrada', 'num campo de futebol de várzea',
  'num carrossel que não para', 'numa varanda iluminada', 'no meio de uma tempestade', 'num dia de sol a pino', 'numa tarde de ventania', 'numa manhã de nevoeiro',
  'com todos de mãos dadas', 'com uma canção de ninar', 'com os personagens trocando de lugar', 'com um segredo contado em voz alta', 'com uma promessa feita ao vento',
  'com um pedido de desculpas', 'com uma gargalhada geral', 'com uma carta lida em voz alta', 'com todos de volta ao ponto de partida', 'com uma mesa posta para dez pessoas',
  'com a cidade inteira acordando', 'com um relógio parando de funcionar', 'com uma porta se fechando devagar', 'com uma janela aberta para o mar', 'com um final feliz que ninguém esperava',
  'com todo mundo de pijama', 'com um coro de crianças', 'com um fogo de artifício atrasado', 'com uma reconciliação inesperada', 'com um beijo na testa de alguém',
  'com uma festa improvisada', 'depois de uma partida de truco', 'depois de uma noite sem dormir', 'depois de um longo silêncio', 'antes do primeiro café do dia',
  'no meio de um jantar de família', 'no intervalo de uma novela', 'na hora do pôr do sol', 'no momento em que a luz volta', 'no exato minuto em que o relógio da praça bate meia-noite',
  'num domingo de chuva fina', 'na sacada de um sobrado antigo', 'na ponta de um cais', 'no meio de uma plantação de café', 'ao lado de uma fogueira',
  'junto a um velho relógio de parede', 'na janela de um quarto alugado', 'na calçada de uma rua sem nome',
]

// Verbos por grupo de objeto. 'verbo>preposição' quando pedem um destinatário.
export const V_TRANSFER: readonly string[] = [
  'devolver>para', 'entregar>a', 'emprestar>para', 'doar>para', 'vender>para', 'mostrar>para', 'esconder>de', 'dar de presente>para',
  'deixar de herança>para', 'oferecer>a', 'confiar>a', 'enviar pelo correio>para', 'trocar>com', 'apresentar>a', 'pedir de volta>a', 'mandar de presente>para',
]
export const V_ANIMAL: readonly string[] = [
  'adotar', 'resgatar', 'batizar', 'esconder', 'alimentar', 'dar banho em', 'ensinar um truque a', 'pedir desculpas a', 'cantar para', 'contar um segredo a', 'pedir conselhos a', 'agradecer a',
]
export const V_PLANT: readonly string[] = ['plantar', 'regar', 'podar', 'abraçar', 'dar nome a', 'cantar para', 'pedir desculpas a', 'agradecer a']
export const V_FOOD: readonly string[] = ['cozinhar', 'servir', 'provar', 'dividir', 'pedir', 'esconder', 'devorar', 'assar', 'queimar', 'cheirar', 'comprar']
export const V_FIX: readonly string[] = ['consertar', 'desmontar', 'pintar', 'lavar', 'polir', 'desenferrujar', 'arrumar', 'dar um jeito em', 'enfeitar']
export const V_PERSON: readonly string[] = [
  'convidar', 'reconhecer', 'agradecer a', 'pedir desculpas a', 'dar um apelido a', 'escrever uma carta para', 'pedir um favor a', 'contar um segredo a',
  'esperar por', 'salvar', 'abraçar', 'procurar', 'encontrar', 'ouvir', 'perdoar', 'desafiar', 'elogiar', 'emprestar dinheiro a', 'chamar', 'imitar', 'homenagear',
]
export const V_THING: readonly string[] = ['achar', 'perder', 'receber', 'esquecer', 'mencionar', 'procurar', 'ganhar', 'encontrar', 'guardar', 'cobiçar', 'inventar uma história sobre', 'comprar', 'vender', 'perguntar sobre']
export const V_SPEAK: readonly string[] = ['gritar', 'sussurrar', 'murmurar', 'cantarolar', 'declarar', 'anunciar', 'soltar', 'ensaiar', 'recitar', 'bradar', 'balbuciar', 'proclamar']

/** Ações para "Faça um personagem ..." (aceitam um modo no fim). (≥ 60) */
export const T_ACTION: readonly string[] = [
  'aprender a tocar um instrumento', 'cantar uma música', 'pedir um favor a um estranho', 'jurar nunca mais comer queijo', 'fingir que sabe nadar', 'escrever uma carta e nunca enviar',
  'dançar tango', 'contar uma mentira bem pequena', 'perder o chapéu', 'dar uma gargalhada', 'sair correndo', 'trocar de nome', 'começar um diário', 'mudar de cidade',
  'pedir demissão', 'organizar uma festa surpresa', 'pedir desculpas por algo que não fez', 'guardar um segredo', 'confundir sal com açúcar', 'cozinhar para vinte pessoas',
  'subir em uma árvore', 'cair num lago de roupa e tudo', 'escalar uma pedra de chinelo', 'abrir uma loja de coisas azuis', 'ensinar um truque a um animal',
  'pegar o ônibus errado', 'emprestar um casaco que nunca mais volta', 'fazer um pedido a uma moeda antiga', 'atravessar uma ponte balançando', 'plantar uma árvore',
  'entregar uma encomenda para a pessoa errada', 'descobrir um mapa no bolso do casaco', 'comprar um bilhete de loteria', 'tirar uma foto de si mesmo', 'cantar parabéns para um desconhecido',
  'perder a voz', 'ganhar uma aposta', 'consertar um relógio', 'trocar de lugar com um amigo', 'ler um bilhete em voz alta', 'escrever um poema', 'inventar uma palavra nova',
  'pegar carona num caminhão', 'aprender um truque de mágica', 'atrasar o relógio de propósito', 'pedir um conselho a um espantalho', 'fazer uma promessa e cumprir', 'devolver uma moeda a quem a perdeu',
  'discutir com o próprio reflexo', 'esquecer o que ia dizer', 'abrir uma janela que estava emperrada', 'dar uma carona a um desconhecido', 'inaugurar uma ponte', 'cuidar de uma planta de um vizinho',
  'resolver um enigma', 'aceitar um convite estranho', 'emprestar o guarda-chuva a alguém', 'abraçar um desconhecido', 'convidar toda a vizinhança para jantar', 'pedir o bis num show de rua',
  'invadir uma festa por engano', 'oferecer ajuda a quem não pediu', 'dar um nome a uma nuvem', 'acordar a cidade com um assobio',
]
/** Estados e acontecimentos para "Faça um personagem ..." (sem modo; adjetivos sempre no masculino). (≥ 60) */
export const T_STATE: readonly string[] = [
  'ter medo de pombos', 'ser confundido com uma pessoa famosa', 'acordar sem lembrar de nada do dia anterior', 'descobrir que tem um irmão gêmeo', 'descobrir um talento escondido para a pintura',
  'herdar uma sorveteria', 'ficar famoso por causa de uma sopa', 'ter um sonho esquisito', 'receber um presente que não era para ele', 'ficar preso do lado de fora de casa',
  'ganhar um concurso sem querer', 'ganhar um apelido novo', 'descobrir que é herdeiro de um castelo', 'ser convidado para uma festa que não existe', 'ficar sem voz no pior momento',
  'ganhar uma viagem de balão', 'descobrir um tesouro e devolver', 'ter o chapéu mais ridículo da cidade', 'perder a memória do próprio nome', 'achar uma moeda antiga e fazer um pedido',
  'encontrar um velho amigo de infância', 'ser acordado por um galo que não é o dele', 'perder o último ônibus', 'ficar sem bateria no celular', 'dizer a palavra errada na hora errada',
  'ser tomado por um riso que não passa', 'ouvir seu nome vindo do rádio', 'descobrir que seu vizinho é um dragão disfarçado', 'achar uma chave que não abre nenhuma porta', 'ser perseguido por um gato curioso',
  'virar o assunto da vizinhança', 'ficar com a pessoa errada na foto do grupo', 'aprender um idioma em uma noite', 'ser eleito síndico à revelia', 'descobrir que tem um dom para o canto',
  'passar o dia inteiro de ponta-cabeça', 'ver uma estrela cadente em plena luz do dia', 'perder um sapato no meio da rua', 'receber uma carta de um velho amor', 'ganhar uma ovelha de presente',
  'ficar o dia inteiro com uma música na cabeça', 'achar uma fotografia de quando era criança', 'ser chamado para dar um discurso', 'acordar com outra voz', 'descobrir que a sua sombra tem vontade própria',
  'ficar preso numa fila que não anda', 'descobrir o que sempre quis esquecer', 'ficar sem ar de tanto rir', 'virar o assunto da cidade por causa de um bolo', 'ser tratado como rei por engano',
  'encontrar o dono de uma carta antiga', 'passar uma noite em claro por causa de uma ideia', 'ser deixado para trás pelo grupo', 'perder a hora da própria festa', 'ver um fantasma e não se assustar',
  'ser tomado por um sono repentino', 'descobrir o endereço do arco-íris', 'ficar de mal com o próprio nome', 'achar o que procurava no último lugar possível', 'ter um dia de sorte absurdo',
  'descobrir que sabe fazer mágica', 'dividir o guarda-chuva com quem menos esperava', 'ser reconhecido na rua por alguém que nunca viu',
]
