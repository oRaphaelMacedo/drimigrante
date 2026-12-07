// _shared/pathways.ts — vias de nacionalidade a partir das respostas do quiz (servidor).
//
// ESPELHO de src/data/quiz-questions.ts (fonte de verdade das regras de elegibilidade):
//   · QUESTION_CATALOG espelha as chaves, as opções e o showIf de QUIZ_QUESTIONS;
//   · suggestPathways() é um port fiel de suggestVisas() (mesmos códigos, nomes e `match`).
// Os textos de `reason` foram reescritos em pt-BR SEM prometer advogados, serviços ou aprovação.
// Ao mudar a lógica de elegibilidade no front, atualize este arquivo no mesmo PR.
// O teste _shared/pathways_test.ts compara as duas implementações (códigos, nomes e match).
//
// Este módulo não tem imports: roda no Deno (Edge Functions) e nos testes locais.

export type Answers = Record<string, string>

export type PathwayMatch = 'strong' | 'possible' | 'weak'

export interface Pathway {
  code: string
  name: string
  match: PathwayMatch
  reason: string
}

interface Condition {
  questionKey: string
  answerKey?: string | string[]
  answerContains?: string
}

type ShowIfRule = Condition | { any: Condition[] } | { all: Condition[] }

export interface CatalogQuestion {
  key: string
  /** Rótulo curto usado no contexto enviado à IA (pt-BR). */
  label: string
  multi?: boolean
  options: Record<string, string>
  showIf?: ShowIfRule
}

const YES_NO = { sim: 'Sim', nao: 'Não' }
const ANCESTOR_KNOWN = ['pai_mae', 'avo', 'bisavo', 'trisavo']
const SUBSISTENCE = { sim: 'Sim', nao: 'Não', prefiro_nao: 'Prefere não dizer' }

