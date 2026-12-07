import { describe, expect, it } from 'vitest'
import {
  NONE_OPTION_KEY,
  QUIZ_QUESTIONS,
  computeScore,
  getVisibleQuestions,
  isExclusiveOption,
  pruneAnswers,
  suggestVisas,
  toggleMultiAnswer,
  type QuizQuestion,
  type ShowIfRule,
  type VisaSuggestion,
} from './quiz-questions'

// ─── helpers ────────────────────────────────────────────────────────────────

type Answers = Record<string, string>

function question(
  key: string,
  fieldType: QuizQuestion['fieldType'],
  scores: number[],
  showIf?: ShowIfRule,
): QuizQuestion {
  return {
    key,
    themeCode: 'teste',
    themeName: 'Teste',
    themeColor: '#000000',
    fieldType,
    text: key,
    isRequired: true,
    showIf,
    options: scores.map((score) => ({ key: `s${score}`, label: String(score), score })),
  }
}

/** Pergunta única com opções de 0 a 100 pontos (máximo = 100). */
const PERCENT_QUESTIONS: QuizQuestion[] = [question('q', 'radio', [0, 34, 35, 59, 60, 100])]

const visibleKeys = (answers: Answers) => getVisibleQuestions(answers).map((q) => q.key)

const summary = (suggestions: VisaSuggestion[]) => suggestions.map((s) => [s.code, s.match])

const NAC = { processo_tipo: 'nacionalidade' } as const

// ─── computeScore: limiares de categoria ────────────────────────────────────

describe('computeScore — limiares de categoria', () => {
  it('59% é média e 60% é alta', () => {
    const at59 = computeScore({ q: 's59' }, PERCENT_QUESTIONS)
    const at60 = computeScore({ q: 's60' }, PERCENT_QUESTIONS)

    expect(at59).toMatchObject({ total: 59, max: 100, percentage: 59, category: 'media' })
    expect(at60).toMatchObject({ total: 60, max: 100, percentage: 60, category: 'alta' })
  })

  it('34% é baixa e 35% é média', () => {
    const at34 = computeScore({ q: 's34' }, PERCENT_QUESTIONS)
    const at35 = computeScore({ q: 's35' }, PERCENT_QUESTIONS)

    expect(at34).toMatchObject({ percentage: 34, category: 'baixa' })
    expect(at35).toMatchObject({ percentage: 35, category: 'media' })
  })

  it('arredonda o percentual antes de aplicar o limiar (59,5% → 60% → alta)', () => {
    const questions = [question('q1', 'radio', [0, 100]), question('q2', 'radio', [0, 19, 100])]

    const result = computeScore({ q1: 's100', q2: 's19' }, questions)

    expect(result).toMatchObject({ total: 119, max: 200, percentage: 60, category: 'alta' })
  })

  it('sem perguntas pontuáveis visíveis, o percentual é 0 e a categoria é baixa', () => {
    const result = computeScore({})

    expect(result).toMatchObject({ total: 0, max: 0, percentage: 0, category: 'baixa' })
  })

  it('pergunta visível sem resposta conta no máximo, mas não no total', () => {
    const questions = [question('q1', 'radio', [0, 50]), question('q2', 'radio', [0, 50])]

    const result = computeScore({ q1: 's50' }, questions)

    expect(result).toMatchObject({ total: 50, max: 100, percentage: 50 })
  })

  it('perguntas ocultas pela condição não entram no máximo', () => {
    const questions = [
      question('q1', 'radio', [0, 40]),
      question('q2', 'radio', [0, 60], { questionKey: 'q1', answerKey: 's0' }),
    ]

    const result = computeScore({ q1: 's40' }, questions)

    expect(result).toMatchObject({ total: 40, max: 40, percentage: 100 })
  })
})

// ─── computeScore: multiselect e bônus do caso E ───────────────────────────

describe('computeScore — multiselect e bônus do caso E', () => {
  it('ignora perguntas multiselect no total e no máximo', () => {
    const questions = [question('q1', 'radio', [0, 10]), question('m1', 'multiselect', [50, 80])]

    const result = computeScore({ q1: 's10', m1: 's50,s80' }, questions)

    expect(result).toMatchObject({ total: 10, max: 10, percentage: 100 })
  })

  it('caso E sozinho soma o bônus de base no meio da escala (35 de 70 → 50%, média; DI-101)', () => {
    const result = computeScore({ ...NAC, caso_tipo: 'E' })

    expect(result).toMatchObject({ total: 35, max: 70, percentage: 50, category: 'media' })
  })

  it('o bônus do caso E se soma às respostas de outros casos', () => {
    const withoutE = computeScore({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'menos_3_anos' })
    const withE = computeScore({ ...NAC, caso_tipo: 'B,E', b1_tempo_casamento: 'menos_3_anos' })

    expect(withoutE).toMatchObject({ total: 15, max: 60, percentage: 25, category: 'baixa' })
    expect(withE).toMatchObject({ total: 50, max: 130, percentage: 38, category: 'media' })
  })

  it('sem o caso E não há bônus', () => {
    const result = computeScore({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'mais_6_anos' })

    expect(result).toMatchObject({ total: 60, max: 60, percentage: 100, category: 'alta' })
  })
})

