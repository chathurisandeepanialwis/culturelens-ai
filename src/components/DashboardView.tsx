import { ArrowRight, Plus } from 'lucide-react';
import {
  AI_RECOMMENDATION_LABEL,
  CATEGORY_META,
  HUMAN_VERDICT_LABEL,
  LANGUAGE_META,
  type AnnotationRecord,
  type CategoryKey,
  type HumanVerdict,
  type LanguageCode,
} from '../types';
import { ImageWithFallback } from './ImageWithFallback';

interface DashboardViewProps {
  records: AnnotationRecord[];
  onStartNew: () => void;
  onOpenRecord: (record: AnnotationRecord) => void;
  onOpenHistoryWithFilter: (filter: { verdict?: HumanVerdict | 'all'; aiFlag?: 'all' | 'uncertain' | 'bias' }) => void;
}

const VERDICT_TEXT_CLASS: Record<HumanVerdict, string> = {
  approved: 'text-emerald-700 font-medium',
  corrected: 'text-amber-700 font-medium',
  rejected: 'text-red-700 font-medium',
  pending: 'text-ink-subtle font-normal',
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function DashboardView({
  records,
  onStartNew,
  onOpenRecord,
  onOpenHistoryWithFilter,
}: DashboardViewProps) {
  const total = records.length;
  const approvedCount = records.filter((r) => r.humanReview.verdict === 'approved').length;
  const correctedCount = records.filter((r) => r.humanReview.verdict === 'corrected').length;
  const rejectedCount = records.filter((r) => r.humanReview.verdict === 'rejected').length;
  const pendingCount = records.filter((r) => r.humanReview.verdict === 'pending').length;
  const verifiedCount = approvedCount + correctedCount + rejectedCount;

  const uncertainCount = records.filter(
    (r) =>
      r.aiAssessment?.overallRecommendation === 'uncertain' ||
      (r.aiAssessment &&
        Object.values(r.aiAssessment.categories).some((c) => c.status === 'uncertain')),
  ).length;

  const biasFlagCount = records.filter(
    (r) => r.aiAssessment?.biasSafetyCheck.inferredIdentityWarning,
  ).length;

  const languages: LanguageCode[] = ['si', 'ta', 'en'];
  const langStats = languages.map((code) => {
    const subset = records.filter((r) => r.language === code);
    const verified = subset.filter((r) => r.humanReview.verdict !== 'pending').length;
    return {
      code,
      label: LANGUAGE_META[code].label,
      native: LANGUAGE_META[code].nativeLabel,
      count: subset.length,
      verified,
      pct: total > 0 ? Math.round((subset.length / total) * 100) : 0,
    };
  });

  const categoryStats = CATEGORY_META.map((meta) => {
    const evaluated = records
      .map((r) => r.aiAssessment?.categories[meta.key as CategoryKey])
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const scored = evaluated.filter((c) => typeof c.score === 'number') as Array<{
      score: number;
      status: string;
    }>;
    const avg = scored.length > 0 ? scored.reduce((acc, s) => acc + s.score, 0) / scored.length : null;
    const uncertain = evaluated.filter((c) => c.status === 'uncertain').length;
    const passCount = evaluated.filter((c) => c.status === 'pass').length;
    return {
      ...meta,
      avg,
      scoredCount: scored.length,
      uncertain,
      passCount,
      evaluatedCount: evaluated.length,
    };
  });

  const recentRecords = [...records]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-10">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div className="max-w-2xl">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Dataset Evaluation Overview
          </h1>
          <p className="mt-2 text-sm sm:text-base text-ink-muted leading-relaxed">
            Audit culturally grounded visual question-answering pairs in Sinhala, Tamil, and English. AI assessments remain advisory until verified by a human reviewer.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-teal-accent border border-teal-accent rounded-md bg-white hover:bg-teal-wash transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          New Evaluation
        </button>
      </div>

      {/* KPI Strip — Full width with hairline dividers */}
      <section aria-label="Annotation statistics" className="grid grid-cols-2 lg:grid-cols-4 border border-line rounded-lg bg-white divide-y lg:divide-y-0 lg:divide-x divide-line">
        <div className="p-6">
          <p className="text-xs font-medium text-ink-subtle">Total dataset items</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-ink tabular-nums">{total}</p>
          <p className="mt-2 text-xs text-ink-muted tabular-nums">
            {records.filter((r) => r.source === 'example').length} examples
            <span aria-hidden="true" className="mx-1.5">·</span>
            {records.filter((r) => r.source === 'upload').length} uploaded
          </p>
        </div>

        <div className="p-6 border-l border-line lg:border-l-0">
          <p className="text-xs font-medium text-ink-subtle">Human verified</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-teal-accent tabular-nums">
            {verifiedCount}
          </p>
          <p className="mt-2 text-xs text-ink-muted tabular-nums">
            {approvedCount} approved
            <span aria-hidden="true" className="mx-1.5">·</span>
            {correctedCount} corrected
            <span aria-hidden="true" className="mx-1.5">·</span>
            {rejectedCount} rejected
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-ink-subtle">Pending human review</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-ink tabular-nums">
            {pendingCount}
          </p>
          <button
            type="button"
            onClick={() => onOpenHistoryWithFilter({ verdict: 'pending', aiFlag: 'all' })}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-accent hover:text-teal-accent-hover cursor-pointer"
          >
            Review queue
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 border-l border-line lg:border-l-0">
          <p className="text-xs font-medium text-ink-subtle">AI uncertain or flagged</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-ink tabular-nums">
            {uncertainCount}
          </p>
          <button
            type="button"
            onClick={() => onOpenHistoryWithFilter({ verdict: 'all', aiFlag: 'uncertain' })}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer tabular-nums"
          >
            {biasFlagCount > 0 ? `${biasFlagCount} ethics warning` : 'Inspect uncertain'}
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </section>

      {/* Two-Column Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Language Breakdown */}
        <section className="lg:col-span-5 flex flex-col border border-line rounded-lg bg-white p-6">
          <div className="pb-4 border-b border-line">
            <h2 className="font-serif text-lg font-semibold text-ink">Language Coverage</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Record distribution and human verification progress across scripts.
            </p>
          </div>
          <div className="mt-6 space-y-5 flex-1">
            {langStats.map((stat) => (
              <div key={stat.code}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <div className="flex items-baseline gap-2">
                    <span className="font-medium text-ink">{stat.label}</span>
                    <span className={`text-xs text-ink-subtle ${LANGUAGE_META[stat.code].fontClass}`}>
                      {stat.native}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    {stat.count} items ({stat.pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full bg-surface-alt rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-teal-accent transition-all duration-200"
                    style={{ width: `${stat.pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-ink-subtle tabular-nums">
                  {stat.verified} of {stat.count} human-verified
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Evaluation Categories */}
        <section className="lg:col-span-7 flex flex-col border border-line rounded-lg bg-white p-6">
          <div className="pb-4 border-b border-line flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">Rubric Quality Averages</h2>
              <p className="mt-1 text-xs text-ink-muted">
                AI advisory scores (1–5 scale), excluding items marked uncertain.
              </p>
            </div>
            <span className="text-xs text-ink-subtle whitespace-nowrap">Advisory only</span>
          </div>

          <div className="mt-2 divide-y divide-line flex-1">
            {categoryStats.map((cat) => (
              <div key={cat.key} className="py-4 flex items-center justify-between gap-6">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{cat.label}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{cat.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-medium text-ink tabular-nums">
                    {cat.avg !== null ? `${cat.avg.toFixed(1)} / 5.0` : '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-subtle tabular-nums whitespace-nowrap">
                    {cat.passCount}/{cat.evaluatedCount} pass
                    {cat.uncertain > 0 ? ` · ${cat.uncertain} uncertain` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Annotation Queue Table */}
      <section className="border border-line rounded-lg bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">Recent Records</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Select any record to inspect AI evidence or record a verified human judgment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenHistoryWithFilter({ verdict: 'all', aiFlag: 'all' })}
            className="text-sm font-medium text-teal-accent hover:text-teal-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all ({total})
          </button>
        </div>

        {recentRecords.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-ink-muted">No evaluation records yet.</p>
            <button
              type="button"
              onClick={onStartNew}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-teal-accent rounded-md hover:bg-teal-accent-hover cursor-pointer"
            >
              Evaluate First Item
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface text-xs font-medium text-ink-subtle border-b border-line">
                  <th className="py-3 px-6">Item</th>
                  <th className="py-3 px-4">Language</th>
                  <th className="py-3 px-4">Question preview</th>
                  <th className="py-3 px-4">AI suggestion (advisory)</th>
                  <th className="py-3 px-4">Human judgment (verified)</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {recentRecords.map((record) => {
                  const langMeta = LANGUAGE_META[record.language];
                  const aiLabel = record.aiAssessment
                    ? AI_RECOMMENDATION_LABEL[record.aiAssessment.overallRecommendation]
                    : 'Not evaluated';
                  const hasBiasWarning = Boolean(record.aiAssessment?.biasSafetyCheck.inferredIdentityWarning);

                  return (
                    <tr key={record.id} className="hover:bg-surface/60 transition-colors">
                      <td className="py-3 px-6 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <ImageWithFallback
                            src={record.imageUrl}
                            alt={record.imageName}
                            className="w-12 h-9 object-cover rounded border border-line shrink-0"
                          />
                          <div>
                            <p className="font-mono text-xs font-medium text-ink tabular-nums">{record.id}</p>
                            <p className="text-xs text-ink-subtle tabular-nums">
                              {formatDate(record.updatedAt)}
                              {record.source === 'example' ? ' · Example' : ' · Upload'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-ink-muted">
                        {langMeta.label}
                      </td>
                      <td className="py-3 px-4 max-w-[280px]">
                        <p className={`text-sm text-ink truncate ${langMeta.fontClass}`}>
                          {record.question}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-ink-muted">
                        <span>{aiLabel}</span>
                        {hasBiasWarning && (
                          <span className="block text-red-700 mt-0.5">Identity inference flag</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <span className={VERDICT_TEXT_CLASS[record.humanReview.verdict]}>
                          {HUMAN_VERDICT_LABEL[record.humanReview.verdict]}
                        </span>
                        {record.humanReview.reviewerName && (
                          <span className="block text-ink-subtle mt-0.5">
                            {record.humanReview.reviewerName}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenRecord(record)}
                          className="text-xs font-medium text-teal-accent hover:text-teal-accent-hover cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