export const QUESTION_CATALOG: CatalogQuestion[] = [
  {
    key: 'processo_tipo',
    label: 'Objetivo principal',
    options: {
      nacionalidade: 'Obter a nacionalidade portuguesa',
      visto: 'Obter um visto para morar ou trabalhar em Portugal',
      regularizacao: 'Regularizar a situação estando em Portugal',
      nao_sei: 'Ainda não sabe por onde começar',
    },
  },
  {
    key: 'caso_tipo',
    label: 'Situações declaradas',
    multi: true,
    showIf: { questionKey: 'processo_tipo', answerKey: 'nacionalidade' },
    options: {
      A: 'Descendente (filho, neto, bisneto ou mais distante) de português(a) nato(a)',
      B: 'Casado(a) ou em união estável documentada com cidadão(ã) português(a)',
      C: 'Nasceu em Portugal, mas não tem a nacionalidade portuguesa',
      D: 'Mora em Portugal',
      E: 'Já teve a nacionalidade portuguesa e a perdeu',
      F: 'Família originária das ex-colônias portuguesas',
      nenhum: 'Nenhuma das situações listadas',
    },
  },
  // ─── Caso A — descendência ───────────────────────────────────────────────
  {
    key: 'a1_antepassado',
    label: 'Antepassado português',
    showIf: { questionKey: 'caso_tipo', answerContains: 'A' },
    options: {
      pai_mae: 'Pai ou mãe (1.º grau)',
      avo: 'Avô ou avó (2.º grau)',
      bisavo: 'Bisavô ou bisavó (3.º grau)',
      trisavo: 'Trisavô, trisavó ou parente mais distante',
      nao_sei: 'Não sabe ao certo',
    },
  },
  {
    key: 'a2_documento',
    label: 'Tem documento português do antepassado (certidão, bilhete de identidade ou passaporte)',
    showIf: { questionKey: 'a1_antepassado', answerKey: ANCESTOR_KNOWN },
    options: YES_NO,
  },
  {
    key: 'a3_interesse_docs',
    label: 'Tem interesse em levantar esses documentos em Portugal',
    showIf: { questionKey: 'a2_documento', answerKey: 'nao' },
    options: YES_NO,
  },
  {
    key: 'a4_lacos',
    label: 'Tem laços com Portugal (viagens, NIF, conta bancária, imóvel, estudo ou residência anterior, grupos culturais)',
    showIf: { questionKey: 'a1_antepassado', answerKey: ANCESTOR_KNOWN },
    options: YES_NO,
  },
  {
    key: 'a5_genealogia',
    label: 'Tem interesse em pesquisar a árvore genealógica',
    showIf: { questionKey: 'a1_antepassado', answerKey: 'nao_sei' },
    options: YES_NO,
  },
  {
    key: 'a7_residencia_5_anos',
    label: 'Tem residência legal em Portugal há pelo menos 5 anos',
    showIf: { questionKey: 'a1_antepassado', answerKey: 'bisavo' },
    options: YES_NO,
  },
  {
    key: 'a8_subsistencia',
    label: 'Tem renda própria em Portugal (capacidade de subsistência)',
    showIf: { questionKey: 'a7_residencia_5_anos', answerKey: 'sim' },
    options: SUBSISTENCE,
  },
  {
    key: 'a6_filiacao',
    label: 'Filiação',
    showIf: { questionKey: 'caso_tipo', answerContains: 'A' },
    options: { natural: 'Filho(a) natural', adotivo: 'Filho(a) adotivo(a)' },
  },
  // ─── Caso B — casamento ou união estável ─────────────────────────────────
  {
    key: 'b1_tempo_casamento',
    label: 'Tempo de casamento ou união estável',
    showIf: { questionKey: 'caso_tipo', answerContains: 'B' },
    options: {
      menos_3_anos: 'Menos de 3 anos',
      '3_a_6_anos': 'Mais de 3 e até 6 anos',
      mais_6_anos: 'Mais de 6 anos',
    },
  },
  {
    key: 'b2_filhos_comuns',
    label: 'Tem filho(s) em comum com nacionalidade portuguesa',
    showIf: { questionKey: 'b1_tempo_casamento', answerKey: '3_a_6_anos' },
    options: YES_NO,
  },
  // ─── Caso C — nascimento em Portugal ─────────────────────────────────────
  {
    key: 'c1_maior_idade',
    label: 'Tem 18 anos ou mais',
    showIf: { questionKey: 'caso_tipo', answerContains: 'C' },
    options: YES_NO,
  },
  {
    key: 'c2_mora_portugal',
    label: 'Mora atualmente em Portugal',
    showIf: { questionKey: 'c1_maior_idade', answerKey: 'sim' },
    options: YES_NO,
  },
  {
    key: 'c3_progenitor_residencia',
    label: 'Na data do nascimento, pai ou mãe residia legalmente em Portugal havia 5 anos, ou nasceu e morava no país',
    showIf: { questionKey: 'caso_tipo', answerContains: 'C' },
    options: { sim: 'Sim', nao_sei: 'Não sabe', nao: 'Não' },
  },
  // ─── Caso D — residência ─────────────────────────────────────────────────
  {
    key: 'd1_situacao_legal',
    label: 'Tem autorização de residência ou certificado de registo (UE) em Portugal',
    showIf: { questionKey: 'caso_tipo', answerContains: 'D' },
    options: { sim: 'Sim', nao: 'Não, a situação ainda não está regularizada' },
  },
  {
    key: 'd2b_nacionalidade',
    label: 'Nacionalidade para o prazo de residência',
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
    options: {
      cplp_ue: 'De país de língua oficial portuguesa (como o Brasil) ou da União Europeia',
      outra: 'De outro país',
      apatrida: 'Apátrida (sem nenhuma nacionalidade)',
    },
  },
  {
    key: 'd2_tempo_autorizacao',
    label: 'Tempo de residência legal em Portugal (só períodos com título)',
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
    options: {
      menos_4: 'Menos de 4 anos',
      '4_a_6': 'Entre 4 e 6 anos',
      '7_a_9': 'Entre 7 e 9 anos',
      '10_ou_mais': '10 anos ou mais',
    },
  },
  {
    key: 'd9_subsistencia',
    label: 'Tem renda própria em Portugal (capacidade de subsistência)',
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
    options: SUBSISTENCE,
  },
  {
    key: 'd3_disposto_advogado',
    label: 'Está disposto(a) e preparado(a) financeiramente para contratar apoio jurídico',
    showIf: { questionKey: 'd1_situacao_legal', answerKey: 'nao' },
    options: YES_NO,
  },
  {
    key: 'd4_consultou_advogado',
    label: 'Já consultou um profissional jurídico sobre o caso',
    showIf: { questionKey: 'd3_disposto_advogado', answerKey: 'sim' },
    options: YES_NO,
  },
  {
    key: 'd5_motivo_nao_contratou',
    label: 'Motivos para não ter contratado o profissional',
    multi: true,
    showIf: { questionKey: 'd4_consultou_advogado', answerKey: 'sim' },
    options: {
      era_caro: 'Custo alto',
      sem_firmeza: 'Não sentiu confiança no profissional',
      sozinho: 'Prefere resolver sozinho(a)',
      outros: 'Outros motivos',
    },
  },
  {
    key: 'd6_preparado_financeiro',
    label: 'Agora tem condições financeiras de contratar apoio jurídico',
    showIf: { questionKey: 'd5_motivo_nao_contratou', answerContains: 'era_caro' },
    options: YES_NO,
  },
  {
    key: 'd7_consultar_agora',
    label: 'Quer receber orientação jurídica agora',
    showIf: {
      any: [
        { questionKey: 'd1_situacao_legal', answerKey: 'sim' },
        { questionKey: 'd4_consultou_advogado', answerKey: 'nao' },
      ],
    },
    options: YES_NO,
  },
  {
    key: 'd8_filhos_portugal',
    label: 'Tem filhos nascidos em Portugal com nacionalidade portuguesa',
    showIf: { questionKey: 'caso_tipo', answerContains: 'D' },
    options: YES_NO,
  },
  // ─── Caso F — ex-colônias ────────────────────────────────────────────────
  {
    key: 'f1_mora_portugal',
    label: 'Mora atualmente em Portugal',
    showIf: { questionKey: 'caso_tipo', answerContains: 'F' },
    options: YES_NO,
  },
  {
    key: 'f2_quando_mudou',
    label: 'Quando se mudou para Portugal',
    showIf: { questionKey: 'f1_mora_portugal', answerKey: 'sim' },
    options: { antes_1974: 'Antes de 25 de abril de 1974', depois_1974: 'Depois de 25 de abril de 1974' },
  },
]

