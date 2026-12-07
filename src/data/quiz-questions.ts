// quiz-questions.ts — Diagnóstico da Imigração
// Fluxo mapeado a partir do export MindMeister — Doutor Imigração / Diagnóstico da Imigração
//
// Importado também pelo Deno (testes de paridade em supabase/functions/_shared):
// só imports relativos com extensão `.ts` e sem dependências npm.

import {
  categoryForPercentage,
  getCategoryPresentation,
  type ScoreCategory,
} from '../lib/category.ts'

export type { ScoreCategory } from '../lib/category.ts'

export type FieldType = 'radio' | 'multiselect' | 'select' | 'number' | 'text'

export interface QuizOption {
  key: string
  label: string
  labelEn?: string
  score: number
  isEliminatory?: boolean
  aiNote?: string // instrução para a IA ao gerar o relatório
  /**
   * Opção exclusiva de múltipla escolha (ex.: "Nenhuma destas situações"):
   * marcá-la desmarca as outras, e marcar outra a desmarca (DI-075). As linhas
   * do banco não têm esse campo: vale também pela chave (ver isExclusiveOption).
   */
  isExclusive?: boolean
}

/**
 * Chave da opção "Nenhuma destas situações" de caso_tipo (DI-075). Leva à
 * análise personalizada em suggestVisas e não soma pontos.
 */
export const NONE_OPTION_KEY = 'nenhum'

/** true para a opção exclusiva da múltipla escolha (campo ou chave 'nenhum'). */
export function isExclusiveOption(option: Pick<QuizOption, 'key' | 'isExclusive'>): boolean {
  return option.isExclusive === true || option.key === NONE_OPTION_KEY
}

/**
 * Próxima seleção de uma múltipla escolha ao tocar em `key` (DI-075):
 * - opção exclusiva: fica sozinha (ou desmarca, se já estava marcada);
 * - outra opção: alterna a marcação e tira a exclusiva, se houver.
 * Mantém a ordem em que as opções foram marcadas.
 */
export function toggleMultiAnswer(
  options: ReadonlyArray<Pick<QuizOption, 'key' | 'isExclusive'>>,
  selected: readonly string[],
  key: string,
): string[] {
  const option = options.find((o) => o.key === key)
  if (option && isExclusiveOption(option)) {
    return selected.includes(key) ? [] : [key]
  }
  const exclusive = new Set(options.filter(isExclusiveOption).map((o) => o.key))
  const kept = selected.filter((k) => !exclusive.has(k))
  return kept.includes(key) ? kept.filter((k) => k !== key) : [...kept, key]
}

// Condição de exibição condicional
export interface ShowIfCondition {
  questionKey: string
  answerKey?: string | string[]  // resposta igual a / dentro de
  answerContains?: string         // para multi-select: resposta CSV contém este valor
}

export type ShowIfRule =
  | ShowIfCondition
  | { any: ShowIfCondition[] }  // pelo menos uma condição verdadeira
  | { all: ShowIfCondition[] }  // todas as condições verdadeiras

export interface QuizQuestion {
  key: string
  themeCode: string
  themeName: string
  themeColor: string
  themeIcon?: string
  fieldType: FieldType
  text: string
  textEn?: string
  helpText?: string
  options?: QuizOption[]
  min?: number
  max?: number
  placeholder?: string
  isRequired: boolean
  showIf?: ShowIfRule
  /**
   * true quando a condição gravada no banco estava incompleta e foi trocada
   * pela regra padrão deste arquivo (ver src/lib/quiz-conditions.ts).
   */
  showIfRepaired?: boolean
}

export const QUIZ_THEMES = [
  { code: 'processo',     name: 'Tipo de processo',  color: '#3b62f6' },
  { code: 'selecao',      name: 'Seleção de caso',   color: '#6366f1' },
  { code: 'descendencia', name: 'Descendência',       color: '#8b5cf6' },
  { code: 'matrimonio',   name: 'Matrimônio',         color: '#f59e0b' },
  { code: 'nascimento',   name: 'Nascimento',         color: '#10b981' },
  { code: 'residencia',   name: 'Residência',         color: '#ef4444' },
  { code: 'ex_colonias',  name: 'Ex-colônias',        color: '#06b6d4' },
] as const