// ─── computeScore: perfis reais do quiz ─────────────────────────────────────

describe('computeScore — perfis do quiz', () => {
  it('caso A (pai/mãe, com documento, sem laços) → 60 de 75, alta', () => {
    const result = computeScore({
      ...NAC,
      caso_tipo: 'A',
      a1_antepassado: 'pai_mae',
      a2_documento: 'sim',
      a4_lacos: 'nao',
      a6_filiacao: 'natural',
    })

    expect(result).toMatchObject({ total: 60, max: 75, percentage: 80, category: 'alta' })
  })

  it('caso D (língua portuguesa, residência legal há 10 anos ou mais) → 100 de 100, alta', () => {
    const result = computeScore({
      ...NAC,
      caso_tipo: 'D',
      d1_situacao_legal: 'sim',
      d2b_nacionalidade: 'cplp_ue',
      d2_tempo_autorizacao: '10_ou_mais',
      d9_subsistencia: 'sim',
      d7_consultar_agora: 'nao',
      d8_filhos_portugal: 'nao',
    })

    expect(result).toMatchObject({ total: 100, max: 100, percentage: 100, category: 'alta' })
  })

  it('caso F (mudou antes de 1974) → 50%, média: a via especial saiu da lei (DI-095)', () => {
    const result = computeScore({
      ...NAC,
      caso_tipo: 'F',
      f1_mora_portugal: 'sim',
      f2_quando_mudou: 'antes_1974',
    })

    expect(result).toMatchObject({ total: 35, max: 70, percentage: 50, category: 'media' })
  })
})

// ─── getVisibleQuestions ────────────────────────────────────────────────────

describe('getVisibleQuestions', () => {
  it('sem respostas, só mostra a pergunta de roteamento', () => {
    expect(visibleKeys({})).toEqual(['processo_tipo'])
  })

  it('a seleção de caso só aparece para quem quer a nacionalidade', () => {
    expect(visibleKeys({ processo_tipo: 'visto' })).toEqual(['processo_tipo'])
    expect(visibleKeys({ ...NAC })).toEqual(['processo_tipo', 'caso_tipo'])
  })

  it('marcando só B, mostra apenas a pergunta do casamento', () => {
    expect(visibleKeys({ ...NAC, caso_tipo: 'B' })).toEqual([
      'processo_tipo',
      'caso_tipo',
      'b1_tempo_casamento',
    ])
  })

  it('multiselect em CSV abre as perguntas de cada caso marcado', () => {
    const keys = visibleKeys({ ...NAC, caso_tipo: 'A,B' })

    expect(keys).toEqual(expect.arrayContaining(['a1_antepassado', 'a6_filiacao', 'b1_tempo_casamento']))
    expect(keys).not.toContain('c1_maior_idade')
    expect(keys).not.toContain('d1_situacao_legal')
    expect(keys).not.toContain('f1_mora_portugal')
  })

  it('answerKey em lista: avô mostra documento e laços; "não sei" mostra genealogia', () => {
    const avo = visibleKeys({ ...NAC, caso_tipo: 'A', a1_antepassado: 'avo' })
    const naoSei = visibleKeys({ ...NAC, caso_tipo: 'A', a1_antepassado: 'nao_sei' })

    expect(avo).toEqual(expect.arrayContaining(['a2_documento', 'a4_lacos']))
    expect(avo).not.toContain('a5_genealogia')
    expect(naoSei).toContain('a5_genealogia')
    expect(naoSei).not.toContain('a2_documento')
    expect(naoSei).not.toContain('a4_lacos')
  })

  it('regra "any" da d7: aparece com AR (d1=sim) ou sem consulta prévia (d4=nao)', () => {
    const base = { ...NAC, caso_tipo: 'D' }

    expect(visibleKeys({ ...base, d1_situacao_legal: 'sim' })).toContain('d7_consultar_agora')
    expect(
      visibleKeys({ ...base, d1_situacao_legal: 'nao', d3_disposto_advogado: 'sim', d4_consultou_advogado: 'nao' }),
    ).toContain('d7_consultar_agora')
    expect(
      visibleKeys({ ...base, d1_situacao_legal: 'nao', d3_disposto_advogado: 'sim', d4_consultou_advogado: 'sim' }),
    ).not.toContain('d7_consultar_agora')
  })
})

// ─── suggestVisas ───────────────────────────────────────────────────────────