/**
 * Rótulos de respostas antigas, de opções que saíram do quiz (inativas no banco).
 * Só para o contexto da IA; as regras leem essas respostas por normalizeLegacyAnswers.
 */
export const LEGACY_OPTION_LABELS: Record<string, Record<string, string>> = {
  b1_tempo_casamento: { mais_3_anos: 'Mais de 3 anos (resposta antiga, sem a faixa de 6 anos)' },
  d2_tempo_autorizacao: {
    menos_5: 'Menos de 5 anos (resposta antiga)',
    mais_5: '5 anos ou mais (resposta antiga, sem as faixas de 7 e 10 anos)',
  },
}

const CATALOG_BY_KEY = new Map(QUESTION_CATALOG.map((q) => [q.key, q]))

export function getCatalogQuestion(key: string): CatalogQuestion | undefined {
  return CATALOG_BY_KEY.get(key)
}

/**
 * Converte o JSON de `assessments.answers` em Record<string, string>.
 * Multisseleção vira CSV ("A,B"), como no front. Valores não textuais são ignorados.
 */
export function normalizeAnswers(raw: unknown): Answers {
  const out: Answers = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'string') {
      if (value.trim() !== '') out[key] = value.trim()
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = String(value)
    } else if (Array.isArray(value)) {
      const parts = value.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
      if (parts.length > 0) out[key] = parts.map((v) => v.trim()).join(',')
    }
  }
  return out
}

export function splitMulti(value: string | undefined): string[] {
  return (value ?? '').split(',').map((v) => v.trim()).filter(Boolean)
}

function matchesCondition(answers: Answers, cond: Condition, visible: Set<string>): boolean {
  if (!visible.has(cond.questionKey)) return false
  const answer = answers[cond.questionKey]
  if (!answer) return false
  if (cond.answerContains) return splitMulti(answer).includes(cond.answerContains)
  if (cond.answerKey) {
    return Array.isArray(cond.answerKey) ? cond.answerKey.includes(answer) : answer === cond.answerKey
  }
  return true
}

/**
 * Perguntas visíveis para estas respostas. Uma pergunta só é visível se a condição
 * dela for satisfeita E a pergunta-pai também estiver visível (respostas de ramos
 * abandonados não contam).
 */
export function getVisibleKeys(answers: Answers): string[] {
  const visible = new Set<string>()
  for (const q of QUESTION_CATALOG) {
    const rule = q.showIf
    let show = true
    if (rule) {
      if ('any' in rule) show = rule.any.some((c) => matchesCondition(answers, c, visible))
      else if ('all' in rule) show = rule.all.every((c) => matchesCondition(answers, c, visible))
      else show = matchesCondition(answers, rule, visible)
    }
    if (show) visible.add(q.key)
  }
  return QUESTION_CATALOG.filter((q) => visible.has(q.key)).map((q) => q.key)
}

