import type { AnnotationRecord } from '../types';

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Protect spreadsheets from formula injection while leaving Unicode Sinhala/Tamil text untouched
  const guarded = /^[=+\-@\t\r]/.test(raw) && !/^-?\d+(\.\d+)?$/.test(raw) ? `'${raw}` : raw;
  const escaped = guarded.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildUnicodeCsv(records: AnnotationRecord[]): string {
  const headers = [
    'record_id',
    'created_at',
    'updated_at',
    'source',
    'image_name',
    'language_code',
    'original_question',
    'original_proposed_answer',
    'ai_model',
    'ai_evaluated_at',
    'ai_overall_recommendation',
    'ai_overall_summary',
    'ai_confidence_note',
    'ai_cultural_relevance_status',
    'ai_cultural_relevance_score',
    'ai_cultural_relevance_evidence',
    'ai_cultural_relevance_explanation',
    'ai_language_quality_status',
    'ai_language_quality_score',
    'ai_language_quality_evidence',
    'ai_language_quality_explanation',
    'ai_answer_correctness_status',
    'ai_answer_correctness_score',
    'ai_answer_correctness_evidence',
    'ai_answer_correctness_explanation',
    'ai_visual_grounding_status',
    'ai_visual_grounding_score',
    'ai_visual_grounding_evidence',
    'ai_visual_grounding_explanation',
    'ai_suggested_question_revision',
    'ai_suggested_answer_correction',
    'ai_bias_identity_warning',
    'ai_bias_safety_note',
    'human_verification_status',
    'human_reviewer_name',
    'human_reviewed_at',
    'human_verified_question',
    'human_verified_answer',
    'human_category_overrides',
    'human_review_notes',
  ];

  const rows = records.map((r) => {
    const ai = r.aiAssessment;
    const hr = r.humanReview;
    const cr = ai?.categories.culturalRelevance;
    const lq = ai?.categories.languageQuality;
    const ac = ai?.categories.answerCorrectness;
    const vg = ai?.categories.visualGrounding;

    const overridesStr = Object.entries(hr.categoryOverrides ?? {})
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    const finalQuestion = hr.verdict === 'corrected' && hr.correctedQuestion ? hr.correctedQuestion : hr.verdict === 'approved' ? r.question : '';
    const finalAnswer = hr.verdict === 'corrected' && hr.correctedAnswer ? hr.correctedAnswer : hr.verdict === 'approved' ? r.proposedAnswer : '';

    return [
      r.id,
      r.createdAt,
      r.updatedAt,
      r.source,
      r.imageName,
      r.language,
      r.question,
      r.proposedAnswer,
      ai?.modelName ?? '',
      ai?.evaluatedAt ?? '',
      ai?.overallRecommendation ?? '',
      ai?.overallSummary ?? '',
      ai?.confidenceNote ?? '',
      cr?.status ?? '',
      cr?.score ?? '',
      cr?.evidence ?? '',
      cr?.explanation ?? '',
      lq?.status ?? '',
      lq?.score ?? '',
      lq?.evidence ?? '',
      lq?.explanation ?? '',
      ac?.status ?? '',
      ac?.score ?? '',
      ac?.evidence ?? '',
      ac?.explanation ?? '',
      vg?.status ?? '',
      vg?.score ?? '',
      vg?.evidence ?? '',
      vg?.explanation ?? '',
      ai?.suggestedQuestionRevision ?? '',
      ai?.suggestedCorrection ?? '',
      ai ? String(ai.biasSafetyCheck.inferredIdentityWarning) : '',
      ai?.biasSafetyCheck.note ?? '',
      hr.verdict,
      hr.reviewerName,
      hr.reviewedAt ?? '',
      finalQuestion,
      finalAnswer,
      overridesStr,
      hr.notes,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Prepend UTF-8 BOM so Sinhala (සිංහල) and Tamil (தமிழ்) open accurately in Excel and Sheets
  return `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
}

export function downloadCsvFile(records: AnnotationRecord[], filenamePrefix = 'culturelens-annotations'): void {
  const csv = buildUnicodeCsv(records);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filenamePrefix}-${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