export const QUIZ_QUESTIONS: QuizQuestion[] = [

  // ─── P0 — ROTEAMENTO ─────────────────────────────────────────────────────
  {
    key: 'processo_tipo',
    themeCode: 'processo',
    themeName: 'Tipo de processo',
    themeColor: '#3b62f6',
    fieldType: 'radio',
    text: 'Qual é o seu objetivo principal?',
    isRequired: true,
    options: [
      { key: 'nacionalidade',  label: 'Quero obter a nacionalidade portuguesa',                         score: 0 },
      { key: 'visto',          label: 'Quero obter um visto para morar ou trabalhar em Portugal',       score: 0 },
      { key: 'regularizacao',  label: 'Já estou em Portugal e quero regularizar minha situação',        score: 0 },
      { key: 'nao_sei',        label: 'Não sei por onde começar',                                       score: 0 },
    ],
  },

  // ─── P1 — SELEÇÃO DE CASO (multi-select) ─────────────────────────────────
  {
    key: 'caso_tipo',
    themeCode: 'selecao',
    themeName: 'Seleção de caso',
    themeColor: '#6366f1',
    fieldType: 'multiselect',
    text: 'Quais destas situações se aplicam a você?',
    helpText: 'Marque todas as que se aplicam. Se nenhuma se aplicar, marque “Nenhuma destas situações”.',
    isRequired: true,
    showIf: { questionKey: 'processo_tipo', answerKey: 'nacionalidade' },
    options: [
      { key: 'A', label: 'Sou descendente de português(a) nato(a) (filho, neto, bisneto ou mais distante)',     score: 0 },
      { key: 'B', label: 'Sou casado(a) ou vivo em união estável documentada com cidadão(ã) português(a)',      score: 0 },
      { key: 'C', label: 'Nasci em Portugal, mas não tenho nacionalidade portuguesa',                           score: 0 },
      { key: 'D', label: 'Moro em Portugal',                                                                   score: 0 },
      { key: 'E', label: 'Já fui português(a) e perdi minha nacionalidade',                                    score: 0 },
      { key: 'F', label: 'Minha família é originária das ex-colônias portuguesas',                             score: 0 },
      // Exclusiva (DI-075): sem ela, quem não se encaixa em A–F ficava preso com "Próximo" desabilitado.
      { key: NONE_OPTION_KEY, label: 'Nenhuma destas situações', score: 0, isExclusive: true,
        aiNote: 'não se encaixa em nenhuma das situações listadas — análise personalizada' },
    ],
  },

  // ─── CASO A — DESCENDÊNCIA ───────────────────────────────────────────────
  {
    key: 'a1_antepassado',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Quem era o seu antepassado português(a)?',
    isRequired: true,
    showIf: { questionKey: 'caso_tipo', answerContains: 'A' },
    options: [
      { key: 'pai_mae', label: 'Meu pai ou minha mãe',                                score: 40, aiNote: 'descendência de 1.º grau — elegibilidade alta' },
      { key: 'avo',     label: 'Meu avô ou minha avó',                                 score: 30, aiNote: 'descendência de 2.º grau — art. 1.º, n.º 1, d): exige laços de efetiva ligação à comunidade portuguesa e conhecimento da língua e da cultura' },
      { key: 'bisavo',  label: 'Meu bisavô ou minha bisavó',                           score: 20, aiNote: 'descendência de 3.º grau — art. 6.º, n.º 8: exige residência legal em Portugal há pelo menos 5 anos; a concessão é decisão do Governo' },
      { key: 'trisavo', label: 'Trisavô, trisavó ou parentes mais distantes',         score: 5,  aiNote: 'descendência muito distante — não elegível para nacionalidade; sugerir pesquisa genealógica para resgate histórico' },
      { key: 'nao_sei', label: 'Não sei ao certo',                                     score: 0,  aiNote: 'incerteza sobre antepassados — explicar como começar uma pesquisa genealógica (registros de família, certidões, arquivos) e quando vale procurar um profissional' },
    ],
  },
  {
    key: 'a2_documento',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Você tem algum documento português do(a) seu(sua) antepassado(a)?',
    helpText: 'Por exemplo: certidão de nascimento, bilhete de identidade, passaporte ou certidão de casamento portugueses.',
    isRequired: true,
    showIf: { questionKey: 'a1_antepassado', answerKey: ['pai_mae', 'avo', 'bisavo', 'trisavo'] },
    options: [
      { key: 'sim', label: 'Sim, tenho documentos',  score: 20, aiNote: 'tem documentação — critério chave confirmado' },
      { key: 'nao', label: 'Não tenho documentos',   score: 0 },
    ],
  },
  {
    key: 'a3_interesse_docs',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Tem interesse em pesquisar e obter esses documentos em Portugal?',
    helpText: 'Isso ajuda a indicar os próximos passos para conseguir os documentos.',
    isRequired: true,
    showIf: { questionKey: 'a2_documento', answerKey: 'nao' },
    options: [
      { key: 'sim', label: 'Sim, tenho interesse',   score: 8, aiNote: 'interessado em levantar documentos — explicar onde esses documentos costumam ser pedidos e quando vale procurar um profissional' },
      { key: 'nao', label: 'Não tenho interesse',    score: 0 },
    ],
  },
  {
    key: 'a4_lacos',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Você possui laços com Portugal?',
    helpText: 'Por exemplo: já viajou para Portugal, participa de grupos culturais portugueses, tem conta bancária, NIF, imóvel, ou já morou/estudou em Portugal.',
    isRequired: true,
    showIf: { questionKey: 'a1_antepassado', answerKey: ['pai_mae', 'avo', 'bisavo', 'trisavo'] },
    options: [
      { key: 'sim', label: 'Sim, tenho laços com Portugal', score: 15, aiNote: 'tem laços — reforça elegibilidade; importante para casos de 2.º e 3.º grau' },
      { key: 'nao', label: 'Ainda não tenho laços',          score: 0,  aiNote: 'sem laços — sugerir formas de criar laços com Portugal para aumentar elegibilidade' },
    ],
  },
  {
    key: 'a5_genealogia',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Gostaria de explorar a sua árvore genealógica para descobrir se tem antepassados portugueses?',
    helpText: 'Estatisticamente, uma grande parcela dos brasileiros tem algum antepassado português.',
    isRequired: true,
    showIf: { questionKey: 'a1_antepassado', answerKey: 'nao_sei' },
    options: [
      { key: 'sim', label: 'Sim, tenho interesse',   score: 5, aiNote: 'interessado em genealogia — explicar como começar a pesquisa genealógica e quando vale procurar um profissional' },
      { key: 'nao', label: 'Não, por enquanto não',  score: 0 },
    ],
  },
  {
    key: 'a7_residencia_5_anos',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Você tem residência legal em Portugal há pelo menos 5 anos?',
    helpText: 'Conte só o tempo com visto, autorização ou título de residência válido (cidadão da UE: certificado de registo). O tempo de espera do pedido não conta. Períodos com interrupção somam se couberem em 9 anos (língua portuguesa ou UE) ou 12 anos (demais países).',
    isRequired: true,
    showIf: { questionKey: 'a1_antepassado', answerKey: 'bisavo' },
    options: [
      { key: 'sim', label: 'Sim', score: 90, aiNote: 'cumpre os 5 anos de residência legal do art. 6.º, n.º 8' },
      { key: 'nao', label: 'Não', score: 0,  aiNote: 'ainda não cumpre os 5 anos de residência legal exigidos para bisnetos' },
    ],
  },
  // DI-094: capacidade de subsistência (art. 6.º, n.º 1, i), exigida também de bisnetos
  // (o n.º 8 dispensa só a alínea b). Não pontua: muda só o match da via.
  {
    key: 'a8_subsistencia',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Hoje você tem renda própria em Portugal (trabalho, empresa, aposentadoria ou outra fonte regular)?',
    helpText: 'A lei exige capacidade de se sustentar. Os valores e as provas aceitas ainda dependem do regulamento.',
    isRequired: true,
    showIf: { questionKey: 'a7_residencia_5_anos', answerKey: 'sim' },
    options: [
      { key: 'sim',          label: 'Sim',                 score: 0 },
      { key: 'nao',          label: 'Não',                 score: 0 },
      { key: 'prefiro_nao',  label: 'Prefiro não dizer',   score: 0 },
    ],
  },
  {
    key: 'a6_filiacao',
    themeCode: 'descendencia',
    themeName: 'Descendência',
    themeColor: '#8b5cf6',
    fieldType: 'radio',
    text: 'Você é filho(a) natural ou adotivo(a)?',
    isRequired: false,
    showIf: { questionKey: 'caso_tipo', answerContains: 'A' },
    options: [
      { key: 'natural',  label: 'Natural',    score: 0 },
      { key: 'adotivo',  label: 'Adotivo(a)', score: 0, aiNote: 'filho adotivo — pode pedir nacionalidade por filiação, mas poderá requerer um processo judicial em Portugal; sugerir consulta jurídica especializada' },
    ],
  },

  // ─── CASO B — MATRIMÔNIO ─────────────────────────────────────────────────
  {
    key: 'b1_tempo_casamento',
    themeCode: 'matrimonio',
    themeName: 'Matrimônio',
    themeColor: '#f59e0b',
    fieldType: 'radio',
    text: 'Há quanto tempo vocês estão casados(as) ou vivem em união estável?',
    isRequired: true,
    showIf: { questionKey: 'caso_tipo', answerContains: 'B' },
    options: [
      // mais_3_anos (antiga) fica inativa no banco; diagnósticos antigos são lidos como 3_a_6_anos.
      { key: 'menos_3_anos', label: 'Menos de 3 anos',         score: 15 },
      { key: '3_a_6_anos',   label: 'Mais de 3 e até 6 anos',  score: 35 },
      { key: 'mais_6_anos',  label: 'Mais de 6 anos',          score: 60 },
    ],
  },
  // DI-092: com filhos portugueses em comum, a oposição por falta de laços não cabe
  // (art. 9.º, n.º 2). Só importa na faixa de 3 a 6 anos. Não pontua.
  {
    key: 'b2_filhos_comuns',
    themeCode: 'matrimonio',
    themeName: 'Matrimônio',
    themeColor: '#f59e0b',
    fieldType: 'radio',
    text: 'Vocês têm filho(s) em comum com nacionalidade portuguesa?',
    isRequired: true,
    showIf: { questionKey: 'b1_tempo_casamento', answerKey: '3_a_6_anos' },
    options: [
      { key: 'sim', label: 'Sim', score: 0 },
      { key: 'nao', label: 'Não', score: 0 },
    ],
  },

  // ─── CASO C — NASCIMENTO ─────────────────────────────────────────────────
  {
    key: 'c1_maior_idade',
    themeCode: 'nascimento',
    themeName: 'Nascimento',
    themeColor: '#10b981',
    fieldType: 'radio',
    text: 'Você tem 18 anos ou mais?',
    isRequired: true,
    showIf: { questionKey: 'caso_tipo', answerContains: 'C' },
    options: [
      { key: 'sim', label: 'Sim', score: 0 },
      { key: 'nao', label: 'Não', score: 0 },
    ],
  },
  {
    key: 'c2_mora_portugal',
    themeCode: 'nascimento',
    themeName: 'Nascimento',
    themeColor: '#10b981',
    fieldType: 'radio',
    text: 'Atualmente você mora em Portugal?',
    isRequired: true,
    showIf: { questionKey: 'c1_maior_idade', answerKey: 'sim' },
    options: [
      { key: 'sim', label: 'Sim', score: 5 },
      { key: 'nao', label: 'Não', score: 0 },
    ],
  },
  {
    key: 'c3_progenitor_residencia',
    themeCode: 'nascimento',
    themeName: 'Nascimento',
    themeColor: '#10b981',
    fieldType: 'radio',
    text: 'Quando você nasceu, seu pai ou sua mãe morava legalmente em Portugal havia pelo menos 5 anos, ou tinha nascido em Portugal e morava no país?',
    isRequired: true,
    showIf: { questionKey: 'caso_tipo', answerContains: 'C' },
    options: [
      { key: 'sim',     label: 'Sim',     score: 75, aiNote: 'pode se enquadrar no art. 1.º, n.º 1, e) ou f)' },
      { key: 'nao_sei', label: 'Não sei', score: 40, aiNote: 'precisa confirmar a residência do pai ou da mãe na data do nascimento' },
      { key: 'nao',     label: 'Não',     score: 15, aiNote: 'nascer em Portugal, sozinho, não basta; avaliar a naturalização por residência' },
    ],
  },

  // ─── CASO D — RESIDÊNCIA ─────────────────────────────────────────────────
  {
    key: 'd1_situacao_legal',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'A sua situação de residência em Portugal está regularizada?',
    helpText: 'Vale autorização ou título de residência válido. Cidadão da União Europeia: certificado de registo.',
    isRequired: true,
    showIf: { questionKey: 'caso_tipo', answerContains: 'D' },
    options: [
      { key: 'sim', label: 'Sim, tenho autorização de residência ou certificado de registo', score: 15 },
      { key: 'nao', label: 'Não, estou sem situação regularizada',  score: 0  },
    ],
  },
  // DI-096: a nacionalidade vem antes do tempo, porque o prazo depende dela
  // (7 anos para língua portuguesa e UE, 10 para os demais, 4 para apátridas).
  {
    key: 'd2b_nacionalidade',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Qual é a sua nacionalidade?',
    isRequired: true,
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
    options: [
      { key: 'cplp_ue',  label: 'De país de língua oficial portuguesa (como o Brasil) ou da União Europeia', score: 25 },
      { key: 'outra',    label: 'De outro país',                                                             score: 0 },
      { key: 'apatrida', label: 'Não tenho nenhuma nacionalidade (apátrida)',                                score: 25 },
    ],
  },
  {
    key: 'd2_tempo_autorizacao',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Há quanto tempo você reside legalmente em Portugal?',
    helpText: 'Some só os períodos com visto, autorização ou título de residência válido (cidadão da UE: certificado de registo). O tempo de espera do pedido não conta mais. Períodos com interrupção podem ser somados se couberem em 9 anos (língua portuguesa ou UE) ou 12 anos (demais países); para apátridas, em 6 anos.',
    isRequired: true,
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
    options: [
      // menos_5 e mais_5 (quiz anterior a 2026) ficam inativas no banco; menos_5 é lida como menos_4.
      { key: 'menos_4',    label: 'Menos de 4 anos',  score: 0 },
      { key: '4_a_6',      label: 'Entre 4 e 6 anos', score: 10 },
      { key: '7_a_9',      label: 'Entre 7 e 9 anos', score: 40 },
      { key: '10_ou_mais', label: '10 anos ou mais',  score: 60 },
    ],
  },
  // DI-094: capacidade de subsistência (art. 6.º, n.º 1, i). Não pontua: muda só o
  // match da via de residência.
  {
    key: 'd9_subsistencia',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Hoje você tem renda própria em Portugal (trabalho, empresa, aposentadoria ou outra fonte regular)?',
    helpText: 'A lei exige capacidade de se sustentar. Os valores e as provas aceitas ainda dependem do regulamento.',
    isRequired: true,
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
    options: [
      { key: 'sim',          label: 'Sim',                 score: 0 },
      { key: 'nao',          label: 'Não',                 score: 0 },
      { key: 'prefiro_nao',  label: 'Prefiro não dizer',   score: 0 },
    ],
  },
  // d3, d4, d6, d7 e d8 têm score 0: prontidão para contratar advogado e filhos em
  // Portugal não são critério da via de residência e não podem inflar a categoria.
  // As perguntas continuam porque qualificam o contato com a advogada.
  {
    key: 'd3_disposto_advogado',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Muitas pessoas contratam um advogado para regularizar a situação. Você está disposto(a) e preparado(a) financeiramente para isso, se for necessário?',
    isRequired: true,
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'nao' },
    options: [
      { key: 'sim', label: 'Sim, estou preparado(a)',             score: 0,  aiNote: 'pronto para contratar advogado — explicar como escolher um profissional e o que levar a uma primeira consulta' },
      { key: 'nao', label: 'Não, ainda não estou preparado(a)',   score: 0,  aiNote: 'não preparado financeiramente — sugerir que organize finanças urgentemente; alertar que os prazos da AIMA são longos e a regularização é urgente' },
    ],
  },
  {
    key: 'd4_consultou_advogado',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Já se consultou com algum advogado sobre o seu caso?',
    isRequired: true,
    showIf: { questionKey: 'd3_disposto_advogado', answerKey: 'sim' },
    options: [
      { key: 'sim', label: 'Sim, já me consultei', score: 0 },
      { key: 'nao', label: 'Não, ainda não',        score: 0 },
    ],
  },
  {
    key: 'd5_motivo_nao_contratou',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'multiselect',
    text: 'Por que não contratou esse advogado? (selecione todas que se aplicam)',
    isRequired: true,
    showIf: { questionKey: 'd4_consultou_advogado', answerKey: 'sim' },
    options: [
      { key: 'era_caro',    label: 'Era muito caro',                                               score: 0, aiNote: 'custo como barreira — perguntar se agora está mais preparado financeiramente' },
      { key: 'sem_firmeza', label: 'Não senti firmeza ou o advogado não pareceu competente',       score: 0, aiNote: 'insatisfeito com advogado anterior — explicar como avaliar um profissional antes de contratar' },
      { key: 'sozinho',     label: 'Quero resolver minha situação sozinho(a)',                    score: 0, aiNote: 'perfil DIY — alertar sobre riscos e prazos longos da AIMA; sugerir pelo menos uma primeira consulta' },
      { key: 'outros',      label: 'Outros motivos',                                              score: 0, aiNote: 'outros motivos — indicar em que situações vale procurar um profissional' },
    ],
  },
  {
    key: 'd6_preparado_financeiro',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Agora já está mais preparado(a) financeiramente para contratar um advogado?',
    isRequired: true,
    showIf: { questionKey: 'd5_motivo_nao_contratou', answerContains: 'era_caro' },
    options: [
      { key: 'sim', label: 'Sim, agora consigo',   score: 0,  aiNote: 'agora preparado — recomendar fortemente que regularize o quanto antes' },
      { key: 'nao', label: 'Ainda não consigo',    score: 0,  aiNote: 'ainda sem recursos — reforçar a urgência da regularização e os passos que a pessoa pode adiantar sozinha' },
    ],
  },
  {
    key: 'd7_consultar_agora',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Está preparado(a) para consultar um advogado agora para receber orientação jurídica sobre o seu caso?',
    isRequired: true,
    // Aparece para quem tem residência legal (d1=sim) OU para quem ainda não consultou nenhum (d4=nao)
    showIf: {
      any: [
        { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
        { questionKey: 'd4_consultou_advogado', answerKey: 'nao' },
      ],
    },
    options: [
      { key: 'sim', label: 'Sim, quero consultar um advogado', score: 0,  aiNote: 'interessado em consulta jurídica — explicar como preparar a consulta (documentos e perguntas a levar)' },
      { key: 'nao', label: 'Não, por enquanto não',             score: 0  },
    ],
  },
  {
    key: 'd8_filhos_portugal',
    themeCode: 'residencia',
    themeName: 'Residência',
    themeColor: '#ef4444',
    fieldType: 'radio',
    text: 'Você teve filhos em Portugal que possuem a nacionalidade portuguesa?',
    isRequired: true,
    showIf: { questionKey: 'caso_tipo', answerContains: 'D' },
    options: [
      { key: 'sim', label: 'Sim', score: 0,  aiNote: 'tem filhos com nacionalidade portuguesa — isso não reforça a naturalização por residência; os critérios dessa via seguem os de residência legal' },
      { key: 'nao', label: 'Não', score: 0  },
    ],
  },

  // ─── CASO F — EX-COLÔNIAS ────────────────────────────────────────────────
  {
    key: 'f1_mora_portugal',
    themeCode: 'ex_colonias',
    themeName: 'Ex-colônias',
    themeColor: '#06b6d4',
    fieldType: 'radio',
    text: 'Você mora atualmente em Portugal?',
    isRequired: true,
    showIf: { questionKey: 'caso_tipo', answerContains: 'F' },
    options: [
      { key: 'sim', label: 'Sim', score: 5 },
      { key: 'nao', label: 'Não', score: 0 },
    ],
  },
  {
    key: 'f2_quando_mudou',
    themeCode: 'ex_colonias',
    themeName: 'Ex-colônias',
    themeColor: '#06b6d4',
    fieldType: 'radio',
    text: 'Quando você se mudou para Portugal?',
    isRequired: true,
    showIf: { questionKey: 'f1_mora_portugal', answerKey: 'sim' },
    options: [
      { key: 'antes_1974',  label: 'Antes de 25 de abril de 1974',  score: 30, aiNote: 'a via especial do DL 308-A/75 não consta mais da lei; avaliação individual' },
      { key: 'depois_1974', label: 'Depois de 25 de abril de 1974', score: 20, aiNote: 'sem via especial na lei atual; avaliar as vias gerais' },
    ],
  },
]