describe('suggestVisas — por caso', () => {
  it('não sugere nada fora do processo de nacionalidade', () => {
    expect(suggestVisas({ processo_tipo: 'visto' })).toEqual([])
    expect(suggestVisas({})).toEqual([])
  })

  it('caso A, 1.º grau: forte com documento, possível sem documento', () => {
    const base = { ...NAC, caso_tipo: 'A', a1_antepassado: 'pai_mae' }

    expect(summary(suggestVisas({ ...base, a2_documento: 'sim' }))).toEqual([
      ['nacionalidade_descendencia_1', 'strong'],
    ])
    expect(summary(suggestVisas({ ...base, a2_documento: 'nao' }))).toEqual([
      ['nacionalidade_descendencia_1', 'possible'],
    ])
  })

  it('caso A, 2.º grau: forte com documento e laços, possível com um deles, fraca sem nenhum', () => {
    const base = { ...NAC, caso_tipo: 'A', a1_antepassado: 'avo' }

    expect(summary(suggestVisas({ ...base, a2_documento: 'sim', a4_lacos: 'sim' }))).toEqual([
      ['nacionalidade_descendencia_2', 'strong'],
    ])
    expect(summary(suggestVisas({ ...base, a2_documento: 'nao', a4_lacos: 'sim' }))).toEqual([
      ['nacionalidade_descendencia_2', 'possible'],
    ])
    expect(summary(suggestVisas({ ...base, a2_documento: 'nao', a4_lacos: 'nao' }))).toEqual([
      ['nacionalidade_descendencia_2', 'weak'],
    ])
  })

  it('caso A sem saber o antepassado sugere pesquisa genealógica (fraca)', () => {
    expect(summary(suggestVisas({ ...NAC, caso_tipo: 'A', a1_antepassado: 'nao_sei' }))).toEqual([
      ['pesquisa_genealogica', 'weak'],
    ])
  })

  it('caso B: forte com mais de 6 anos, possível de 3 a 6 sem filhos, fraca com menos de 3', () => {
    expect(summary(suggestVisas({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'mais_6_anos' }))).toEqual([
      ['nacionalidade_casamento', 'strong'],
    ])
    expect(summary(suggestVisas({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: '3_a_6_anos', b2_filhos_comuns: 'sim' }))).toEqual([
      ['nacionalidade_casamento', 'strong'],
    ])
    expect(summary(suggestVisas({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: '3_a_6_anos', b2_filhos_comuns: 'nao' }))).toEqual([
      ['nacionalidade_casamento', 'possible'],
    ])
    expect(summary(suggestVisas({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'menos_3_anos' }))).toEqual([
      ['nacionalidade_casamento', 'weak'],
    ])
  })

  it('caso E sugere a reaquisição da nacionalidade (possível: depende de como foi perdida; DI-101)', () => {
    expect(summary(suggestVisas({ ...NAC, caso_tipo: 'E' }))).toEqual([['reaquisicao_nacionalidade', 'possible']])
  })

  it('caso F: possível antes e depois de 25/04/1974 (DI-095)', () => {
    const base = { ...NAC, caso_tipo: 'F', f1_mora_portugal: 'sim' }

    expect(summary(suggestVisas({ ...base, f2_quando_mudou: 'antes_1974' }))).toEqual([
      ['nacionalidade_ex_colonias', 'possible'],
    ])
    expect(suggestVisas({ ...base, f2_quando_mudou: 'antes_1974' })[0].reason).not.toMatch(/direitos especiais/)
    expect(summary(suggestVisas({ ...base, f2_quando_mudou: 'depois_1974' }))).toEqual([
      ['nacionalidade_ex_colonias', 'possible'],
    ])
  })

  it('vários casos geram uma sugestão por caso, na ordem A → F', () => {
    const result = suggestVisas({
      ...NAC,
      caso_tipo: 'E,B,A',
      a1_antepassado: 'pai_mae',
      a2_documento: 'sim',
      b1_tempo_casamento: 'mais_6_anos',
    })

    expect(result.map((s) => s.code)).toEqual([
      'nacionalidade_descendencia_1',
      'nacionalidade_casamento',
      'reaquisicao_nacionalidade',
    ])
  })

  it('nacionalidade sem nenhum caso marcado cai na avaliação individual (fraca)', () => {
    expect(summary(suggestVisas({ ...NAC }))).toEqual([['analise_personalizada', 'weak']])
  })

  it('toda sugestão tem nome e justificativa preenchidos', () => {
    const all = suggestVisas({
      ...NAC,
      caso_tipo: 'A,B,C,D,E,F',
      a1_antepassado: 'avo',
      b1_tempo_casamento: 'mais_3_anos',
      c3_progenitor_residencia: 'nao_sei',
      d1_situacao_legal: 'sim',
      f2_quando_mudou: 'depois_1974',
    })

    expect(all).toHaveLength(6)
    for (const s of all) {
      expect(s.name.trim()).not.toBe('')
      expect(s.reason.trim()).not.toBe('')
    }
  })
})