/** Mantém só as respostas de perguntas conhecidas e visíveis. */
export function pruneAnswers(answers: Answers): Answers {
  const out: Answers = {}
  for (const key of getVisibleKeys(answers)) {
    if (answers[key] !== undefined) out[key] = answers[key]
  }
  return out
}

/** Respostas antigas que deixaram de existir, lidas como a opção nova equivalente. */
export function normalizeLegacyAnswers(answers: Answers): Answers {
  const out = { ...answers }
  if (out.b1_tempo_casamento === 'mais_3_anos') out.b1_tempo_casamento = '3_a_6_anos'
  // menos_5 é do quiz anterior a 2026 (inativa no banco). mais_5 fica como está:
  // "5 anos ou mais" pode ser 5 ou 12 anos, e a via sai "possible".
  if (out.d2_tempo_autorizacao === 'menos_5') out.d2_tempo_autorizacao = 'menos_4'
  return out
}

/**
 * Port fiel de suggestVisas() (src/data/quiz-questions.ts): mesmos códigos, nomes e
 * `match`. Regras da Lei n.º 37/81, republicada pela Lei Orgânica n.º 1/2026, conforme
 * os cards DI-090 a DI-102. Resposta ausente (diagnóstico anterior a uma pergunta nova)
 * não rebaixa o match sozinha; os casos sem base legal confirmada (E, F) e as respostas
 * antigas sem faixa equivalente saem "possible" de propósito.
 */
