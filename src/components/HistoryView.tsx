import { useMemo, useState } from 'react';
import { Download, Eye, Pencil, RotateCcw, Search, Trash2, X } from 'lucide-react';
import {
  AI_RECOMMENDATION_LABEL,
  CATEGORY_META,
  CATEGORY_STATUS_LABEL,
  HUMAN_VERDICT_LABEL,
  LANGUAGE_META,
  type AnnotationRecord,
  type HumanVerdict,
  type LanguageCode,
} from '../types';
import { downloadCsvFile } from '../utils/csv';
import { ImageWithFallback } from './ImageWithFallback';

interface HistoryViewProps {
  records: AnnotationRecord[];
  initialVerdictFilter?: HumanVerdict | 'all';
  initialAiFlagFilter?: 'all' | 'uncertain' | 'bias';
  onEditRecord: (record: AnnotationRecord) => void;
  onDeleteRecord: (id: string) => void;
  onResetExamples: () => void;
}

const VERDICT_INK: Record<HumanVerdict, string> = {
  approved: 'text-emerald-700 font-medium',
  corrected: 'text-amber-700 font-medium',
  rejected: 'text-red-700 font-medium',
  pending: 'text-ink-subtle font-normal',
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export function HistoryView({
  records,
  initialVerdictFilter = 'all',
  initialAiFlagFilter = 'all',
  onEditRecord,
  onDeleteRecord,
  onResetExamples,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState<LanguageCode | 'all'>('all');
  const [verdictFilter, setVerdictFilter] = useState<HumanVerdict | 'all'>(initialVerdictFilter);
  const [aiFlagFilter, setAiFlagFilter] = useState<'all' | 'uncertain' | 'bias'>(initialAiFlagFilter);

  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...records]
      .filter((r) => {
        if (langFilter !== 'all' && r.language !== langFilter) return false;
        if (verdictFilter !== 'all' && r.humanReview.verdict !== verdictFilter) return false;
        if (aiFlagFilter === 'uncertain') {
          const isUncertain =
            r.aiAssessment?.overallRecommendation === 'uncertain' ||
            (r.aiAssessment &&
              Object.values(r.aiAssessment.categories).some((c) => c.status === 'uncertain'));
          if (!isUncertain) return false;
        }
        if (aiFlagFilter === 'bias') {
          if (!r.aiAssessment?.biasSafetyCheck.inferredIdentityWarning) return false;
        }
        if (!q) return true;
        return (
          r.id.toLowerCase().includes(q) ||
          r.question.toLowerCase().includes(q) ||
          r.proposedAnswer.toLowerCase().includes(q) ||
          r.humanReview.correctedQuestion.toLowerCase().includes(q) ||
          r.humanReview.correctedAnswer.toLowerCase().includes(q) ||
          r.humanReview.reviewerName.toLowerCase().includes(q) ||
          r.imageName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [records, search, langFilter, verdictFilter, aiFlagFilter]);

  const inspectedRecord = inspectedId ? records.find((r) => r.id === inspectedId) ?? null : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Annotation History
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Inspect side-by-side AI advisory drafts and verified human judgments. Export Unicode CSV for downstream training or audit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {confirmReset ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-ink-muted">Restore 5 synthetic examples?</span>
              <button
                type="button"
                onClick={() => {
                  onResetExamples();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1.5 font-medium text-white bg-red-700 rounded hover:bg-red-800 cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 font-medium text-ink-muted border border-line rounded hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-muted border border-line rounded-md hover:text-ink hover:border-line-strong transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              Restore Examples
            </button>
          )}

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => downloadCsvFile(filtered, 'culturelens-filtered')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-accent border border-teal-accent rounded-md bg-white hover:bg-teal-wash disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            Export Filtered ({filtered.length})
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, Sinhala / Tamil / English text, or reviewer…"
            className="w-full rounded-md border border-line-strong bg-white pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-subtle/70 focus:border-teal-accent"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Filter by language" className="inline-flex p-1 bg-surface-alt rounded-md">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'si', label: 'Sinhala' },
                { id: 'ta', label: 'Tamil' },
                { id: 'en', label: 'English' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLangFilter(item.id)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  langFilter === item.id ? 'bg-white text-teal-accent shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by human verification status"
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value as HumanVerdict | 'all')}
            className="px-3 py-2 text-xs font-medium text-ink bg-white border border-line-strong rounded-md cursor-pointer"
          >
            <option value="all">All human statuses</option>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="corrected">Corrected</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            aria-label="Filter by AI advisory flag"
            value={aiFlagFilter}
            onChange={(e) => setAiFlagFilter(e.target.value as 'all' | 'uncertain' | 'bias')}
            className="px-3 py-2 text-xs font-medium text-ink bg-white border border-line-strong rounded-md cursor-pointer"
          >
            <option value="all">All AI flags</option>
            <option value="uncertain">AI marked uncertain</option>
            <option value="bias">Identity inference warning</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="border border-line rounded-lg bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <p className="text-sm font-medium text-ink">No matching annotation records</p>
            <p className="text-xs text-ink-muted">
              Try adjusting your search query or clearing the active filters.
            </p>
            {(search || langFilter !== 'all' || verdictFilter !== 'all' || aiFlagFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setLangFilter('all');
                  setVerdictFilter('all');
                  setAiFlagFilter('all');
                }}
                className="mt-2 text-xs font-medium text-teal-accent hover:text-teal-accent-hover cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface text-xs font-medium text-ink-subtle border-b border-line">
                  <th className="py-3 px-5">Record</th>
                  <th className="py-3 px-4">Language</th>
                  <th className="py-3 px-4">Question & Answer</th>
                  <th className="py-3 px-4">AI suggestion (advisory)</th>
                  <th className="py-3 px-4">Human judgment (verified)</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filtered.map((record) => {
                  const langMeta = LANGUAGE_META[record.language];
                  const activeQ =
                    record.humanReview.verdict === 'corrected' && record.humanReview.correctedQuestion
                      ? record.humanReview.correctedQuestion
                      : record.question;
                  const activeA =
                    record.humanReview.verdict === 'corrected' && record.humanReview.correctedAnswer
                      ? record.humanReview.correctedAnswer
                      : record.proposedAnswer;

                  return (
                    <tr key={record.id} className="hover:bg-surface/60 transition-colors align-top">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-start gap-3">
                          <ImageWithFallback
                            src={record.imageUrl}
                            alt={record.imageName}
                            className="w-12 h-9 object-cover rounded border border-line shrink-0 mt-0.5"
                          />
                          <div>
                            <p className="font-mono text-xs font-medium text-ink tabular-nums">
                              {record.id}
                            </p>
                            <p className="text-xs text-ink-subtle tabular-nums">
                              {record.source === 'example' ? 'Example' : 'Upload'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-ink-muted">
                        <span className="block text-ink">{langMeta.label}</span>
                        <span className={`text-ink-subtle ${langMeta.fontClass}`}>{langMeta.nativeLabel}</span>
                      </td>

                      <td className="py-3.5 px-4 max-w-[340px]">
                        <p className={`text-xs font-medium text-ink line-clamp-2 ${langMeta.fontClass}`}>
                          {activeQ}
                        </p>
                        <p className={`text-xs text-ink-muted mt-1 line-clamp-2 ${langMeta.fontClass}`}>
                          {activeA}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-ink-muted">
                        {record.aiAssessment ? (
                          <>
                            <span>{AI_RECOMMENDATION_LABEL[record.aiAssessment.overallRecommendation]}</span>
                            {record.aiAssessment.biasSafetyCheck.inferredIdentityWarning && (
                              <span className="block text-red-700 mt-0.5">Identity inference flag</span>
                            )}
                          </>
                        ) : (
                          <span className="text-ink-subtle">Not evaluated</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        <span className={VERDICT_INK[record.humanReview.verdict]}>
                          {HUMAN_VERDICT_LABEL[record.humanReview.verdict]}
                        </span>
                        {record.humanReview.reviewerName && (
                          <span className="block text-ink-subtle mt-0.5">
                            {record.humanReview.reviewerName}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {confirmDeleteId === record.id ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRecord(record.id);
                                setConfirmDeleteId(null);
                                if (inspectedId === record.id) setInspectedId(null);
                              }}
                              className="font-medium text-red-700 hover:text-red-800 cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-ink-subtle hover:text-ink cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setInspectedId(record.id)}
                              aria-label={`Inspect ${record.id}`}
                              className="text-ink-muted hover:text-teal-accent transition-colors cursor-pointer"
                            >
                              <Eye className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditRecord(record)}
                              aria-label={`Edit ${record.id}`}
                              className="text-ink-muted hover:text-teal-accent transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(record.id)}
                              aria-label={`Delete ${record.id}`}
                              className="text-ink-muted hover:text-red-700 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Side-by-Side Inspector Modal */}
      {inspectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-modal-title"
          onClick={() => setInspectedId(null)}
        >
          <div
            className="bg-white border border-line-strong rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4">
              <div>
                <h2 id="inspect-modal-title" className="font-serif text-xl font-semibold text-ink">
                  Record {inspectedRecord.id}
                </h2>
                <p className="text-xs text-ink-subtle tabular-nums mt-0.5">
                  {LANGUAGE_META[inspectedRecord.language].label} · Updated {formatDateTime(inspectedRecord.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedId(null)}
                aria-label="Close inspector"
                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Image + Original Input */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-5">
                  <ImageWithFallback
                    src={inspectedRecord.imageUrl}
                    alt={inspectedRecord.imageName}
                    className="w-full aspect-[4/3] object-cover rounded-md border border-line"
                  />
                  <p className="mt-1.5 text-xs text-ink-subtle truncate">{inspectedRecord.imageName}</p>
                </div>
                <div className="md:col-span-7 space-y-4">
                  <div>
                    <p className="text-xs font-medium text-ink-subtle">Original question</p>
                    <p className={`mt-1 text-sm text-ink ${LANGUAGE_META[inspectedRecord.language].fontClass}`}>
                      {inspectedRecord.question}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ink-subtle">Original proposed answer</p>
                    <p className={`mt-1 text-sm text-ink ${LANGUAGE_META[inspectedRecord.language].fontClass}`}>
                      {inspectedRecord.proposedAnswer}
                    </p>
                  </div>
                </div>
              </div>

              {/* Side-by-side provenance comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-line">
                {/* AI Advisory */}
                <div className="rounded-md border border-line bg-surface p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">AI Suggestion (Advisory)</h3>
                    <p className="text-xs text-ink-subtle">Unverified model output</p>
                  </div>
                  {inspectedRecord.aiAssessment ? (
                    <>
                      <p className="text-xs font-semibold text-ink">
                        {AI_RECOMMENDATION_LABEL[inspectedRecord.aiAssessment.overallRecommendation]}
                      </p>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        {inspectedRecord.aiAssessment.overallSummary}
                      </p>
                      <div className="divide-y divide-line border-t border-line">
                        {CATEGORY_META.map((meta) => {
                          const cat = inspectedRecord.aiAssessment!.categories[meta.key];
                          return (
                            <div key={meta.key} className="py-2 text-xs">
                              <div className="flex justify-between font-medium text-ink">
                                <span>{meta.label}</span>
                                <span className="font-mono tabular-nums">
                                  {CATEGORY_STATUS_LABEL[cat.status]} · {cat.score !== null ? `${cat.score}/5` : '—'}
                                </span>
                              </div>
                              <p className="text-ink-muted mt-0.5 leading-relaxed">{cat.evidence}</p>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-ink-subtle">No AI assessment recorded for this item.</p>
                  )}
                </div>

                {/* Human Verified */}
                <div className="rounded-md border border-line-strong bg-white p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">Human Judgment (Verified)</h3>
                    <p className="text-xs text-ink-subtle">
                      {inspectedRecord.humanReview.reviewerName
                        ? `${inspectedRecord.humanReview.reviewerName} · ${formatDateTime(inspectedRecord.humanReview.reviewedAt)}`
                        : 'Awaiting human review'}
                    </p>
                  </div>
                  <p className={`text-sm ${VERDICT_INK[inspectedRecord.humanReview.verdict]}`}>
                    {HUMAN_VERDICT_LABEL[inspectedRecord.humanReview.verdict]}
                  </p>
                  {inspectedRecord.humanReview.verdict === 'corrected' && (
                    <div className="space-y-2 pt-1 border-t border-line">
                      <div>
                        <p className="text-xs text-ink-subtle">Verified question</p>
                        <p className={`text-xs text-ink mt-0.5 ${LANGUAGE_META[inspectedRecord.language].fontClass}`}>
                          {inspectedRecord.humanReview.correctedQuestion}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-ink-subtle">Verified answer</p>
                        <p className={`text-xs text-ink mt-0.5 ${LANGUAGE_META[inspectedRecord.language].fontClass}`}>
                          {inspectedRecord.humanReview.correctedAnswer}
                        </p>
                      </div>
                    </div>
                  )}
                  {Object.keys(inspectedRecord.humanReview.categoryOverrides ?? {}).length > 0 && (
                    <div className="text-xs text-ink-muted border-t border-line pt-2">
                      <span className="font-medium text-ink block mb-1">Human category overrides:</span>
                      {Object.entries(inspectedRecord.humanReview.categoryOverrides).map(([k, v]) => {
                        const label = CATEGORY_META.find((m) => m.key === k)?.label ?? k;
                        return (
                          <p key={k}>
                            {label}: <strong>{CATEGORY_STATUS_LABEL[v as keyof typeof CATEGORY_STATUS_LABEL]}</strong>
                          </p>
                        );
                      })}
                    </div>
                  )}
                  {inspectedRecord.humanReview.notes && (
                    <div className="text-xs text-ink-muted border-t border-line pt-2">
                      <span className="font-medium text-ink block mb-0.5">Reviewer notes:</span>
                      <p className="leading-relaxed">{inspectedRecord.humanReview.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-line flex items-center justify-end gap-3 bg-surface">
              <button
                type="button"
                onClick={() => setInspectedId(null)}
                className="px-4 py-2 text-sm font-medium text-ink-muted border border-line-strong rounded-md bg-white hover:text-ink cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = inspectedRecord;
                  setInspectedId(null);
                  onEditRecord(target);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-accent rounded-md hover:bg-teal-accent-hover cursor-pointer"
              >
                Open in Evaluator
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