// ─── Lei n.º 37/81, republicada pela Lei Orgânica n.º 1/2026 ────────────────

const scoreOf = (answers: Answers) => {
  const { total, max, percentage, category } = computeScore(answers)
  return { total, max, percentage, category }
}

const onlyPathway = (answers: Answers) => {
  const suggestions = suggestVisas(answers)
  expect(suggestions).toHaveLength(1)
  return suggestions[0]
}

describe('caso_tipo — descendência', () => {
  const option = (key: string) => QUIZ_QUESTIONS.find((q) => q.key === 'caso_tipo')!.options!.find((o) => o.key === key)!

  it('a opção A não promete via própria ao trineto', () => {
    expect(option('A').label).toBe('Sou descendente de português(a) nato(a) (filho, neto, bisneto ou mais distante)')
    expect(option('A').label).not.toMatch(/trineto/i)
  })

  it('a opção de trisavô continua existindo, com a mesma pontuação', () => {
    const a1 = QUIZ_QUESTIONS.find((q) => q.key === 'a1_antepassado')!
    expect(a1.options!.map((o) => [o.key, o.score])).toEqual([
      ['pai_mae', 40],
      ['avo', 30],
      ['bisavo', 20],
      ['trisavo', 5],
      ['nao_sei', 0],
    ])
  })
})

describe('caso A — netos e bisnetos', () => {
  const neto = { ...NAC, caso_tipo: 'A', a1_antepassado: 'avo', a6_filiacao: 'natural' }
  const bisneto = { ...NAC, caso_tipo: 'A', a1_antepassado: 'bisavo', a6_filiacao: 'natural' }

  it('neto: a justificativa cita os laços, o teste, a declaração solene e os documentos (DI-093)', () => {
    const pathway = onlyPathway({ ...neto, a2_documento: 'sim', a4_lacos: 'sim' })

    expect(pathway).toMatchObject({
      code: 'nacionalidade_descendencia_2',
      name: 'Nacionalidade por Descendência (2.º grau)',
      match: 'strong',
    })
    expect(pathway.reason).toMatch(/laços com Portugal/)
    expect(pathway.reason).toMatch(/teste de cultura e história/)
    expect(pathway.reason).toMatch(/declaração solene/)
    expect(pathway.reason).toMatch(/documentos do antepassado/)
    expect(pathway.reason).toMatch(/presume-se o conhecimento da língua/)
  })

  it('a pergunta dos 5 anos só aparece para bisnetos, antes da filiação', () => {
    expect(visibleKeys(neto)).not.toContain('a7_residencia_5_anos')
    expect(visibleKeys({ ...NAC, caso_tipo: 'A', a1_antepassado: 'trisavo' })).not.toContain('a7_residencia_5_anos')

    const keys = visibleKeys(bisneto)
    expect(keys).toContain('a7_residencia_5_anos')
    expect(keys.indexOf('a7_residencia_5_anos')).toBeLessThan(keys.indexOf('a6_filiacao'))
  })

  it('bisneto com os 5 anos, documento e renda própria: forte e categoria alta', () => {
    const answers = { ...bisneto, a2_documento: 'sim', a4_lacos: 'nao', a7_residencia_5_anos: 'sim', a8_subsistencia: 'sim' }
    const pathway = onlyPathway(answers)

    expect(pathway).toMatchObject({
      code: 'nacionalidade_descendencia_2',
      name: 'Nacionalidade por Descendência (3.º grau)',
      match: 'strong',
      reason:
        'Você tem os 5 anos de residência legal exigidos para bisnetos. A lei também pede subsistência, teste e declaração solene, e a concessão é decisão do Governo.',
    })
    expect(scoreOf(answers)).toEqual({ total: 130, max: 165, percentage: 79, category: 'alta' })
  })

  it('bisneto com os 5 anos e documento, sem renda própria: possível (DI-094)', () => {
    for (const renda of ['nao', 'prefiro_nao']) {
      const pathway = onlyPathway({ ...bisneto, a2_documento: 'sim', a4_lacos: 'nao', a7_residencia_5_anos: 'sim', a8_subsistencia: renda })
      expect(pathway.match).toBe('possible')
      expect(pathway.reason).toMatch(/capacidade de subsistência/)
    }
  })

  it('a pergunta da renda só aparece para o bisneto com os 5 anos (netos não precisam dela)', () => {
    expect(visibleKeys({ ...bisneto, a7_residencia_5_anos: 'sim' })).toContain('a8_subsistencia')
    expect(visibleKeys({ ...bisneto, a7_residencia_5_anos: 'nao' })).not.toContain('a8_subsistencia')
    expect(visibleKeys(neto)).not.toContain('a8_subsistencia')
  })

  it('bisneto com os 5 anos e sem documento: possível', () => {
    const answers = { ...bisneto, a2_documento: 'nao', a3_interesse_docs: 'nao', a4_lacos: 'nao', a7_residencia_5_anos: 'sim' }

    expect(onlyPathway(answers).match).toBe('possible')
    expect(scoreOf(answers)).toEqual({ total: 110, max: 173, percentage: 64, category: 'alta' })
  })

  it('bisneto sem os 5 anos: fraca e categoria baixa, mesmo com documento e laços', () => {
    const answers = { ...bisneto, a2_documento: 'sim', a4_lacos: 'sim', a7_residencia_5_anos: 'nao' }
    const pathway = onlyPathway(answers)

    expect(pathway.match).toBe('weak')
    expect(pathway.reason).toBe(
      'Para bisnetos, a lei exige pelo menos 5 anos de residência legal em Portugal. Esse requisito ainda falta no seu caso.',
    )
    expect(scoreOf(answers)).toEqual({ total: 55, max: 165, percentage: 33, category: 'baixa' })
  })
})