// ─── SCORING ─────────────────────────────────────────────────────────────────

export interface ScoreResult {
  total: number
  max: number
  percentage: number
  category: ScoreCategory
  /** Título da categoria (CATEGORY_PRESENTATION em src/lib/category.ts). */
  label: string
  /** Texto de apoio da categoria (CATEGORY_PRESENTATION em src/lib/category.ts). */
  sublabel: string
  /**
   * @deprecated Não usados: cor e ícone vêm de CATEGORY_PRESENTATION (DI-029).
   * Mantidos opcionais só para não quebrar objetos montados à mão.
   */
  color?: string
  /** @deprecated ver `color`. */
  bgColor?: string
  /** @deprecated ver `color`. Nunca mais um símbolo ('+', '~', '?') como ícone. */
  emoji?: string
}

/**
 * Condição incompleta (sem answerKey nem answerContains) nunca é satisfeita:
 * antes ela valia "qualquer resposta", o que mostrava perguntas de todos os casos.
 */
function matchesCondition(answers: Record<string, string>, cond: ShowIfCondition): boolean {
  const answer = answers[cond.questionKey]
  if (!answer) return false
  if (cond.answerContains) {
    return answer.split(',').includes(cond.answerContains)
  }
  if (cond.answerKey !== undefined) {
    if (Array.isArray(cond.answerKey)) return cond.answerKey.includes(answer)
    return answer === cond.answerKey
  }
  return false
}

