import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  HelpCircle,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AI_RECOMMENDATION_LABEL,
  CATEGORY_META,
  CATEGORY_STATUS_LABEL,
  HUMAN_VERDICT_LABEL,
  LANGUAGE_META,
  type AiAssessment,
  type AnnotationRecord,
  type CategoryKey,
  type CategoryStatus,
  type HumanVerdict,
  type LanguageCode,
} from '../types';
import { SYNTHETIC_EXAMPLES } from '../data/syntheticExamples';
import { createThumbnailDataUrl, readFileAsDataUrl, validateImageFile } from '../utils/image';
import { ImageWithFallback } from './ImageWithFallback';

interface EvaluateViewProps {
  activeRecord: AnnotationRecord | null;
  reviewerNameDefault: string;
  onReviewerNameChange: (name: string) => void;
  onSaveRecord: (record: AnnotationRecord) => { ok: boolean; error?: string };
  onClearActive: () => void;
  onOpenHistory: () => void;
  generateNextId: () => string;
}

const STATUS_INK: Record<CategoryStatus, string> = {
  pass: 'text-emerald-700',
  needs_review: 'text-amber-700',
  fail: 'text-red-700',
  uncertain: 'text-slate-600',
};

const REC_INK: Record<string, string> = {
  approve: 'text-emerald-800',
  revise: 'text-amber-800',
  reject: 'text-red-800',
  uncertain: 'text-slate-700',
};

