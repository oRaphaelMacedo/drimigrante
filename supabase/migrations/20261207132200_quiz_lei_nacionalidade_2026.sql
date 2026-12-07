-- =====================================================
-- 20261207132200_quiz_lei_nacionalidade_2026 — seed do quiz gerado por scripts/generate-quiz-seed.mjs
-- a partir de src/data/quiz-questions.ts (7 temas, 27 perguntas, 73 opções).
--
-- STATUS: NÃO APLICADA. Revise e aplique só pelo processo de release
-- (docs/operacao/release.md).
--
-- Lei Orgânica n.º 1/2026 (cards DI-090 a DI-102 em docs/backlog/CARDS.md).
-- Ordem de release (docs/operacao/release.md, seção 3.1): functions
-- compute-eligibility, generate-explanation e chat-completion → esta migration →
-- merge do front, na mesma sessão. O código novo pontua a resposta antiga pela
-- opção gravada enquanto o banco ainda não tem a migration, então a janela entre
-- as functions e a migration não zera o score.
--
-- NÃO destrutivo: upsert por chave natural (form_themes.code,
-- form_questions.question_key, form_question_options(question_id, option_key))
-- e is_active = FALSE para o que saiu do código. Nada de TRUNCATE nem DELETE:
-- assessments referencia form_questions, e um TRUNCATE ... CASCADE apagaria
-- os diagnósticos.
-- Sobrescreve edições feitas pelo admin nas perguntas e opções que existem no
-- código. O snapshot do passo 1 permite voltar pelo Histórico do admin.
-- Aplicar de novo deixa o quiz igual (só grava outro snapshot).
-- =====================================================
-- gerado-por: scripts/generate-quiz-seed.mjs
-- quiz-seed-sha256: d4a7693127914032735b0f28897a54bd17285dcbf5cf9de42293b9acb2d37826

BEGIN;

-- 1. Snapshot para rollback (mesmo formato de snapshot_quiz_version), só se já houver quiz.
INSERT INTO form_versions (version_number, name, description, schema_snapshot, is_active, published_at, published_by)
SELECT
  COALESCE((SELECT MAX(version_number) FROM form_versions), 0) + 1,
  'Antes do seed 20261207132200_quiz_lei_nacionalidade_2026',
  'Snapshot automático antes do seed gerado por scripts/generate-quiz-seed.mjs',
  jsonb_build_object(
    'themes',    COALESCE((SELECT jsonb_agg(t ORDER BY t.sort_order) FROM form_themes t), '[]'::jsonb),
    'questions', COALESCE((SELECT jsonb_agg(q ORDER BY q.sort_order) FROM form_questions q), '[]'::jsonb),
    'options',   COALESCE((SELECT jsonb_agg(o ORDER BY o.question_id, o.sort_order) FROM form_question_options o), '[]'::jsonb)
  ),
  FALSE,
  NOW(),
  NULL
WHERE EXISTS (SELECT 1 FROM form_questions);

-- 2. Temas: upsert por code; os que saíram do código ficam inativos.
INSERT INTO form_themes (code, name_pt, color, sort_order, is_active)
  VALUES ('processo', 'Tipo de processo', '#3b62f6', 0, TRUE)
  ON CONFLICT (code) DO UPDATE SET name_pt = EXCLUDED.name_pt, color = EXCLUDED.color, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_themes (code, name_pt, color, sort_order, is_active)
  VALUES ('selecao', 'Seleção de caso', '#6366f1', 1, TRUE)
  ON CONFLICT (code) DO UPDATE SET name_pt = EXCLUDED.name_pt, color = EXCLUDED.color, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_themes (code, name_pt, color, sort_order, is_active)
  VALUES ('descendencia', 'Descendência', '#8b5cf6', 2, TRUE)
  ON CONFLICT (code) DO UPDATE SET name_pt = EXCLUDED.name_pt, color = EXCLUDED.color, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_themes (code, name_pt, color, sort_order, is_active)
  VALUES ('matrimonio', 'Matrimônio', '#f59e0b', 3, TRUE)
  ON CONFLICT (code) DO UPDATE SET name_pt = EXCLUDED.name_pt, color = EXCLUDED.color, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_themes (code, name_pt, color, sort_order, is_active)
  VALUES ('nascimento', 'Nascimento', '#10b981', 4, TRUE)
  ON CONFLICT (code) DO UPDATE SET name_pt = EXCLUDED.name_pt, color = EXCLUDED.color, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_themes (code, name_pt, color, sort_order, is_active)
  VALUES ('residencia', 'Residência', '#ef4444', 5, TRUE)
  ON CONFLICT (code) DO UPDATE SET name_pt = EXCLUDED.name_pt, color = EXCLUDED.color, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_themes (code, name_pt, color, sort_order, is_active)
  VALUES ('ex_colonias', 'Ex-colônias', '#06b6d4', 6, TRUE)
  ON CONFLICT (code) DO UPDATE SET name_pt = EXCLUDED.name_pt, color = EXCLUDED.color, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
