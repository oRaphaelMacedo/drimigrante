// Testes Deno: deno test --no-config supabase/functions
// Paridade entre _shared/pathways.ts (servidor) e src/data/quiz-questions.ts (front).

import { assert, assertEquals } from './test-asserts.ts'
import {
  getVisibleKeys,
  normalizeAnswers,
  pruneAnswers,
  QUESTION_CATALOG,
  suggestPathways,
} from './pathways.ts'
import {
  getVisibleQuestions,
  QUIZ_QUESTIONS,
  suggestVisas,
} from '../../../src/data/quiz-questions.ts'

// Gerador pseudoaleatório determinístico (mulberry32).
function rng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Simula o quiz: responde as perguntas visíveis na ordem, como o usuário faria. */
function randomConsistentAnswers(next: () => number): Record<string, string> {
  const answers: Record<string, string> = {}
  for (let guard = 0; guard < 50; guard++) {
    const pending = getVisibleQuestions(answers).filter((q) => answers[q.key] === undefined)
    if (pending.length === 0) break
    const q = pending[0]
    const keys = (q.options ?? []).map((o) => o.key)
    if (q.key === 'processo_tipo') {
      answers[q.key] = next() < 0.85 ? 'nacionalidade' : keys[Math.floor(next() * keys.length)]
    } else if (q.fieldType === 'multiselect') {
      const picked = keys.filter(() => next() < 0.35)
      answers[q.key] = (picked.length ? picked : [keys[Math.floor(next() * keys.length)]]).join(',')
    } else {
      answers[q.key] = keys[Math.floor(next() * keys.length)]
    }
  }
  return answers
}

Deno.test('catálogo espelha as chaves e opções de QUIZ_QUESTIONS', () => {
  assertEquals(
    QUESTION_CATALOG.map((q) => q.key),
    QUIZ_QUESTIONS.map((q) => q.key),
  )
  for (const q of QUIZ_QUESTIONS) {
    const mirror = QUESTION_CATALOG.find((c) => c.key === q.key)!
    assertEquals(Object.keys(mirror.options).sort(), (q.options ?? []).map((o) => o.key).sort(), q.key)
    assertEquals(!!mirror.multi, q.fieldType === 'multiselect', q.key)
  }
})

Deno.test('suggestPathways tem paridade com suggestVisas (código, nome e match) em 3000 perfis', () => {
  const next = rng(20261016)
  for (let i = 0; i < 3000; i++) {
    const answers = randomConsistentAnswers(next)
    // Perfis gerados pelo próprio fluxo: visibilidade igual nas duas implementações.
    assertEquals(
      getVisibleKeys(answers),
      getVisibleQuestions(answers).map((q) => q.key),
      JSON.stringify(answers),
    )
    const server = suggestPathways(answers).map(({ code, name, match }) => ({ code, name, match }))
    const client = suggestVisas(answers).map(({ code, name, match }) => ({ code, name, match }))
    assertEquals(server, client, JSON.stringify(answers))
  }
})

const NAC = { processo_tipo: 'nacionalidade' }

/** Via única do perfil, comparando código, nome e match com o front. */
function pathwayOf(answers: Record<string, string>) {
  const pathways = suggestPathways(answers)
  assertEquals(pathways.length, 1, JSON.stringify(answers))
  const [client] = suggestVisas(answers)
  assertEquals(
    { code: pathways[0].code, name: pathways[0].name, match: pathways[0].match },
    { code: client.code, name: client.name, match: client.match },
    JSON.stringify(answers),
  )
  return pathways[0]
}