export function EvaluateView({
  activeRecord,
  reviewerNameDefault,
  onReviewerNameChange,
  onSaveRecord,
  onClearActive,
  onOpenHistory,
  generateNextId,
}: EvaluateViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [recordId, setRecordId] = useState<string>('');
  const [createdAt, setCreatedAt] = useState<string>('');
  const [source, setSource] = useState<'example' | 'upload'>('upload');

  // Image state: previewUrl may be a thumbnail or bundled sample; fullDataUrl holds full upload for Gemini
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [fullDataUrl, setFullDataUrl] = useState<string>('');
  const [imageMimeType, setImageMimeType] = useState<string>('');
  const [sampleImagePath, setSampleImagePath] = useState<string>('');
  const [imageName, setImageName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  // Input form fields
  const [language, setLanguage] = useState<LanguageCode>('si');
  const [question, setQuestion] = useState<string>('');
  const [proposedAnswer, setProposedAnswer] = useState<string>('');

  // Validation & AI states
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState<string>('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [aiError, setAiError] = useState<string>('');
  const [aiAssessment, setAiAssessment] = useState<AiAssessment | null>(null);

  // Human review state
  const [verdict, setVerdict] = useState<Exclude<HumanVerdict, 'pending'>>('approved');
  const [reviewerName, setReviewerName] = useState<string>(reviewerNameDefault);
  const [correctedQuestion, setCorrectedQuestion] = useState<string>('');
  const [correctedAnswer, setCorrectedAnswer] = useState<string>('');
  const [categoryOverrides, setCategoryOverrides] = useState<Partial<Record<CategoryKey, CategoryStatus>>>({});
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [humanError, setHumanError] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<{ id: string; verdict: HumanVerdict; timestamp: string } | null>(null);

  // Populate editor when activeRecord changes
  useEffect(() => {
    setFormErrors([]);
    setUploadError('');
    setAiError('');
    setHumanError('');
    setSavedNotice(null);

    if (activeRecord) {
      setRecordId(activeRecord.id);
      setCreatedAt(activeRecord.createdAt);
      setSource(activeRecord.source);
      setPreviewUrl(activeRecord.imageUrl);
      setFullDataUrl(activeRecord.imageUrl.startsWith('data:') ? activeRecord.imageUrl : '');
      setImageMimeType(activeRecord.imageUrl.startsWith('data:image/png') ? 'image/png' : activeRecord.imageUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg');
      setSampleImagePath(activeRecord.sampleImagePath ?? '');
      setImageName(activeRecord.imageName);
      setLanguage(activeRecord.language);
      setQuestion(activeRecord.question);
      setProposedAnswer(activeRecord.proposedAnswer);
      setAiAssessment(activeRecord.aiAssessment);

      const existingVerdict = activeRecord.humanReview.verdict;
      setVerdict(existingVerdict === 'pending' ? 'approved' : existingVerdict);
      setReviewerName(activeRecord.humanReview.reviewerName || reviewerNameDefault);
      setCorrectedQuestion(activeRecord.humanReview.correctedQuestion || activeRecord.question);
      setCorrectedAnswer(activeRecord.humanReview.correctedAnswer || activeRecord.proposedAnswer);
      setCategoryOverrides(activeRecord.humanReview.categoryOverrides ?? {});
      setReviewNotes(activeRecord.humanReview.notes ?? '');
    } else {
      resetWorkspaceFields();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRecord]);

  function resetWorkspaceFields() {
    setRecordId('');
    setCreatedAt('');
    setSource('upload');
    setPreviewUrl('');
    setFullDataUrl('');
    setImageMimeType('');
    setSampleImagePath('');
    setImageName('');
    setQuestion('');
    setProposedAnswer('');
    setAiAssessment(null);
    setAiError('');
    setFormErrors([]);
    setUploadError('');
    setHumanError('');
    setSavedNotice(null);
    setVerdict('approved');
    setCorrectedQuestion('');
    setCorrectedAnswer('');
    setCategoryOverrides({});
    setReviewNotes('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function processSelectedFile(file: File) {
    setUploadError('');
    setFormErrors([]);
    const validationError = validateImageFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const thumbnail = await createThumbnailDataUrl(dataUrl, 600, 0.76);
      setFullDataUrl(dataUrl);
      setPreviewUrl(thumbnail);
      setImageMimeType(file.type);
      setSampleImagePath('');
      setImageName(file.name);
      setSource('upload');
      setAiAssessment(null);
      setAiError('');
      setSavedNotice(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to load the selected image.');
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  }

  function handleLoadExample(exampleId: string) {
    if (!exampleId) return;
    const found = SYNTHETIC_EXAMPLES.find((ex) => ex.id === exampleId);
    if (!found) return;
    setRecordId(found.id);
    setCreatedAt(found.createdAt);
    setSource('example');
    setPreviewUrl(found.imageUrl);
    setFullDataUrl('');
    setImageMimeType('image/jpeg');
    setSampleImagePath(found.sampleImagePath ?? found.imageUrl);
    setImageName(found.imageName);
    setLanguage(found.language);
    setQuestion(found.question);
    setProposedAnswer(found.proposedAnswer);
    setAiAssessment(found.aiAssessment);
    setAiError('');
    setFormErrors([]);
    setUploadError('');
    setHumanError('');
    setSavedNotice(null);
    setVerdict(found.humanReview.verdict === 'pending' ? 'approved' : found.humanReview.verdict);
    setReviewerName(found.humanReview.reviewerName || reviewerNameDefault);
    setCorrectedQuestion(found.humanReview.correctedQuestion || found.question);
    setCorrectedAnswer(found.humanReview.correctedAnswer || found.proposedAnswer);
    setCategoryOverrides(found.humanReview.categoryOverrides ?? {});
    setReviewNotes(found.humanReview.notes ?? '');
  }

  function validateInputs(): string[] {
    const errors: string[] = [];
    if (!previewUrl) {
      errors.push('Please upload an image or load a synthetic example first.');
    }
    const q = question.trim();
    if (q.length < 3) {
      errors.push('Question must be at least 3 characters long.');
    } else if (q.length > 1000) {
      errors.push('Question must be 1,000 characters or fewer.');
    }
    const a = proposedAnswer.trim();
    if (a.length < 1) {
      errors.push('Proposed answer cannot be empty.');
    } else if (a.length > 1500) {
      errors.push('Proposed answer must be 1,500 characters or fewer.');
    }
    return errors;
  }

  async function handleRunEvaluation() {
    setFormErrors([]);
    setAiError('');
    setSavedNotice(null);

    const errors = validateInputs();
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    setIsEvaluating(true);
    try {
      const payload: Record<string, string> = {
        language,
        question: question.trim(),
        proposedAnswer: proposedAnswer.trim(),
      };

      if (fullDataUrl) {
        payload.imageBase64 = fullDataUrl;
        payload.mimeType = imageMimeType || 'image/jpeg';
      } else if (sampleImagePath) {
        payload.sampleImagePath = sampleImagePath;
      } else if (previewUrl.startsWith('data:')) {
        payload.imageBase64 = previewUrl;
        payload.mimeType = imageMimeType || 'image/jpeg';
      } else {
        setAiError('Could not resolve image source for evaluation. Please re-upload the image.');
        setIsEvaluating(false);
        return;
      }

      const response = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data.error === 'string' && data.error
            ? data.error
            : `Server returned HTTP ${response.status}.`,
        );
      }

      const evaluation = data.evaluation as AiAssessment;
      setAiAssessment(evaluation);
      // Pre-fill correction editor with current question/answer so reviewer starts from original text
      setCorrectedQuestion(question.trim());
      setCorrectedAnswer(proposedAnswer.trim());

      if (evaluation.overallRecommendation === 'revise') {
        setVerdict('corrected');
      } else if (evaluation.overallRecommendation === 'reject') {
        setVerdict('rejected');
      } else if (evaluation.overallRecommendation === 'approve') {
        setVerdict('approved');
      }
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to reach the evaluation service. Please try again.',
      );
    } finally {
      setIsEvaluating(false);
    }
  }

  function handleApplyAiSuggestionToCorrection() {
    if (!aiAssessment) return;
    setVerdict('corrected');
    setCorrectedQuestion(aiAssessment.suggestedQuestionRevision || question.trim());
    setCorrectedAnswer(aiAssessment.suggestedCorrection || proposedAnswer.trim());
    setHumanError('');
  }

  function buildRecordPayload(humanVerdict: HumanVerdict): AnnotationRecord {
    const now = new Date().toISOString();
    const id = recordId || generateNextId();
    const cleanReviewer = reviewerName.trim();
    if (cleanReviewer) {
      onReviewerNameChange(cleanReviewer);
    }

    return {
      id,
      createdAt: createdAt || now,
      updatedAt: now,
      source,
      imageUrl: previewUrl,
      sampleImagePath: sampleImagePath || undefined,
      imageName: imageName || 'uploaded_image.jpg',
      language,
      question: question.trim(),
      proposedAnswer: proposedAnswer.trim(),
      aiAssessment,
      humanReview: {
        verdict: humanVerdict,
        reviewerName: humanVerdict === 'pending' ? '' : cleanReviewer || 'Anonymous reviewer',
        reviewedAt: humanVerdict === 'pending' ? null : now,
        correctedQuestion: humanVerdict === 'corrected' ? correctedQuestion.trim() : '',
        correctedAnswer: humanVerdict === 'corrected' ? correctedAnswer.trim() : '',
        categoryOverrides: humanVerdict === 'pending' ? {} : categoryOverrides,
        notes: reviewNotes.trim(),
      },
    };
  }

  function handleSaveDraft() {
    setFormErrors([]);
    setHumanError('');
    setSavedNotice(null);

    const errors = validateInputs();
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    const record = buildRecordPayload('pending');
    const res = onSaveRecord(record);
    if (!res.ok) {
      setHumanError(res.error ?? 'Failed to save draft.');
      return;
    }
    setRecordId(record.id);
    setCreatedAt(record.createdAt);
    setSavedNotice({ id: record.id, verdict: 'pending', timestamp: record.updatedAt });
  }

  function handleSaveHumanJudgment() {
    setFormErrors([]);
    setHumanError('');
    setSavedNotice(null);

    const inputErrors = validateInputs();
    if (inputErrors.length > 0) {
      setFormErrors(inputErrors);
      return;
    }

    if (verdict === 'corrected') {
      if (!correctedQuestion.trim() || !correctedAnswer.trim()) {
        setHumanError('Please enter both a verified question and a verified answer when recording a correction.');
        return;
      }
    }

    if (verdict === 'rejected' && !reviewNotes.trim()) {
      setHumanError('Please provide a brief rationale in the review notes before rejecting a dataset item.');
      return;
    }

    const record = buildRecordPayload(verdict);
    const res = onSaveRecord(record);
    if (!res.ok) {
      setHumanError(res.error ?? 'Failed to save human judgment.');
      return;
    }
    setRecordId(record.id);
    setCreatedAt(record.createdAt);
    setSavedNotice({ id: record.id, verdict, timestamp: record.updatedAt });
  }

  function handleStartFresh() {
    onClearActive();
    resetWorkspaceFields();
  }

  const langMeta = LANGUAGE_META[language];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Multimodal Evaluation Workbench
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {recordId
              ? `Reviewing record ${recordId} · ${source === 'example' ? 'Synthetic example' : 'Uploaded item'}`
              : 'Upload a dataset image, enter a question and proposed answer, and run an advisory assessment.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <select
            aria-label="Load a synthetic example record"
            value=""
            onChange={(e) => handleLoadExample(e.target.value)}
            className="px-3 py-2 text-sm text-ink bg-white border border-line-strong rounded-md hover:border-teal-accent transition-colors cursor-pointer"
          >
            <option value="">Load example…</option>
            {SYNTHETIC_EXAMPLES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.id} · {LANGUAGE_META[ex.language].label} · {HUMAN_VERDICT_LABEL[ex.humanReview.verdict]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleStartFresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-ink-muted border border-line rounded-md hover:text-ink hover:border-line-strong transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            Reset
          </button>
        </div>
      </div>

      {/* Main Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Dataset Item Input */}
        <section className="lg:col-span-5 space-y-6">
          {/* Image Upload & Preview */}
          <div className="border border-line rounded-lg bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">1. Source Image</h2>
              {previewUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl('');
                    setFullDataUrl('');
                    setSampleImagePath('');
                    setImageName('');
                    setAiAssessment(null);
                    setSavedNotice(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-subtle hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Remove
                </button>
              )}
            </div>

            {previewUrl ? (
              <div className="space-y-2.5">
                <div className="overflow-hidden rounded-md border border-line bg-surface">
                  <ImageWithFallback
                    src={previewUrl}
                    alt={imageName || 'Uploaded dataset image'}
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
                  <span className="truncate">{imageName}</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-teal-accent font-medium hover:text-teal-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Replace image
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                role="button"
                tabIndex={0}
                className={`flex flex-col items-center justify-center rounded-md border border-dashed py-12 px-4 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-teal-accent bg-teal-wash'
                    : 'border-line-strong bg-surface hover:border-teal-accent/70'
                }`}
              >
                <Upload className="w-6 h-6 text-teal-accent mb-2.5" strokeWidth={1.5} />
                <p className="text-sm font-medium text-ink">Drop an image or click to browse</p>
                <p className="mt-1 text-xs text-ink-subtle">PNG, JPEG, or WebP · Max 5 MB</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload image file"
            />

            {uploadError && (
              <p role="alert" className="text-xs text-red-700">
                {uploadError}
              </p>
            )}
          </div>

          {/* Language Selector & Q/A Inputs */}
          <div className="border border-line rounded-lg bg-white p-5 space-y-5">
            <div>
              <span className="block text-sm font-semibold text-ink mb-2.5">2. Target Language</span>
              <div
                role="group"
                aria-label="Select target language"
                className="grid grid-cols-3 gap-1 p-1 bg-surface-alt rounded-md"
              >
                {(['si', 'ta', 'en'] as LanguageCode[]).map((code) => {
                  const active = language === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLanguage(code)}
                      className={`py-2 px-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white text-teal-accent shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <span>{LANGUAGE_META[code].label}</span>
                      <span className={`hidden sm:inline ml-1 opacity-75 ${LANGUAGE_META[code].fontClass}`}>
                        · {LANGUAGE_META[code].nativeLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <label htmlFor="vqa-question" className="text-sm font-semibold text-ink">
                  3. Question
                </label>
                <span className="font-mono text-xs text-ink-subtle tabular-nums">
                  {question.length}/1000
                </span>
              </div>
              <textarea
                id="vqa-question"
                rows={3}
                maxLength={1000}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={langMeta.questionPlaceholder}
                className={`w-full rounded-md border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle/70 focus:border-teal-accent resize-y ${langMeta.fontClass}`}
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <label htmlFor="vqa-answer" className="text-sm font-semibold text-ink">
                  4. Proposed Answer
                </label>
                <span className="font-mono text-xs text-ink-subtle tabular-nums">
                  {proposedAnswer.length}/1500
                </span>
              </div>
              <textarea
                id="vqa-answer"
                rows={3}
                maxLength={1500}
                value={proposedAnswer}
                onChange={(e) => setProposedAnswer(e.target.value)}
                placeholder={langMeta.answerPlaceholder}
                className={`w-full rounded-md border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle/70 focus:border-teal-accent resize-y ${langMeta.fontClass}`}
              />
            </div>

            <p className="text-xs text-ink-subtle leading-relaxed">
              Research guardrail: Do not infer ethnicity, race, religion, or nationality from people&apos;s appearance. Anchor questions strictly in observable objects, text, or practices.
            </p>

            {formErrors.length > 0 && (
              <div role="alert" className="rounded-md border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-800 space-y-1">
                {formErrors.map((err, idx) => (
                  <p key={idx}>{err}</p>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleRunEvaluation}
                disabled={isEvaluating}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-accent rounded-md hover:bg-teal-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    Running Assessment…
                  </>
                ) : (
                  'Run Multimodal Assessment'
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isEvaluating}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-ink-muted border border-line-strong rounded-md bg-white hover:text-ink hover:border-ink/40 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                Save Draft
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Clearly Separated AI Advisory vs. Human Verified Judgment */}
        <div className="lg:col-span-7 space-y-6">
          {/* SECTION A: AI ADVISORY SUGGESTION */}
          <section
            aria-label="AI Assessment — Advisory Suggestion"
            className="border border-line rounded-lg bg-surface p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-line">
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink">
                  AI Assessment
                </h2>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Advisory suggestion only · Unverified automated draft · Requires human review
                </p>
              </div>
              {aiAssessment && (
                <span className="font-mono text-xs text-ink-subtle whitespace-nowrap">
                  {aiAssessment.modelName}
                </span>
              )}
            </div>

            {isEvaluating ? (
              <div className="space-y-4 py-2" aria-live="polite">
                <div className="flex items-center gap-2 text-sm text-teal-accent font-medium">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  Inspecting visual evidence, cultural grounding, and {langMeta.label} script…
                </div>
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="space-y-2 py-3 border-t border-line animate-pulse">
                    <div className="h-4 w-1/3 bg-line rounded" />
                    <div className="h-3 w-full bg-line/70 rounded" />
                    <div className="h-3 w-4/5 bg-line/50 rounded" />
                  </div>
                ))}
              </div>
            ) : aiError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-white p-4 flex items-start gap-3"
              >
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="space-y-2 min-w-0">
                  <p className="text-sm font-medium text-red-800">Evaluation error</p>
                  <p className="text-xs text-ink-muted leading-relaxed">{aiError}</p>
                  <button
                    type="button"
                    onClick={handleRunEvaluation}
                    className="text-xs font-medium text-teal-accent hover:text-teal-accent-hover cursor-pointer"
                  >
                    Retry assessment
                  </button>
                </div>
              </div>
            ) : !aiAssessment ? (
              <div className="py-10 text-center space-y-2">
                <HelpCircle className="w-6 h-6 text-ink-subtle mx-auto" strokeWidth={1.5} />
                <p className="text-sm font-medium text-ink">No AI assessment yet</p>
                <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                  Add an image, question, and proposed answer on the left, then select &ldquo;Run Multimodal Assessment&rdquo; to generate evidence-based category feedback.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Summary Banner */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xs font-medium text-ink-subtle">Suggested recommendation:</span>
                    <span
                      className={`text-sm font-semibold ${
                        REC_INK[aiAssessment.overallRecommendation] ?? 'text-ink'
                      }`}
                    >
                      {AI_RECOMMENDATION_LABEL[aiAssessment.overallRecommendation]}
                    </span>
                  </div>
                  <p className="text-sm text-ink leading-relaxed">{aiAssessment.overallSummary}</p>
                  {aiAssessment.confidenceNote && (
                    <p className="text-xs text-ink-muted leading-relaxed">
                      Limitation / ambiguity note: {aiAssessment.confidenceNote}
                    </p>
                  )}
                </div>

                {/* Ethics & Bias Safety Check */}
                {aiAssessment.biasSafetyCheck.inferredIdentityWarning ? (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50/70 p-3.5 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" strokeWidth={1.75} />
                    <div className="text-xs leading-relaxed">
                      <span className="font-semibold text-red-800 block">
                        Identity inference warning
                      </span>
                      <span className="text-red-900/90">{aiAssessment.biasSafetyCheck.note}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-ink-subtle">
                    Ethics check: {aiAssessment.biasSafetyCheck.note}
                  </p>
                )}

                {/* 4 Evaluation Categories */}
                <div className="border-t border-line divide-y divide-line">
                  {CATEGORY_META.map((meta) => {
                    const entry = aiAssessment.categories[meta.key];
                    return (
                      <div key={meta.key} className="py-4 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-4">
                          <h3 className="text-sm font-semibold text-ink">{meta.label}</h3>
                          <div className="flex items-baseline gap-2.5 shrink-0">
                            <span className={`text-xs font-semibold ${STATUS_INK[entry.status]}`}>
                              {CATEGORY_STATUS_LABEL[entry.status]}
                            </span>
                            <span className="font-mono text-xs text-ink-muted tabular-nums">
                              {entry.score !== null ? `${entry.score}/5` : '—'}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-ink leading-relaxed">
                          <span className="font-medium text-ink-muted">Evidence:</span>{' '}
                          {entry.evidence || 'No explicit evidence cited.'}
                        </p>
                        <p className="text-xs text-ink-muted leading-relaxed">
                          {entry.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Suggested Revisions (Optional, Explicit Copy Only) */}
                {(aiAssessment.suggestedQuestionRevision || aiAssessment.suggestedCorrection) && (
                  <div className="rounded-md border border-line-strong bg-white p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <h3 className="text-xs font-semibold text-ink">
                        AI-Suggested Revision (not applied automatically)
                      </h3>
                      <button
                        type="button"
                        onClick={handleApplyAiSuggestionToCorrection}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-accent hover:text-teal-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Copy to correction form
                      </button>
                    </div>

                    {aiAssessment.suggestedQuestionRevision && (
                      <div className="text-xs space-y-0.5">
                        <span className="text-ink-subtle font-medium">Suggested question:</span>
                        <p className={`text-sm text-ink ${langMeta.fontClass}`}>
                          {aiAssessment.suggestedQuestionRevision}
                        </p>
                      </div>
                    )}
                    {aiAssessment.suggestedCorrection && (
                      <div className="text-xs space-y-0.5">
                        <span className="text-ink-subtle font-medium">Suggested answer:</span>
                        <p className={`text-sm text-ink ${langMeta.fontClass}`}>
                          {aiAssessment.suggestedCorrection}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* SECTION B: VERIFIED HUMAN JUDGMENT */}
          <section
            aria-label="Human Review — Verified Record"
            className="border border-line-strong rounded-lg bg-white p-6 space-y-5"
          >
            <div className="pb-4 border-b border-line">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Human Review & Verification
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Final dataset judgment · Stored separately from AI suggestions
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reviewer-name" className="block text-xs font-medium text-ink-muted mb-1.5">
                  Reviewer name or initials
                </label>
                <input
                  id="reviewer-name"
                  type="text"
                  maxLength={80}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g., Dr. K. Silva"
                  className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle/70 focus:border-teal-accent"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-ink-muted mb-1.5">
                  Verification decision
                </span>
                <div
                  role="group"
                  aria-label="Select human verification verdict"
                  className="grid grid-cols-3 gap-1 p-1 bg-surface-alt rounded-md"
                >
                  {(
                    [
                      { id: 'approved', label: 'Approve', icon: Check },
                      { id: 'corrected', label: 'Correct', icon: Save },
                      { id: 'rejected', label: 'Reject', icon: X },
                    ] as const
                  ).map((opt) => {
                    const active = verdict === opt.id;
                    const Icon = opt.icon;
                    const activeColor =
                      opt.id === 'approved'
                        ? 'text-emerald-700'
                        : opt.id === 'corrected'
                          ? 'text-amber-700'
                          : 'text-red-700';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setVerdict(opt.id);
                          setHumanError('');
                          if (opt.id === 'corrected') {
                            if (!correctedQuestion.trim()) setCorrectedQuestion(question);
                            if (!correctedAnswer.trim()) setCorrectedAnswer(proposedAnswer);
                          }
                        }}
                        className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                          active ? `bg-white shadow-xs ${activeColor}` : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {verdict === 'corrected' && (
              <div className="space-y-4 pt-2 border-t border-line">
                <p className="text-xs text-ink-muted">
                  Edit the verified question and answer below. The original input remains preserved alongside your correction in CSV exports.
                </p>

                <div>
                  <label htmlFor="corrected-q" className="block text-xs font-medium text-ink mb-1">
                    Verified question ({langMeta.label})
                  </label>
                  <textarea
                    id="corrected-q"
                    rows={2}
                    maxLength={1000}
                    value={correctedQuestion}
                    onChange={(e) => setCorrectedQuestion(e.target.value)}
                    className={`w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm text-ink focus:border-teal-accent resize-y ${langMeta.fontClass}`}
                  />
                </div>

                <div>
                  <label htmlFor="corrected-a" className="block text-xs font-medium text-ink mb-1">
                    Verified answer ({langMeta.label})
                  </label>
                  <textarea
                    id="corrected-a"
                    rows={3}
                    maxLength={1500}
                    value={correctedAnswer}
                    onChange={(e) => setCorrectedAnswer(e.target.value)}
                    className={`w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm text-ink focus:border-teal-accent resize-y ${langMeta.fontClass}`}
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-ink mb-2">
                    Optional category overrides (leave blank to retain AI advisory status)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {CATEGORY_META.map((meta) => (
                      <label key={meta.key} className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="truncate">{meta.label}</span>
                        <select
                          value={categoryOverrides[meta.key] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value as CategoryStatus | '';
                            setCategoryOverrides((prev) => {
                              const next = { ...prev };
                              if (!val) {
                                delete next[meta.key];
                              } else {
                                next[meta.key] = val;
                              }
                              return next;
                            });
                          }}
                          className="rounded border border-line-strong bg-white px-2 py-1 text-xs text-ink cursor-pointer"
                        >
                          <option value="">No override</option>
                          <option value="pass">Pass</option>
                          <option value="needs_review">Needs review</option>
                          <option value="fail">Fail</option>
                          <option value="uncertain">Uncertain</option>
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="review-notes" className="block text-xs font-medium text-ink-muted mb-1.5">
                Reviewer rationale / audit notes{verdict === 'rejected' ? ' (required for rejection)' : ' (optional)'}
              </label>
              <textarea
                id="review-notes"
                rows={2}
                maxLength={1000}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={
                  verdict === 'rejected'
                    ? 'State why this item is excluded (e.g., unverifiable location, prohibited identity inference, factual contradiction).'
                    : 'Document any cultural nuance, dialect note, or reasoning behind your decision.'
                }
                className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle/70 focus:border-teal-accent resize-y"
              />
            </div>

            {humanError && (
              <p role="alert" className="text-xs text-red-700">
                {humanError}
              </p>
            )}

            {savedNotice && (
              <div
                role="status"
                className="rounded-md border border-teal-wash-border bg-teal-wash px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-teal-900"
              >
                <span>
                  Saved record <span className="font-mono font-medium">{savedNotice.id}</span> as{' '}
                  <strong>{HUMAN_VERDICT_LABEL[savedNotice.verdict]}</strong>.
                </span>
                <div className="flex items-center gap-4 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenHistory}
                    className="font-medium text-teal-accent hover:text-teal-accent-hover cursor-pointer"
                  >
                    View in History
                  </button>
                  <button
                    type="button"
                    onClick={handleStartFresh}
                    className="font-medium text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Next item
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 pt-1">
              <p className="text-xs text-ink-subtle">
                {verdict === 'approved' && 'Confirms original Q/A as dataset-ready.'}
                {verdict === 'corrected' && 'Stores edited Q/A as verified ground truth.'}
                {verdict === 'rejected' && 'Flags item for exclusion from final dataset.'}
              </p>
              <button
                type="button"
                onClick={handleSaveHumanJudgment}
                className="px-5 py-2.5 text-sm font-medium text-white bg-ink rounded-md hover:bg-teal-accent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Save Human Judgment
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