/**
 * Perguntas visíveis para um conjunto de respostas.
 *
 * Uma pergunta condicional só é visível se a condição for satisfeita E a
 * pergunta-pai também estiver visível. Assim, trocar "A" por "B" em caso_tipo
 * esconde a1 e, em cascata, a5 — mesmo que a resposta antiga de a1 continue
 * guardada na sessão. Pai inexistente (ex.: pergunta desativada) conta como
 * oculto; ciclos são tratados como ocultos.
 */
export function getVisibleQuestions(
  answers: Record<string, string>,
  questions: QuizQuestion[] = QUIZ_QUESTIONS,
): QuizQuestion[] {
  const byKey = new Map(questions.map((q) => [q.key, q]))
  const memo = new Map<string, boolean>()
  const visiting = new Set<string>()

  const isVisible = (key: string): boolean => {
    const cached = memo.get(key)
    if (cached !== undefined) return cached
    const q = byKey.get(key)
    if (!q) return false
    if (!q.showIf) {
      memo.set(key, true)
      return true
    }
    if (visiting.has(key)) return false // ciclo nas condições
    visiting.add(key)

    const holds = (c: ShowIfCondition) => isVisible(c.questionKey) && matchesCondition(answers, c)
    const rule = q.showIf
    const result =
      'any' in rule
        ? rule.any.some(holds)
        : 'all' in rule
          ? rule.all.length > 0 && rule.all.every(holds)
          : holds(rule)

    visiting.delete(key)
    memo.set(key, result)
    return result
  }

  return questions.filter((q) => isVisible(q.key))
}