Deno.test('catálogo: rótulos das perguntas da lei de 2026', () => {
  const catalog = (key: string) => QUESTION_CATALOG.find((q) => q.key === key)!
  assertEquals(catalog('caso_tipo').options.A, 'Descendente (filho, neto, bisneto ou mais distante) de português(a) nato(a)')
  assertEquals(catalog('a7_residencia_5_anos').label, 'Tem residência legal em Portugal há pelo menos 5 anos')
  assertEquals(
    catalog('c3_progenitor_residencia').label,
    'Na data do nascimento, pai ou mãe residia legalmente em Portugal havia 5 anos, ou nasceu e morava no país',
  )
  assertEquals(catalog('d2_tempo_autorizacao').label, 'Tempo de residência legal em Portugal (só períodos com título)')
  assertEquals(catalog('d2b_nacionalidade').label, 'Nacionalidade para o prazo de residência')
  assertEquals(QUESTION_CATALOG.some((q) => q.key === 'c3_tempo_portugal'), false)
  // A nacionalidade vem antes do tempo (o prazo depende dela; DI-096).
  const keys = QUESTION_CATALOG.map((q) => q.key)
  assert(keys.indexOf('d2b_nacionalidade') < keys.indexOf('d2_tempo_autorizacao'))
})

Deno.test('bisneto: 5 anos, documento e renda é forte; sem renda ou sem documento é possível; sem os 5 anos é fraca', () => {
  const base = { ...NAC, caso_tipo: 'A', a1_antepassado: 'bisavo' }
  const strong = pathwayOf({ ...base, a2_documento: 'sim', a7_residencia_5_anos: 'sim', a8_subsistencia: 'sim' })
  assertEquals(strong.match, 'strong')
  assertEquals(strong.name, 'Nacionalidade por Descendência (3.º grau)')
  assert(strong.reason.includes('declaração solene'), strong.reason)
  assertEquals(pathwayOf({ ...base, a2_documento: 'nao', a7_residencia_5_anos: 'sim', a8_subsistencia: 'sim' }).match, 'possible')
  for (const renda of ['nao', 'prefiro_nao']) {
    const semRenda = pathwayOf({ ...base, a2_documento: 'sim', a7_residencia_5_anos: 'sim', a8_subsistencia: renda })
    assertEquals(semRenda.match, 'possible')
    assert(semRenda.reason.includes('subsistência'), semRenda.reason)
  }
  // Diagnóstico anterior à pergunta de renda: mantém o match que tinha.
  assertEquals(pathwayOf({ ...base, a2_documento: 'sim', a7_residencia_5_anos: 'sim' }).match, 'strong')

  const weak = pathwayOf({ ...base, a2_documento: 'sim', a4_lacos: 'sim', a7_residencia_5_anos: 'nao' })
  assertEquals(weak.match, 'weak')
  assert(weak.reason.includes('pelo menos 5 anos de residência legal'), weak.reason)
})

Deno.test('neto: a via cita laços, teste, declaração solene, documentos e a presunção da língua', () => {
  const { match, reason } = pathwayOf({ ...NAC, caso_tipo: 'A', a1_antepassado: 'avo', a2_documento: 'sim', a4_lacos: 'sim' })
  assertEquals(match, 'strong')
  for (const trecho of ['laços', 'teste de cultura e história', 'declaração solene', 'documentos do antepassado', 'presume-se a língua']) {
    assert(reason.includes(trecho), reason)
  }
  assert(reason.length <= 200, `reason com ${reason.length} caracteres`)
})

Deno.test('casamento: mais de 6 anos ou filhos portugueses é forte; 3 a 6 sem filhos é possível; menos de 3 é fraco', () => {
  const base = { ...NAC, caso_tipo: 'B' }
  assertEquals(pathwayOf({ ...base, b1_tempo_casamento: 'mais_6_anos' }).match, 'strong')
  assertEquals(pathwayOf({ ...base, b1_tempo_casamento: '3_a_6_anos', b2_filhos_comuns: 'sim' }).match, 'strong')
  const possible = pathwayOf({ ...base, b1_tempo_casamento: '3_a_6_anos', b2_filhos_comuns: 'nao' })
  assertEquals(possible.match, 'possible')
  assert(possible.reason.includes('oposição por falta de laços'), possible.reason)
  assert(possible.reason.includes('subsistência'), possible.reason)
  const weak = pathwayOf({ ...base, b1_tempo_casamento: 'menos_3_anos' })
  assertEquals(weak.match, 'weak')
  assert(weak.reason.endsWith('Na união estável, a lei também exige o reconhecimento por um tribunal.'), weak.reason)
  // Resposta antiga ("mais de 3 anos") é lida como a faixa de 3 a 6 anos.
  assertEquals(pathwayOf({ ...base, b1_tempo_casamento: 'mais_3_anos' }).match, 'possible')
})