UPDATE form_themes SET is_active = FALSE, updated_at = NOW()
  WHERE is_active AND code NOT IN ('processo', 'selecao', 'descendencia', 'matrimonio', 'nascimento', 'residencia', 'ex_colonias');

-- 3. Perguntas: upsert por question_key; as que saíram do código ficam inativas.
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'processo_tipo', 'Qual é o seu objetivo principal?', NULL, 'radio'::field_type, NULL, '{}'::jsonb, NULL, TRUE, 0, TRUE
  FROM form_themes WHERE code = 'processo'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'caso_tipo', 'Quais destas situações se aplicam a você?', 'Marque todas as que se aplicam. Se nenhuma se aplicar, marque “Nenhuma destas situações”.', 'multiselect'::field_type, '{"question_key":"processo_tipo","answer_key":"nacionalidade"}'::jsonb, '{}'::jsonb, NULL, TRUE, 1, TRUE
  FROM form_themes WHERE code = 'selecao'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a1_antepassado', 'Quem era o seu antepassado português(a)?', NULL, 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"A"}'::jsonb, '{}'::jsonb, NULL, TRUE, 2, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a2_documento', 'Você tem algum documento português do(a) seu(sua) antepassado(a)?', 'Por exemplo: certidão de nascimento, bilhete de identidade, passaporte ou certidão de casamento portugueses.', 'radio'::field_type, '{"question_key":"a1_antepassado","answer_key":["pai_mae","avo","bisavo","trisavo"]}'::jsonb, '{}'::jsonb, NULL, TRUE, 3, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a3_interesse_docs', 'Tem interesse em pesquisar e obter esses documentos em Portugal?', 'Isso ajuda a indicar os próximos passos para conseguir os documentos.', 'radio'::field_type, '{"question_key":"a2_documento","answer_key":"nao"}'::jsonb, '{}'::jsonb, NULL, TRUE, 4, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a4_lacos', 'Você possui laços com Portugal?', 'Por exemplo: já viajou para Portugal, participa de grupos culturais portugueses, tem conta bancária, NIF, imóvel, ou já morou/estudou em Portugal.', 'radio'::field_type, '{"question_key":"a1_antepassado","answer_key":["pai_mae","avo","bisavo","trisavo"]}'::jsonb, '{}'::jsonb, NULL, TRUE, 5, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a5_genealogia', 'Gostaria de explorar a sua árvore genealógica para descobrir se tem antepassados portugueses?', 'Estatisticamente, uma grande parcela dos brasileiros tem algum antepassado português.', 'radio'::field_type, '{"question_key":"a1_antepassado","answer_key":"nao_sei"}'::jsonb, '{}'::jsonb, NULL, TRUE, 6, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a7_residencia_5_anos', 'Você tem residência legal em Portugal há pelo menos 5 anos?', 'Conte só o tempo com visto, autorização ou título de residência válido (cidadão da UE: certificado de registo). O tempo de espera do pedido não conta. Períodos com interrupção somam se couberem em 9 anos (língua portuguesa ou UE) ou 12 anos (demais países).', 'radio'::field_type, '{"question_key":"a1_antepassado","answer_key":"bisavo"}'::jsonb, '{}'::jsonb, NULL, TRUE, 7, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a8_subsistencia', 'Hoje você tem renda própria em Portugal (trabalho, empresa, aposentadoria ou outra fonte regular)?', 'A lei exige capacidade de se sustentar. Os valores e as provas aceitas ainda dependem do regulamento.', 'radio'::field_type, '{"question_key":"a7_residencia_5_anos","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 8, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'a6_filiacao', 'Você é filho(a) natural ou adotivo(a)?', NULL, 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"A"}'::jsonb, '{}'::jsonb, NULL, FALSE, 9, TRUE
  FROM form_themes WHERE code = 'descendencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'b1_tempo_casamento', 'Há quanto tempo vocês estão casados(as) ou vivem em união estável?', NULL, 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"B"}'::jsonb, '{}'::jsonb, NULL, TRUE, 10, TRUE
  FROM form_themes WHERE code = 'matrimonio'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'b2_filhos_comuns', 'Vocês têm filho(s) em comum com nacionalidade portuguesa?', NULL, 'radio'::field_type, '{"question_key":"b1_tempo_casamento","answer_key":"3_a_6_anos"}'::jsonb, '{}'::jsonb, NULL, TRUE, 11, TRUE
  FROM form_themes WHERE code = 'matrimonio'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'c1_maior_idade', 'Você tem 18 anos ou mais?', NULL, 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"C"}'::jsonb, '{}'::jsonb, NULL, TRUE, 12, TRUE
  FROM form_themes WHERE code = 'nascimento'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'c2_mora_portugal', 'Atualmente você mora em Portugal?', NULL, 'radio'::field_type, '{"question_key":"c1_maior_idade","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 13, TRUE
  FROM form_themes WHERE code = 'nascimento'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'c3_progenitor_residencia', 'Quando você nasceu, seu pai ou sua mãe morava legalmente em Portugal havia pelo menos 5 anos, ou tinha nascido em Portugal e morava no país?', NULL, 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"C"}'::jsonb, '{}'::jsonb, NULL, TRUE, 14, TRUE
  FROM form_themes WHERE code = 'nascimento'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd1_situacao_legal', 'A sua situação de residência em Portugal está regularizada?', 'Vale autorização ou título de residência válido. Cidadão da União Europeia: certificado de registo.', 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"D"}'::jsonb, '{}'::jsonb, NULL, TRUE, 15, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd2b_nacionalidade', 'Qual é a sua nacionalidade?', NULL, 'radio'::field_type, '{"question_key":"d1_situacao_legal","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 16, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd2_tempo_autorizacao', 'Há quanto tempo você reside legalmente em Portugal?', 'Some só os períodos com visto, autorização ou título de residência válido (cidadão da UE: certificado de registo). O tempo de espera do pedido não conta mais. Períodos com interrupção podem ser somados se couberem em 9 anos (língua portuguesa ou UE) ou 12 anos (demais países); para apátridas, em 6 anos.', 'radio'::field_type, '{"question_key":"d1_situacao_legal","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 17, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd9_subsistencia', 'Hoje você tem renda própria em Portugal (trabalho, empresa, aposentadoria ou outra fonte regular)?', 'A lei exige capacidade de se sustentar. Os valores e as provas aceitas ainda dependem do regulamento.', 'radio'::field_type, '{"question_key":"d1_situacao_legal","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 18, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd3_disposto_advogado', 'Muitas pessoas contratam um advogado para regularizar a situação. Você está disposto(a) e preparado(a) financeiramente para isso, se for necessário?', NULL, 'radio'::field_type, '{"question_key":"d1_situacao_legal","answer_key":"nao"}'::jsonb, '{}'::jsonb, NULL, TRUE, 19, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd4_consultou_advogado', 'Já se consultou com algum advogado sobre o seu caso?', NULL, 'radio'::field_type, '{"question_key":"d3_disposto_advogado","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 20, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd5_motivo_nao_contratou', 'Por que não contratou esse advogado? (selecione todas que se aplicam)', NULL, 'multiselect'::field_type, '{"question_key":"d4_consultou_advogado","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 21, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd6_preparado_financeiro', 'Agora já está mais preparado(a) financeiramente para contratar um advogado?', NULL, 'radio'::field_type, '{"question_key":"d5_motivo_nao_contratou","answer_contains":"era_caro"}'::jsonb, '{}'::jsonb, NULL, TRUE, 22, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd7_consultar_agora', 'Está preparado(a) para consultar um advogado agora para receber orientação jurídica sobre o seu caso?', NULL, 'radio'::field_type, '{"any":[{"question_key":"d1_situacao_legal","answer_key":"sim"},{"question_key":"d4_consultou_advogado","answer_key":"nao"}]}'::jsonb, '{}'::jsonb, NULL, TRUE, 23, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'd8_filhos_portugal', 'Você teve filhos em Portugal que possuem a nacionalidade portuguesa?', NULL, 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"D"}'::jsonb, '{}'::jsonb, NULL, TRUE, 24, TRUE
  FROM form_themes WHERE code = 'residencia'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'f1_mora_portugal', 'Você mora atualmente em Portugal?', NULL, 'radio'::field_type, '{"question_key":"caso_tipo","answer_contains":"F"}'::jsonb, '{}'::jsonb, NULL, TRUE, 25, TRUE
  FROM form_themes WHERE code = 'ex_colonias'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
INSERT INTO form_questions (theme_id, question_key, question_text_pt, help_text, field_type, display_conditions, validation_rules, placeholder, is_required, sort_order, is_active)
  SELECT id, 'f2_quando_mudou', 'Quando você se mudou para Portugal?', NULL, 'radio'::field_type, '{"question_key":"f1_mora_portugal","answer_key":"sim"}'::jsonb, '{}'::jsonb, NULL, TRUE, 26, TRUE
  FROM form_themes WHERE code = 'ex_colonias'
  ON CONFLICT (question_key) DO UPDATE SET theme_id = EXCLUDED.theme_id, question_text_pt = EXCLUDED.question_text_pt, help_text = EXCLUDED.help_text, field_type = EXCLUDED.field_type, display_conditions = EXCLUDED.display_conditions, validation_rules = EXCLUDED.validation_rules, placeholder = EXCLUDED.placeholder, is_required = EXCLUDED.is_required, sort_order = EXCLUDED.sort_order, is_active = TRUE, updated_at = NOW();
UPDATE form_questions SET is_active = FALSE, updated_at = NOW()
  WHERE is_active AND question_key NOT IN ('processo_tipo', 'caso_tipo', 'a1_antepassado', 'a2_documento', 'a3_interesse_docs', 'a4_lacos', 'a5_genealogia', 'a7_residencia_5_anos', 'a8_subsistencia', 'a6_filiacao', 'b1_tempo_casamento', 'b2_filhos_comuns', 'c1_maior_idade', 'c2_mora_portugal', 'c3_progenitor_residencia', 'd1_situacao_legal', 'd2b_nacionalidade', 'd2_tempo_autorizacao', 'd9_subsistencia', 'd3_disposto_advogado', 'd4_consultou_advogado', 'd5_motivo_nao_contratou', 'd6_preparado_financeiro', 'd7_consultar_agora', 'd8_filhos_portugal', 'f1_mora_portugal', 'f2_quando_mudou');

-- 4. Opções: upsert por (question_id, option_key); as que saíram do código ficam inativas.
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nacionalidade', 'Quero obter a nacionalidade portuguesa', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'processo_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'visto', 'Quero obter um visto para morar ou trabalhar em Portugal', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'processo_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'regularizacao', 'Já estou em Portugal e quero regularizar minha situação', 0, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'processo_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao_sei', 'Não sei por onde começar', 0, FALSE, 3, TRUE
  FROM form_questions WHERE question_key = 'processo_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'A', 'Sou descendente de português(a) nato(a) (filho, neto, bisneto ou mais distante)', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'caso_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'B', 'Sou casado(a) ou vivo em união estável documentada com cidadão(ã) português(a)', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'caso_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'C', 'Nasci em Portugal, mas não tenho nacionalidade portuguesa', 0, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'caso_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'D', 'Moro em Portugal', 0, FALSE, 3, TRUE
  FROM form_questions WHERE question_key = 'caso_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'E', 'Já fui português(a) e perdi minha nacionalidade', 0, FALSE, 4, TRUE
  FROM form_questions WHERE question_key = 'caso_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'F', 'Minha família é originária das ex-colônias portuguesas', 0, FALSE, 5, TRUE
  FROM form_questions WHERE question_key = 'caso_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nenhum', 'Nenhuma destas situações', 0, FALSE, 6, TRUE
  FROM form_questions WHERE question_key = 'caso_tipo'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'pai_mae', 'Meu pai ou minha mãe', 40, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a1_antepassado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'avo', 'Meu avô ou minha avó', 30, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a1_antepassado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'bisavo', 'Meu bisavô ou minha bisavó', 20, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'a1_antepassado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'trisavo', 'Trisavô, trisavó ou parentes mais distantes', 5, FALSE, 3, TRUE
  FROM form_questions WHERE question_key = 'a1_antepassado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao_sei', 'Não sei ao certo', 0, FALSE, 4, TRUE
  FROM form_questions WHERE question_key = 'a1_antepassado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, tenho documentos', 20, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a2_documento'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não tenho documentos', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a2_documento'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, tenho interesse', 8, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a3_interesse_docs'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não tenho interesse', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a3_interesse_docs'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, tenho laços com Portugal', 15, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a4_lacos'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Ainda não tenho laços', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a4_lacos'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, tenho interesse', 5, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a5_genealogia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não, por enquanto não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a5_genealogia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 90, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a7_residencia_5_anos'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a7_residencia_5_anos'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a8_subsistencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a8_subsistencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'prefiro_nao', 'Prefiro não dizer', 0, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'a8_subsistencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'natural', 'Natural', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'a6_filiacao'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'adotivo', 'Adotivo(a)', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'a6_filiacao'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'menos_3_anos', 'Menos de 3 anos', 15, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'b1_tempo_casamento'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, '3_a_6_anos', 'Mais de 3 e até 6 anos', 35, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'b1_tempo_casamento'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'mais_6_anos', 'Mais de 6 anos', 60, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'b1_tempo_casamento'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'b2_filhos_comuns'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'b2_filhos_comuns'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'c1_maior_idade'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'c1_maior_idade'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 5, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'c2_mora_portugal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'c2_mora_portugal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 75, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'c3_progenitor_residencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao_sei', 'Não sei', 40, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'c3_progenitor_residencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 15, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'c3_progenitor_residencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, tenho autorização de residência ou certificado de registo', 15, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd1_situacao_legal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não, estou sem situação regularizada', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd1_situacao_legal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'cplp_ue', 'De país de língua oficial portuguesa (como o Brasil) ou da União Europeia', 25, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd2b_nacionalidade'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'outra', 'De outro país', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd2b_nacionalidade'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'apatrida', 'Não tenho nenhuma nacionalidade (apátrida)', 25, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'd2b_nacionalidade'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'menos_4', 'Menos de 4 anos', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd2_tempo_autorizacao'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, '4_a_6', 'Entre 4 e 6 anos', 10, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd2_tempo_autorizacao'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, '7_a_9', 'Entre 7 e 9 anos', 40, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'd2_tempo_autorizacao'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, '10_ou_mais', '10 anos ou mais', 60, FALSE, 3, TRUE
  FROM form_questions WHERE question_key = 'd2_tempo_autorizacao'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd9_subsistencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd9_subsistencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'prefiro_nao', 'Prefiro não dizer', 0, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'd9_subsistencia'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, estou preparado(a)', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd3_disposto_advogado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não, ainda não estou preparado(a)', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd3_disposto_advogado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, já me consultei', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd4_consultou_advogado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não, ainda não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd4_consultou_advogado'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'era_caro', 'Era muito caro', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd5_motivo_nao_contratou'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sem_firmeza', 'Não senti firmeza ou o advogado não pareceu competente', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd5_motivo_nao_contratou'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sozinho', 'Quero resolver minha situação sozinho(a)', 0, FALSE, 2, TRUE
  FROM form_questions WHERE question_key = 'd5_motivo_nao_contratou'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'outros', 'Outros motivos', 0, FALSE, 3, TRUE
  FROM form_questions WHERE question_key = 'd5_motivo_nao_contratou'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, agora consigo', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd6_preparado_financeiro'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Ainda não consigo', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd6_preparado_financeiro'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim, quero consultar um advogado', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd7_consultar_agora'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não, por enquanto não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd7_consultar_agora'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 0, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'd8_filhos_portugal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'd8_filhos_portugal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'sim', 'Sim', 5, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'f1_mora_portugal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'nao', 'Não', 0, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'f1_mora_portugal'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'antes_1974', 'Antes de 25 de abril de 1974', 30, FALSE, 0, TRUE
  FROM form_questions WHERE question_key = 'f2_quando_mudou'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
INSERT INTO form_question_options (question_id, option_key, option_text_pt, score, is_eliminatory, sort_order, is_active)
  SELECT id, 'depois_1974', 'Depois de 25 de abril de 1974', 20, FALSE, 1, TRUE
  FROM form_questions WHERE question_key = 'f2_quando_mudou'
  ON CONFLICT (question_id, option_key) DO UPDATE SET option_text_pt = EXCLUDED.option_text_pt, score = EXCLUDED.score, is_eliminatory = EXCLUDED.is_eliminatory, sort_order = EXCLUDED.sort_order, is_active = TRUE;
UPDATE form_question_options o SET is_active = FALSE
  FROM form_questions q
  WHERE o.question_id = q.id AND o.is_active
    AND (q.question_key, o.option_key) NOT IN (VALUES ('processo_tipo', 'nacionalidade'), ('processo_tipo', 'visto'), ('processo_tipo', 'regularizacao'), ('processo_tipo', 'nao_sei'), ('caso_tipo', 'A'), ('caso_tipo', 'B'), ('caso_tipo', 'C'), ('caso_tipo', 'D'), ('caso_tipo', 'E'), ('caso_tipo', 'F'), ('caso_tipo', 'nenhum'), ('a1_antepassado', 'pai_mae'), ('a1_antepassado', 'avo'), ('a1_antepassado', 'bisavo'), ('a1_antepassado', 'trisavo'), ('a1_antepassado', 'nao_sei'), ('a2_documento', 'sim'), ('a2_documento', 'nao'), ('a3_interesse_docs', 'sim'), ('a3_interesse_docs', 'nao'), ('a4_lacos', 'sim'), ('a4_lacos', 'nao'), ('a5_genealogia', 'sim'), ('a5_genealogia', 'nao'), ('a7_residencia_5_anos', 'sim'), ('a7_residencia_5_anos', 'nao'), ('a8_subsistencia', 'sim'), ('a8_subsistencia', 'nao'), ('a8_subsistencia', 'prefiro_nao'), ('a6_filiacao', 'natural'), ('a6_filiacao', 'adotivo'), ('b1_tempo_casamento', 'menos_3_anos'), ('b1_tempo_casamento', '3_a_6_anos'), ('b1_tempo_casamento', 'mais_6_anos'), ('b2_filhos_comuns', 'sim'), ('b2_filhos_comuns', 'nao'), ('c1_maior_idade', 'sim'), ('c1_maior_idade', 'nao'), ('c2_mora_portugal', 'sim'), ('c2_mora_portugal', 'nao'), ('c3_progenitor_residencia', 'sim'), ('c3_progenitor_residencia', 'nao_sei'), ('c3_progenitor_residencia', 'nao'), ('d1_situacao_legal', 'sim'), ('d1_situacao_legal', 'nao'), ('d2b_nacionalidade', 'cplp_ue'), ('d2b_nacionalidade', 'outra'), ('d2b_nacionalidade', 'apatrida'), ('d2_tempo_autorizacao', 'menos_4'), ('d2_tempo_autorizacao', '4_a_6'), ('d2_tempo_autorizacao', '7_a_9'), ('d2_tempo_autorizacao', '10_ou_mais'), ('d9_subsistencia', 'sim'), ('d9_subsistencia', 'nao'), ('d9_subsistencia', 'prefiro_nao'), ('d3_disposto_advogado', 'sim'), ('d3_disposto_advogado', 'nao'), ('d4_consultou_advogado', 'sim'), ('d4_consultou_advogado', 'nao'), ('d5_motivo_nao_contratou', 'era_caro'), ('d5_motivo_nao_contratou', 'sem_firmeza'), ('d5_motivo_nao_contratou', 'sozinho'), ('d5_motivo_nao_contratou', 'outros'), ('d6_preparado_financeiro', 'sim'), ('d6_preparado_financeiro', 'nao'), ('d7_consultar_agora', 'sim'), ('d7_consultar_agora', 'nao'), ('d8_filhos_portugal', 'sim'), ('d8_filhos_portugal', 'nao'), ('f1_mora_portugal', 'sim'), ('f1_mora_portugal', 'nao'), ('f2_quando_mudou', 'antes_1974'), ('f2_quando_mudou', 'depois_1974'));

COMMIT;