/**
 * Remove as respostas de perguntas que não estão visíveis (ramos ocultos).
 * Chaves que não correspondem a nenhuma pergunta conhecida são mantidas.
 * Usar antes de enviar/persistir as respostas e de chamar suggestVisas (DI-042).
 */
export function pruneAnswers(
  answers: Record<string, string>,
  questions: QuizQuestion[] = QUIZ_QUESTIONS,
): Record<string, string> {
  const known = new Set(questions.map((q) => q.key))
  const visible = new Set(getVisibleQuestions(answers, questions).map((q) => q.key))
  const pruned: Record<string, string> = {}
  for (const [key, value] of Object.entries(answers)) {
    if (!known.has(key) || visible.has(key)) pruned[key] = value
  }
  return pruned
}

/** Caso E (perda da nacionalidade): bônus somado a total e max (espelho do servidor). */
export const CASE_E_BONUS = { total: 35, max: 70 } as const

/**
 * Caso F (ex-colônias): peso só no denominador. A via especial do DL 308-A/75 não
 * consta mais da lei (DI-095), então a resposta não pode virar compatibilidade alta.
 */
export const CASE_F_WEIGHT = { total: 0, max: 35 } as const

// Só as perguntas visíveis são pontuadas (respostas de ramos ocultos não contam).
export function computeScore(
  answers: Record<string, string>,
  questions: QuizQuestion[] = QUIZ_QUESTIONS,
): ScoreResult {
  // Resposta antiga: vale a opção gravada, se ela ainda existir nas perguntas (banco
  // antes da migration); senão, a opção nova equivalente (normalizeLegacyAnswers).
  const raw = answers
  answers = normalizeLegacyAnswers(answers)
  const visible = getVisibleQuestions(answers, questions)

  let total = 0
  let max = 0

  for (const q of visible) {
    if (!q.options?.length || q.fieldType === 'multiselect') continue

    const maxOption = Math.max(...q.options.map((o) => o.score))
    max += maxOption

    const opt =
      q.options.find((o) => o.key === raw[q.key]) ?? q.options.find((o) => o.key === answers[q.key])
    if (opt) total += opt.score
  }

  // Caso E (perda de nacionalidade): bônus de base no meio da escala (DI-101). A lei de
  // 2026 restringiu a via, que depende de como a nacionalidade foi perdida.
  const casos = (answers.caso_tipo || '').split(',').filter(Boolean)
  if (casos.includes('E')) {
    total += CASE_E_BONUS.total
    max += CASE_E_BONUS.max
  }
  if (casos.includes('F')) {
    total += CASE_F_WEIGHT.total
    max += CASE_F_WEIGHT.max
  }

  const percentage = max > 0 ? Math.round((total / max) * 100) : 0
  const category = categoryForPercentage(percentage)
  const { label, sublabel } = getCategoryPresentation(category)

  return { total, max, percentage, category, label, sublabel }
}