Deno.test('nascido em Portugal: as três respostas e o menor de idade', () => {
  const adult = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'sim', c2_mora_portugal: 'sim' }
  const minor = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'nao' }
  const sim = pathwayOf({ ...adult, c3_progenitor_residencia: 'sim' })
  assertEquals(sim.match, 'strong')
  assertEquals(sim.name, 'Nacionalidade por Nascimento em Portugal')
  assertEquals(pathwayOf({ ...adult, c3_progenitor_residencia: 'nao_sei' }).match, 'possible')
  assertEquals(pathwayOf({ ...adult, c3_progenitor_residencia: 'nao' }).match, 'weak')

  for (const answer of ['nao', 'nao_sei']) {
    const { match, reason } = pathwayOf({ ...minor, c3_progenitor_residencia: answer })
    assertEquals(match, 'possible')
    assert(reason.startsWith('Menor nascido em Portugal'), reason)
    assert(reason.includes('16 anos'), reason)
  }
  assertEquals(pathwayOf({ ...minor, c3_progenitor_residencia: 'sim' }).match, 'strong')
})

Deno.test('residência: 7 anos com língua portuguesa ou UE, 10 para os demais e 4 para apátridas', () => {
  const base = { ...NAC, caso_tipo: 'D', d1_situacao_legal: 'sim', d9_subsistencia: 'sim' }
  assertEquals(pathwayOf({ ...base, d2b_nacionalidade: 'outra', d2_tempo_autorizacao: '10_ou_mais' }).match, 'strong')
  assertEquals(pathwayOf({ ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: '7_a_9' }).match, 'strong')
  assertEquals(pathwayOf({ ...base, d2b_nacionalidade: 'outra', d2_tempo_autorizacao: '7_a_9' }).match, 'possible')
  assertEquals(pathwayOf({ ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: '4_a_6' }).match, 'possible')
  const apatrida = pathwayOf({ ...base, d2b_nacionalidade: 'apatrida', d2_tempo_autorizacao: '4_a_6' })
  assertEquals(apatrida.match, 'strong')
  assert(apatrida.reason.includes('gratuito'), apatrida.reason)
  // Apátrida não precisa da subsistência (art. 6.º, n.º 3).
  assertEquals(pathwayOf({ ...base, d2b_nacionalidade: 'apatrida', d2_tempo_autorizacao: '4_a_6', d9_subsistencia: 'nao' }).match, 'strong')
  assertEquals(pathwayOf({ ...base, d2b_nacionalidade: 'apatrida', d2_tempo_autorizacao: 'menos_4' }).match, 'possible')

  const possible = pathwayOf({ ...base, d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: 'menos_4' })
  assertEquals(possible.match, 'possible')
  assert(!possible.reason.includes('5 anos'), possible.reason)
  assertEquals(pathwayOf({ ...base, d1_situacao_legal: 'nao' }).match, 'weak')
})

Deno.test('residência: prazo cumprido sem renda própria não é forte; diagnóstico antigo sem a pergunta mantém o match', () => {
  const base = { ...NAC, caso_tipo: 'D', d1_situacao_legal: 'sim', d2b_nacionalidade: 'cplp_ue', d2_tempo_autorizacao: '10_ou_mais' }
  for (const renda of ['nao', 'prefiro_nao']) {
    const semRenda = pathwayOf({ ...base, d9_subsistencia: renda })
    assertEquals(semRenda.match, 'possible')
    assert(semRenda.reason.includes('subsistência'), semRenda.reason)
  }
  assertEquals(pathwayOf(base).match, 'strong')
})