describe('caso B — casamento e união estável (arts. 3.º e 9.º; DI-092)', () => {
  it('com mais de 6 anos e com menos de 3, a justificativa lembra do reconhecimento judicial da união estável', () => {
    expect(onlyPathway({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'mais_6_anos' }).reason).toMatch(/reconhecimento por um tribunal/)
    expect(onlyPathway({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'menos_3_anos' }).reason).toMatch(/reconhecimento por um tribunal/)
  })

  it('de 3 a 6 anos sem filhos portugueses: avisa da oposição por falta de laços', () => {
    const { reason } = onlyPathway({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: '3_a_6_anos', b2_filhos_comuns: 'nao' })
    expect(reason).toMatch(/oposição por falta de laços/)
    expect(reason).toMatch(/subsistência/)
  })

  it('a pergunta dos filhos só aparece na faixa de 3 a 6 anos', () => {
    expect(visibleKeys({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: '3_a_6_anos' })).toContain('b2_filhos_comuns')
    expect(visibleKeys({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'mais_6_anos' })).not.toContain('b2_filhos_comuns')
    expect(visibleKeys({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'menos_3_anos' })).not.toContain('b2_filhos_comuns')
  })

  it('com as perguntas antigas (banco antes da migration), "mais de 3 anos" vale a opção gravada', () => {
    const oldB1 = {
      ...QUIZ_QUESTIONS.find((q) => q.key === 'b1_tempo_casamento')!,
      options: [
        { key: 'mais_3_anos', label: 'Há mais de 3 anos', score: 60 },
        { key: 'menos_3_anos', label: 'Há menos de 3 anos', score: 15 },
      ],
    }
    const oldQuestions = QUIZ_QUESTIONS.map((q) => (q.key === 'b1_tempo_casamento' ? oldB1 : q))
    const { total, max, percentage } = computeScore({ ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'mais_3_anos' }, oldQuestions)
    expect({ total, max, percentage }).toEqual({ total: 60, max: 60, percentage: 100 })
  })

  it('resposta antiga "mais de 3 anos" é lida como 3 a 6 anos (possível, 35 de 60)', () => {
    const answers = { ...NAC, caso_tipo: 'B', b1_tempo_casamento: 'mais_3_anos' }
    expect(onlyPathway(answers).match).toBe('possible')
    expect(scoreOf(answers)).toEqual({ total: 35, max: 60, percentage: 58, category: 'media' })
  })
})