// ─── RECOMENDAÇÕES POR CASO ───────────────────────────────────────────────────

export interface VisaSuggestion {
  code: string
  name: string
  match: 'strong' | 'possible' | 'weak'
  reason: string
}

// Textos sem prometer serviço próprio, aprovação nem indicar advogados (DI-065):
// quando fizer sentido, indicar que a análise completa aponta quando vale
// procurar um profissional. Justificativas em pt-BR (aparecem no teaser do
// /results); `code`, `name` e `match` têm paridade com _shared/pathways.ts.
// Recebe as respostas como estão; quem envia deve aplicar pruneAnswers antes
// (DI-042), para que respostas de ramos ocultos não influenciem o resultado.
//
// Regras da Lei n.º 37/81, republicada pela Lei Orgânica n.º 1/2026 (em vigor
// desde 19/05/2026), conforme os cards DI-090 a DI-102 (docs/backlog/CARDS.md):
// netos, art. 1.º, n.os 1, d), e 3; bisnetos, art. 6.º, n.º 8; casamento, arts. 3.º
// e 9.º; nascidos em Portugal, art. 1.º, n.º 1, e) e f), e art. 6.º, n.º 2;
// residência, art. 6.º, n.os 1 e 3, e art. 15.º; perda, arts. 4.º e 6.º, n.º 6.
// Resposta ausente (diagnóstico anterior a uma pergunta nova) não rebaixa o match
// sozinha; os casos sem base legal confirmada (E, F) e as respostas antigas sem
// faixa equivalente saem "possible" de propósito.