export function suggestPathways(rawAnswers: Answers): Pathway[] {
  const answers = normalizeLegacyAnswers(rawAnswers)
  const suggestions: Pathway[] = []
  const casos = splitMulti(answers.caso_tipo)

  if (answers.processo_tipo !== 'nacionalidade') return suggestions

  // Caso A — descendência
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
          ? 'Descendência direta (1.º grau) com documento português do antepassado: é o cenário mais favorável desta via.'
          : 'A descendência de 1.º grau se enquadra nesta via, mas será preciso obter a documentação do antepassado português.',
      })
    } else if (antepassado === 'avo') {
      suggestions.push({
        code: 'nacionalidade_descendencia_2',
        name: 'Nacionalidade por Descendência (2.º grau)',
        match: hasDoc && hasLacos ? 'strong' : hasDoc || hasLacos ? 'possible' : 'weak',
        reason: 'Netos precisam de laços com Portugal, teste de cultura e história, declaração solene e documentos do antepassado. Para o brasileiro, presume-se a língua.',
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
            ? 'Tem os 5 anos de residência legal de bisneto, mas a lei também pede subsistência, teste de conhecimentos e declaração solene.'
            : 'Tem os 5 anos de residência legal de bisneto. A lei também pede subsistência, teste e declaração solene, e a concessão é decisão do Governo.'
          : residencia === 'nao'
          ? 'Para bisnetos, a lei exige pelo menos 5 anos de residência legal em Portugal. Esse requisito ainda falta neste caso.'
          : 'Para bisnetos, a lei exige pelo menos 5 anos de residência legal em Portugal. É preciso confirmar se a pessoa já tem esse tempo.',
      })
    } else if (antepassado === 'nao_sei') {
      suggestions.push({
        code: 'pesquisa_genealogica',
        name: 'Pesquisa Genealógica',
        match: 'weak',
        reason: 'Antes de avançar, é preciso descobrir se existe um antepassado português e reunir documentos que comprovem essa ligação.',
      })
    }
  }

  // Caso B — casamento ou união estável (arts. 3.º e 9.º, n.º 2)
  if (casos.includes('B')) {
    const tempo = answers.b1_tempo_casamento
    const filhos = answers.b2_filhos_comuns === 'sim'
    const semOposicaoPorLacos = tempo === 'mais_6_anos' || (tempo === '3_a_6_anos' && filhos)
    suggestions.push({
      code: 'nacionalidade_casamento',
      name: 'Naturalização pelo Casamento',
      match: semOposicaoPorLacos ? 'strong' : tempo === '3_a_6_anos' ? 'possible' : 'weak',
      reason: semOposicaoPorLacos
        ? 'Mais de 6 anos de união, ou filhos portugueses em comum: prazo cumprido e sem oposição por falta de laços. Na união estável, é preciso reconhecimento judicial.'
        : tempo === '3_a_6_anos'
        ? 'Cumpre os 3 anos, mas, até 6 anos e sem filhos portugueses em comum, pode haver oposição por falta de laços: língua, cultura, declaração solene e subsistência.'
        : 'Ainda não completou os 3 anos necessários. Vale reavaliar quando atingir esse prazo. Na união estável, a lei também exige o reconhecimento por um tribunal.',
    })
  }

  // Caso C — nascimento em Portugal
  if (casos.includes('C')) {
    const progenitor = answers.c3_progenitor_residencia
    const menor = answers.c1_maior_idade === 'nao'
    suggestions.push({
      code: 'nacionalidade_nascimento',
      name: 'Nacionalidade por Nascimento em Portugal',
      match: progenitor === 'sim' ? 'strong' : progenitor === 'nao' && !menor ? 'weak' : 'possible',
      reason: progenitor === 'sim'
        ? 'Na data do nascimento, pai ou mãe residia legalmente em Portugal havia 5 anos, ou nasceu e morava no país: a condição principal parece cumprida.'
        : menor
        ? 'Menor nascido em Portugal: um dos pais precisa ter hoje 5 anos de residência legal, e o menor, frequentar a escola. A partir dos 16 anos, também declaração solene.'
        : progenitor === 'nao'
        ? 'Nascer em Portugal, sozinho, não basta: a lei olha a residência legal do pai ou da mãe na data do nascimento. Se a pessoa mora em Portugal, vale ver também a via de residência.'
        : 'A regra depende da residência legal do pai ou da mãe em Portugal na data do nascimento. Vale confirmar isso com documentos da família.',
    })
  }

  // Caso D — residência (art. 6.º, n.os 1 e 3)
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
          ? 'Prazo de residência cumprido, mas a lei também pede capacidade de subsistência, teste de conhecimentos e declaração solene.'
          : apatrida
          ? 'Apátrida com 4 anos de residência legal: prazo cumprido. A lei também pede teste de conhecimentos e declaração solene. O pedido é gratuito.'
          : 'Prazo de residência cumprido (7 anos para língua portuguesa ou UE, 10 para os demais). A lei também pede subsistência, teste de conhecimentos e declaração solene.'
        : legal === 'sim'
        ? 'A caminho da naturalização: a lei exige 7 anos de residência legal para língua portuguesa ou UE, 10 anos para os demais e 4 para apátridas.'
        : 'Primeiro passo: regularizar a situação junto da AIMA, de preferência com orientação jurídica.',
    })
  }

  // Caso E — perda da nacionalidade (arts. 4.º e 6.º, n.º 6; DI-101)
  if (casos.includes('E')) {
    suggestions.push({
      code: 'reaquisicao_nacionalidade',
      name: 'Reaquisição de Nacionalidade Portuguesa',
      match: 'possible',
      reason: 'Depende de como a nacionalidade foi perdida. Quem a perdeu antes de 1981 por casamento ou por adquirir outra nacionalidade pode readquiri-la por declaração; nos demais casos, a via é mais restrita.',
    })
  }

  // Caso F — ex-colônias (DI-095: a via do DL 308-A/75 não consta mais da lei)
  if (casos.includes('F')) {
    suggestions.push({
      code: 'nacionalidade_ex_colonias',
      name: 'Nacionalidade — Ex-colônias',
      match: 'possible',
      reason: 'A via especial ligada à descolonização não consta mais da lei atual. O caso depende da data e das condições em que a família ficou em Portugal.',
    })
  }

  if (suggestions.length === 0) {
    suggestions.push({
      code: 'analise_personalizada',
      name: 'Análise Personalizada Necessária',
      match: 'weak',
      reason: 'O caso precisa de uma análise individual para identificar os caminhos disponíveis.',
    })
  }

  return suggestions
}

const MATCH_RANK: Record<PathwayMatch, number> = { strong: 0, possible: 1, weak: 2 }

/** Vias ordenadas da mais para a menos compatível (ordenação estável). */
export function rankPathways(pathways: Pathway[]): Pathway[] {
  return pathways
    .map((p, i) => ({ p, i }))
    .sort((a, b) => MATCH_RANK[a.p.match] - MATCH_RANK[b.p.match] || a.i - b.i)
    .map(({ p }) => p)
}