describe('caso C — nascido em Portugal', () => {
  const adult = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'sim', c2_mora_portugal: 'sim' }
  const minor = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'nao' }
  const minorReason =
    'Menores nascidos em Portugal podem pedir se um dos pais tem hoje 5 anos de residência legal e o menor frequenta a escola. A partir dos 16 anos, também há declaração solene. O pedido é gratuito.'

  it('a pergunta sobre o pai ou a mãe aparece logo depois de c2, e o menor não passa por c2', () => {
    expect(visibleKeys(adult)).toEqual([
      'processo_tipo',
      'caso_tipo',
      'c1_maior_idade',
      'c2_mora_portugal',
      'c3_progenitor_residencia',
    ])
    expect(visibleKeys(minor)).toEqual(['processo_tipo', 'caso_tipo', 'c1_maior_idade', 'c3_progenitor_residencia'])
  })

  it('"sim": forte e categoria alta', () => {
    const answers = { ...adult, c3_progenitor_residencia: 'sim' }
    const pathway = onlyPathway(answers)

    expect(pathway).toMatchObject({
      code: 'nacionalidade_nascimento',
      name: 'Nacionalidade por Nascimento em Portugal',
      match: 'strong',
    })
    expect(pathway.reason).toMatch(/essa condição parece cumprida/)
    expect(scoreOf(answers)).toEqual({ total: 80, max: 80, percentage: 100, category: 'alta' })
  })

  it('"não sei": possível e categoria média', () => {
    const answers = { ...adult, c3_progenitor_residencia: 'nao_sei' }
    const pathway = onlyPathway(answers)

    expect(pathway.match).toBe('possible')
    expect(pathway.reason).toMatch(/Vale confirmar isso com documentos da família/)
    expect(scoreOf(answers)).toEqual({ total: 45, max: 80, percentage: 56, category: 'media' })
  })

  it('"não": fraca e categoria baixa; nascer em Portugal não basta', () => {
    const answers = { ...adult, c3_progenitor_residencia: 'nao' }
    const pathway = onlyPathway(answers)

    expect(pathway.match).toBe('weak')
    expect(pathway.reason).toMatch(/^Nascer em Portugal, sozinho, não basta/)
    expect(scoreOf(answers)).toEqual({ total: 20, max: 80, percentage: 25, category: 'baixa' })
  })

  it('menor de idade com "não" ou "não sei": possível, com a regra dos menores', () => {
    const nao = { ...minor, c3_progenitor_residencia: 'nao' }
    const naoSei = { ...minor, c3_progenitor_residencia: 'nao_sei' }

    expect(onlyPathway(nao)).toMatchObject({ match: 'possible', reason: minorReason })
    expect(onlyPathway(naoSei)).toMatchObject({ match: 'possible', reason: minorReason })
    expect(scoreOf(nao)).toEqual({ total: 15, max: 75, percentage: 20, category: 'baixa' })
    expect(scoreOf(naoSei)).toEqual({ total: 40, max: 75, percentage: 53, category: 'media' })
  })

  it('menor de idade com "sim": forte, sem a regra dos menores', () => {
    const answers = { ...minor, c3_progenitor_residencia: 'sim' }
    const pathway = onlyPathway(answers)

    expect(pathway.match).toBe('strong')
    expect(pathway.reason).not.toBe(minorReason)
    expect(scoreOf(answers)).toEqual({ total: 75, max: 75, percentage: 100, category: 'alta' })
  })
})