/** Respostas antigas que deixaram de existir, lidas como a opção nova equivalente. */
export function normalizeLegacyAnswers(answers: Record<string, string>): Record<string, string> {
  const out = { ...answers }
  if (out.b1_tempo_casamento === 'mais_3_anos') out.b1_tempo_casamento = '3_a_6_anos'
  // menos_5 é do quiz anterior a 2026 (inativa no banco). mais_5 fica como está:
  // "5 anos ou mais" pode ser 5 ou 12 anos, e a via sai "possible".
  if (out.d2_tempo_autorizacao === 'menos_5') out.d2_tempo_autorizacao = 'menos_4'
  return out
}

export function suggestVisas(rawAnswers: Record<string, string>): VisaSuggestion[] {
  const answers = normalizeLegacyAnswers(rawAnswers)
  const suggestions: VisaSuggestion[] = []
  const casos = (answers.caso_tipo || '').split(',').filter(Boolean)

  if (answers.processo_tipo !== 'nacionalidade') return suggestions

  // Caso A — Descendência
  if (casos.includes('A')) {
    const antepassado = answers.a1_antepassado
    const hasDoc = answers.a2_documento === 'sim'
    const hasLacos = answers.a4_lacos === 'sim'

    if (antepassado === 'pai_mae') {
      suggestions.push({
        code: 'nacionalidade_descendencia_1',
        name: 'Nacionalidade por Descendência (1.º grau)',
        match: hasDoc ? 'strong' : 'possible',
        reason: hasDoc
          ? 'Com documentação do antepassado português e descendência direta, você reúne as condições principais para o pedido.'
          : 'A descendência de 1.º grau qualifica, mas será preciso reunir os documentos do antepassado português.',
      })
    } else if (antepassado === 'avo') {
      suggestions.push({
        code: 'nacionalidade_descendencia_2',
        name: 'Nacionalidade por Descendência (2.º grau)',
        match: hasDoc && hasLacos ? 'strong' : hasDoc || hasLacos ? 'possible' : 'weak',
        reason: 'Netos precisam de laços com Portugal, teste de cultura e história, declaração solene e documentos do antepassado. Para o brasileiro, presume-se o conhecimento da língua.',
      })
    } else if (antepassado === 'bisavo') {
      const residencia = answers.a7_residencia_5_anos
      const subsistencia = answers.a8_subsistencia
      const semRenda = subsistencia === 'nao' || subsistencia === 'prefiro_nao'
      suggestions.push({
        code: 'nacionalidade_descendencia_2',
        name: 'Nacionalidade por Descendência (3.º grau)',
        match: residencia === 'nao'
          ? 'weak'
          : residencia === 'sim' && hasDoc && !semRenda ? 'strong' : 'possible',
        reason: residencia === 'sim'
          ? semRenda
            ? 'Você tem os 5 anos de residência legal exigidos para bisnetos, mas a lei também pede capacidade de subsistência, teste de conhecimentos e declaração solene.'
            : 'Você tem os 5 anos de residência legal exigidos para bisnetos. A lei também pede subsistência, teste e declaração solene, e a concessão é decisão do Governo.'
          : residencia === 'nao'
          ? 'Para bisnetos, a lei exige pelo menos 5 anos de residência legal em Portugal. Esse requisito ainda falta no seu caso.'
          : 'Para bisnetos, a lei exige pelo menos 5 anos de residência legal em Portugal. Confirme se você já tem esse tempo.',
      })
    } else if (antepassado === 'nao_sei') {
      suggestions.push({
        code: 'pesquisa_genealogica',
        name: 'Pesquisa Genealógica',
        match: 'weak',
        reason: 'Antes de avançar, é preciso descobrir se você tem antepassados portugueses. Uma pesquisa genealógica em documentos de família, certidões e arquivos pode confirmar essa ligação.',
      })
    }
  }

  // Caso B — Matrimônio (arts. 3.º e 9.º, n.º 2)
  if (casos.includes('B')) {
    const tempo = answers.b1_tempo_casamento
    const filhos = answers.b2_filhos_comuns === 'sim'
    const semOposicaoPorLacos = tempo === 'mais_6_anos' || (tempo === '3_a_6_anos' && filhos)
    suggestions.push({
      code: 'nacionalidade_casamento',
      name: 'Naturalização pelo Casamento',
      match: semOposicaoPorLacos ? 'strong' : tempo === '3_a_6_anos' ? 'possible' : 'weak',
      reason: semOposicaoPorLacos
        ? 'Com mais de 6 anos de união, ou com filhos portugueses em comum, você cumpre o prazo e a lei afasta a oposição por falta de laços. Na união estável, é preciso o reconhecimento por um tribunal.'
        : tempo === '3_a_6_anos'
        ? 'Você cumpre os 3 anos, mas, até 6 anos e sem filhos portugueses em comum, pode haver oposição por falta de laços: língua, cultura, declaração solene e subsistência.'
        : 'Você ainda não completou os 3 anos de casamento ou união estável. Vale reavaliar quando completar esse prazo. Na união estável, a lei também exige o reconhecimento por um tribunal.',
    })
  }

  // Caso C — Nascimento
  if (casos.includes('C')) {
    const progenitor = answers.c3_progenitor_residencia
    const menor = answers.c1_maior_idade === 'nao'
    suggestions.push({
      code: 'nacionalidade_nascimento',
      name: 'Nacionalidade por Nascimento em Portugal',
      match: progenitor === 'sim' ? 'strong' : progenitor === 'nao' && !menor ? 'weak' : 'possible',
      reason: progenitor === 'sim'
        ? 'Quem nasceu em Portugal pode pedir a nacionalidade se, na data do nascimento, o pai ou a mãe residia legalmente no país há pelo menos 5 anos, ou nasceu e morava em Portugal. Pelo que você informou, essa condição parece cumprida.'
        : menor
        ? 'Menores nascidos em Portugal podem pedir se um dos pais tem hoje 5 anos de residência legal e o menor frequenta a escola. A partir dos 16 anos, também há declaração solene. O pedido é gratuito.'
        : progenitor === 'nao'
        ? 'Nascer em Portugal, sozinho, não basta: a lei olha a residência legal do seu pai ou da sua mãe na data do nascimento. Se você mora em Portugal, veja também a via de residência.'
        : 'A regra depende da residência legal do seu pai ou da sua mãe em Portugal na data do seu nascimento. Vale confirmar isso com documentos da família.',
    })
  }

  // Caso D — Residência (art. 6.º, n.os 1 e 3)
  if (casos.includes('D')) {
    const legal = answers.d1_situacao_legal
    const tempo = answers.d2_tempo_autorizacao
    const nacionalidade = answers.d2b_nacionalidade
    const apatrida = nacionalidade === 'apatrida'
    const cumprePrazo =
      legal === 'sim' &&
      (tempo === '10_ou_mais' ||
        (tempo === '7_a_9' && (nacionalidade === 'cplp_ue' || apatrida)) ||
        (tempo === '4_a_6' && apatrida))
    // Apátridas não precisam da alínea i) (art. 6.º, n.º 3).
    const subsistencia = answers.d9_subsistencia
    const semRenda = !apatrida && (subsistencia === 'nao' || subsistencia === 'prefiro_nao')
    suggestions.push({
      code: 'naturalizacao_residencia',
      name: 'Naturalização por Residência',
      match: cumprePrazo && !semRenda ? 'strong' : legal === 'sim' ? 'possible' : 'weak',
      reason: cumprePrazo
        ? semRenda
          ? 'Você tem o tempo de residência legal exigido, mas a lei também pede capacidade de subsistência, teste de conhecimentos e declaração solene.'
          : apatrida
          ? 'Apátridas podem pedir com 4 anos de residência legal, e você já tem esse tempo. A lei também pede teste de conhecimentos e declaração solene. O pedido é gratuito.'
          : 'Você tem o tempo de residência legal exigido (7 anos para língua portuguesa ou UE, 10 para os demais). A lei também pede subsistência, teste de conhecimentos e declaração solene.'
        : legal === 'sim'
        ? 'Você está a caminho da naturalização: a lei exige 7 anos de residência legal para quem é de país de língua portuguesa ou da UE, 10 anos para os demais e 4 para apátridas.'
        : 'Primeiro passo: regularizar sua situação na AIMA. A análise completa indica quando vale procurar um profissional.',
    })
  }

  // Caso E — Perda de nacionalidade (arts. 4.º e 6.º, n.º 6; DI-101)
  if (casos.includes('E')) {
    suggestions.push({
      code: 'reaquisicao_nacionalidade',
      name: 'Reaquisição de Nacionalidade Portuguesa',
      match: 'possible',
      reason: 'Depende de como você perdeu a nacionalidade. Quem a perdeu antes de 1981 por casamento ou por adquirir outra nacionalidade pode readquiri-la por declaração; nos demais casos, a via é mais restrita.',
    })
  }

  // Caso F — ex-colônias (DI-095: a via do DL 308-A/75 não consta mais da lei)
  if (casos.includes('F')) {
    suggestions.push({
      code: 'nacionalidade_ex_colonias',
      name: 'Nacionalidade — Ex-colônias',
      match: 'possible',
      reason: 'A via especial ligada à descolonização não consta mais da lei atual. Seu caso depende da data e das condições em que sua família ficou em Portugal e pede avaliação individual.',
    })
  }

  if (suggestions.length === 0) {
    suggestions.push({
      code: 'analise_personalizada',
      name: 'Análise Personalizada Necessária',
      match: 'weak',
      reason: 'Seu caso precisa de uma análise individual. A análise completa mostra os caminhos possíveis e indica quando vale procurar um profissional.',
    })
  }

  return suggestions
}