Deno.test('perda da nacionalidade e ex-colônias não saem fortes (DI-095, DI-101)', () => {
  assertEquals(pathwayOf({ ...NAC, caso_tipo: 'E' }).match, 'possible')
  for (const quando of ['antes_1974', 'depois_1974']) {
    const f = pathwayOf({ ...NAC, caso_tipo: 'F', f1_mora_portugal: 'sim', f2_quando_mudou: quando })
    assertEquals(f.match, 'possible')
    assert(!/direitos especiais|boas chances/i.test(f.reason), f.reason)
  }
})

Deno.test('respostas do modelo antigo não quebram: caem nos ramos possible e weak', () => {
  const base = { ...NAC, caso_tipo: 'D', d1_situacao_legal: 'sim' }
  assertEquals(pathwayOf({ ...base, d2_tempo_autorizacao: 'mais_5' }).match, 'possible')
  assertEquals(pathwayOf({ ...base, d2_tempo_autorizacao: 'menos_5' }).match, 'possible')
  assertEquals(pathwayOf({ ...base, d2_tempo_autorizacao: 'menos_5', d2b_nacionalidade: 'apatrida' }).match, 'possible')
  assertEquals(pathwayOf({ ...base, d2_tempo_autorizacao: '7_a_9', d2b_nacionalidade: 'cplp_ue' }).match, 'strong')

  const legacyC = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'sim', c2_mora_portugal: 'sim', c3_tempo_portugal: '5_ou_mais' }
  assertEquals(pathwayOf(legacyC), pathwayOf({ ...legacyC, c3_progenitor_residencia: 'nao_sei' }))
  assertEquals(pathwayOf(legacyC).match, 'possible')
  assertEquals(pruneAnswers(legacyC).c3_tempo_portugal, undefined)

  const legacyMinor = { ...NAC, caso_tipo: 'C', c1_maior_idade: 'nao' }
  assertEquals(pathwayOf(legacyMinor).match, 'possible')
  assert(pathwayOf(legacyMinor).reason.startsWith('Menor nascido em Portugal'), pathwayOf(legacyMinor).reason)

  const legacyBisneto = { ...NAC, caso_tipo: 'A', a1_antepassado: 'bisavo' }
  for (const documento of ['sim', 'nao']) {
    const { match, reason } = pathwayOf({ ...legacyBisneto, a2_documento: documento })
    assertEquals(match, 'possible')
    assertEquals(
      reason,
      'Para bisnetos, a lei exige pelo menos 5 anos de residência legal em Portugal. É preciso confirmar se a pessoa já tem esse tempo.',
    )
  }
})

Deno.test('textos das vias não prometem advogados nem serviços da plataforma', () => {
  const next = rng(7)
  for (let i = 0; i < 500; i++) {
    for (const p of suggestPathways(randomConsistentAnswers(next))) {
      assert(!/advogad/i.test(p.reason), p.reason)
      assert(!/nosso|podemos/i.test(p.reason), p.reason)
    }
  }
})

Deno.test('pruneAnswers descarta respostas de ramos abandonados', () => {
  // Marcou A → "não sei", depois trocou para só B: a5 e a1 não valem mais.
  const answers = {
    processo_tipo: 'nacionalidade',
    caso_tipo: 'B',
    a1_antepassado: 'nao_sei',
    a5_genealogia: 'sim',
    b1_tempo_casamento: 'mais_6_anos',
  }
  assertEquals(pruneAnswers(answers), {
    processo_tipo: 'nacionalidade',
    caso_tipo: 'B',
    b1_tempo_casamento: 'mais_6_anos',
  })
})

Deno.test('normalizeAnswers aceita arrays (legado) e ignora valores não textuais', () => {
  assertEquals(
    normalizeAnswers({ caso_tipo: ['A', 'B'], dev: true, n: 3, vazio: '  ', obj: { x: 1 } }),
    { caso_tipo: 'A,B', n: '3' },
  )
  assertEquals(normalizeAnswers(null), {})
  assertEquals(normalizeAnswers(['x']), {})
})