describe('caso D — tempo de residência legal', () => {
  const base = { ...NAC, caso_tipo: 'D', d1_situacao_legal: 'sim', d7_consultar_agora: 'nao', d8_filhos_portugal: 'nao' }

  it('a nacionalidade, o tempo e a renda aparecem com residência regularizada, nessa ordem (DI-096)', () => {
    const keys = visibleKeys(base)
    expect(keys.indexOf('d2b_nacionalidade')).toBeLessThan(keys.indexOf('d2_tempo_autorizacao'))
    expect(keys.indexOf('d2_tempo_autorizacao')).toBeLessThan(keys.indexOf('d9_subsistencia'))
    expect(visibleKeys({ ...base, d1_situacao_legal: 'nao' })).not.toContain('d2b_nacionalidade')
  })

  it('menos de 4 anos, língua portuguesa: possível e categoria média', () => {
    const answers = { ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: 'menos_4' }
    const pathway = onlyPathway(answers)

    expect(pathway).toMatchObject({ code: 'naturalizacao_residencia', match: 'possible' })
    expect(pathway.reason).toMatch(/7 anos de residência legal/)
    expect(pathway.reason).toMatch(/10 anos para os demais/)
    expect(pathway.reason).not.toMatch(/5 anos/)
    expect(scoreOf(answers)).toEqual({ total: 40, max: 100, percentage: 40, category: 'media' })
  })

  it('7 a 9 anos, língua portuguesa ou UE, com renda: forte e categoria alta', () => {
    const answers = { ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: '7_a_9', d9_subsistencia: 'sim' }
    const pathway = onlyPathway(answers)

    expect(pathway.match).toBe('strong')
    expect(pathway.reason).toMatch(/tempo de residência legal exigido/)
    expect(pathway.reason).toMatch(/teste de conhecimentos e declaração solene/)
    expect(scoreOf(answers)).toEqual({ total: 80, max: 100, percentage: 80, category: 'alta' })
  })

  it('prazo cumprido sem renda própria: possível (DI-094)', () => {
    const pathway = onlyPathway({ ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: '10_ou_mais', d9_subsistencia: 'nao' })
    expect(pathway.match).toBe('possible')
    expect(pathway.reason).toMatch(/capacidade de subsistência/)
  })

  it('apátrida: 4 anos bastam, sem exigir renda, e o pedido é gratuito (DI-096)', () => {
    const pathway = onlyPathway({ ...base, d2b_nacionalidade: 'apatrida', d2_tempo_autorizacao: '4_a_6', d9_subsistencia: 'nao' })
    expect(pathway.match).toBe('strong')
    expect(pathway.reason).toMatch(/gratuito/)
    expect(onlyPathway({ ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: '4_a_6' }).match).toBe('possible')
  })

  it('resposta antiga "menos de 5 anos" é lida como menos de 4 anos', () => {
    const answers = { ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: 'menos_5' }
    expect(onlyPathway(answers).match).toBe('possible')
    expect(scoreOf(answers)).toEqual({ total: 40, max: 100, percentage: 40, category: 'media' })
  })

  it('7 a 9 anos, outra nacionalidade: possível e categoria média', () => {
    const answers = { ...base, d2b_nacionalidade: 'outra', d2_tempo_autorizacao: '7_a_9' }

    expect(onlyPathway(answers).match).toBe('possible')
    expect(scoreOf(answers)).toEqual({ total: 55, max: 100, percentage: 55, category: 'media' })
  })

  it('10 anos ou mais: forte para qualquer nacionalidade', () => {
    expect(onlyPathway({ ...base, d2_tempo_autorizacao: '10_ou_mais' }).match).toBe('strong')
  })

  it('prontidão e filhos em Portugal têm score 0 em todas as opções, e as perguntas continuam', () => {
    for (const key of [
      'd3_disposto_advogado',
      'd4_consultou_advogado',
      'd6_preparado_financeiro',
      'd7_consultar_agora',
      'd8_filhos_portugal',
    ]) {
      const options = QUIZ_QUESTIONS.find((q) => q.key === key)!.options!
      expect(options.length, key).toBeGreaterThan(0)
      expect(options.every((o) => o.score === 0), key).toBe(true)
    }
  })

  describe('com d7 e d8 em "sim", a categoria depende só do prazo legal', () => {
    const ready = { ...base, d7_consultar_agora: 'sim', d8_filhos_portugal: 'sim' }

    it('menos de 4 anos não fica "alta"', () => {
      expect(scoreOf({ ...ready, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: 'menos_4' })).toEqual({
        total: 40,
        max: 100,
        percentage: 40,
        category: 'media',
      })
    })

    it('7 a 9 anos com outra nacionalidade não fica "alta"', () => {
      expect(scoreOf({ ...ready, d2_tempo_autorizacao: '7_a_9', d2b_nacionalidade: 'outra' })).toEqual({
        total: 55,
        max: 100,
        percentage: 55,
        category: 'media',
      })
    })

    it('7 a 9 anos com língua portuguesa ou UE continua "alta"', () => {
      expect(scoreOf({ ...ready, d2_tempo_autorizacao: '7_a_9', d2b_nacionalidade: 'cplp_ue' })).toEqual({
        total: 80,
        max: 100,
        percentage: 80,
        category: 'alta',
      })
    })

    it('10 anos ou mais continua "alta"', () => {
      expect(scoreOf({ ...ready, d2b_nacionalidade: 'outra', d2_tempo_autorizacao: '10_ou_mais' })).toEqual({
        total: 75,
        max: 100,
        percentage: 75,
        category: 'alta',
      })
    })
  })

  describe('sem Autorização de Residência, com todas as perguntas de prontidão em "sim", fica "baixa"', () => {
    const noResidence = {
      ...NAC,
      caso_tipo: 'D',
      d1_situacao_legal: 'nao',
      d3_disposto_advogado: 'sim',
      d8_filhos_portugal: 'sim',
    }

    it('quem já consultou um advogado (d4, d5 e d6 visíveis)', () => {
      const answers = {
        ...noResidence,
        d4_consultou_advogado: 'sim',
        d5_motivo_nao_contratou: 'era_caro',
        d6_preparado_financeiro: 'sim',
      }

      expect(visibleKeys(answers)).toEqual(expect.arrayContaining(['d3_disposto_advogado', 'd4_consultou_advogado', 'd6_preparado_financeiro', 'd8_filhos_portugal']))
      expect(scoreOf(answers)).toEqual({ total: 0, max: 15, percentage: 0, category: 'baixa' })
    })

    it('quem ainda não consultou (d7 visível)', () => {
      const answers = { ...noResidence, d4_consultou_advogado: 'nao', d7_consultar_agora: 'sim' }

      expect(visibleKeys(answers)).toContain('d7_consultar_agora')
      expect(scoreOf(answers)).toEqual({ total: 0, max: 15, percentage: 0, category: 'baixa' })
    })
  })

  it('sem Autorização de Residência: fraca, mesmo com o tempo marcado', () => {
    const pathway = onlyPathway({ ...base, d1_situacao_legal: 'nao', d2_tempo_autorizacao: '10_ou_mais' })

    expect(pathway.match).toBe('weak')
    expect(pathway.reason).toMatch(/^Primeiro passo: regularizar sua situação na AIMA/)
  })
})

describe('respostas gravadas com o modelo antigo', () => {
  it('"mais_5" e "menos_5" ficam possíveis e a opção desconhecida não pontua', () => {
    const base = { ...NAC, caso_tipo: 'D', d1_situacao_legal: 'sim', d7_consultar_agora: 'nao', d8_filhos_portugal: 'nao' }

    for (const tempo of ['mais_5', 'menos_5']) {
      const answers = { ...base, d2_tempo_autorizacao: tempo }
      expect(onlyPathway(answers).match).toBe('possible')
      expect(scoreOf(answers)).toEqual({ total: 15, max: 100, percentage: 15, category: 'baixa' })
    }
  })

  it('nascido em Portugal sem a resposta nova segue o ramo de "não sei"', () => {
    const answers = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'sim', c2_mora_portugal: 'sim', c3_tempo_portugal: '5_ou_mais' }
    const answered = onlyPathway({ ...answers, c3_progenitor_residencia: 'nao_sei' })

    expect(onlyPathway(answers)).toEqual(answered)
    expect(onlyPathway(answers).match).toBe('possible')
    expect(scoreOf(answers)).toEqual({ total: 5, max: 80, percentage: 6, category: 'baixa' })
    expect(pruneAnswers(answers).c3_tempo_portugal).toBe('5_ou_mais')
  })

  it('menor nascido em Portugal sem a resposta nova mantém a regra de menores', () => {
    const answers = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'nao' }

    expect(onlyPathway(answers)).toEqual(onlyPathway({ ...answers, c3_progenitor_residencia: 'nao_sei' }))
    expect(onlyPathway(answers)).toMatchObject({
      match: 'possible',
      reason:
        'Menores nascidos em Portugal podem pedir se um dos pais tem hoje 5 anos de residência legal e o menor frequenta a escola. A partir dos 16 anos, também há declaração solene. O pedido é gratuito.',
    })
  })

  it('bisneto sem a resposta dos 5 anos fica possível e é convidado a confirmar, com ou sem documento', () => {
    const reason = 'Para bisnetos, a lei exige pelo menos 5 anos de residência legal em Portugal. Confirme se você já tem esse tempo.'
    const base = { ...NAC, caso_tipo: 'A', a1_antepassado: 'bisavo', a4_lacos: 'sim' }

    for (const documento of ['sim', 'nao']) {
      expect(onlyPathway({ ...base, a2_documento: documento })).toMatchObject({ match: 'possible', reason })
    }
    expect(scoreOf({ ...base, a2_documento: 'sim' })).toEqual({ total: 55, max: 165, percentage: 33, category: 'baixa' })
  })
})

// ─── DI-075: "Nenhuma destas situações" ─────────────────────────────────────

describe('caso_tipo — opção exclusiva "Nenhuma destas situações" (DI-075)', () => {
  const casoTipo = QUIZ_QUESTIONS.find((q) => q.key === 'caso_tipo')!
  const options = casoTipo.options!

  it('existe, é a última opção, não pontua e é exclusiva', () => {
    const last = options[options.length - 1]
    expect(last).toMatchObject({ key: NONE_OPTION_KEY, label: 'Nenhuma destas situações', score: 0 })
    expect(isExclusiveOption(last)).toBe(true)
    expect(options.filter(isExclusiveOption)).toHaveLength(1)
  })

  it('vale pela chave mesmo sem o campo isExclusive (linhas do banco)', () => {
    expect(isExclusiveOption({ key: 'nenhum' })).toBe(true)
    expect(isExclusiveOption({ key: 'A' })).toBe(false)
    expect(isExclusiveOption({ key: 'outra', isExclusive: true })).toBe(true)
  })

  it('marcar a exclusiva desmarca as outras; marcar outra desmarca a exclusiva', () => {
    expect(toggleMultiAnswer(options, ['A', 'D'], 'nenhum')).toEqual(['nenhum'])
    expect(toggleMultiAnswer(options, ['nenhum'], 'B')).toEqual(['B'])
    expect(toggleMultiAnswer(options, ['nenhum'], 'nenhum')).toEqual([])
    expect(toggleMultiAnswer(options, ['A'], 'D')).toEqual(['A', 'D'])
    expect(toggleMultiAnswer(options, ['A', 'D'], 'A')).toEqual(['D'])
  })

  it('funciona com opções vindas do banco (sem isExclusive)', () => {
    const fromDb = options.map(({ key, label, score }) => ({ key, label, score }))
    expect(toggleMultiAnswer(fromDb, ['A'], 'nenhum')).toEqual(['nenhum'])
  })

  it('só "nenhum": nenhuma pergunta de caso, avaliação individual e sem bônus', () => {
    const answers = { ...NAC, caso_tipo: NONE_OPTION_KEY }
    expect(getVisibleQuestions(answers).map((q) => q.key)).toEqual(['processo_tipo', 'caso_tipo'])
    expect(summary(suggestVisas(answers))).toEqual([['analise_personalizada', 'weak']])
    expect(computeScore(answers)).toMatchObject({ total: 0, max: 0, percentage: 0, category: 'baixa' })
  })
})
