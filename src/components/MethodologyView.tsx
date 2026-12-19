import { CATEGORY_META } from '../types';

export function MethodologyView() {
  return (
    <div className="max-w-3xl space-y-10">
      <div className="pb-6 border-b border-line">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
          Evaluation Methodology & Ethics
        </h1>
        <p className="mt-2 text-sm sm:text-base text-ink-muted leading-relaxed">
          Protocol guidelines governing culturally grounded visual question-answering (VQA) review in Sinhala (සිංහල), Tamil (தமிழ்), and English.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="font-serif text-xl font-semibold text-ink">1. Four Rubric Categories</h2>
        <div className="border-t border-line divide-y divide-line">
          {CATEGORY_META.map((cat) => (
            <div key={cat.key} className="py-4">
              <h3 className="text-sm font-semibold text-ink">{cat.label}</h3>
              <p className="mt-1 text-sm text-ink-muted leading-relaxed">{cat.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-ink">2. Evidence & Uncertain Protocol</h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          Every category assessment must cite concrete visual or linguistic evidence (such as visible objects, spatial relations, colors, or exact phrases in Sinhala, Tamil, or English). Whenever a photograph lacks sufficient visual anchors—for example, claiming an exact town, elevation, ingredient list, or date without signage—the evaluator marks the category as <strong className="text-ink">Uncertain</strong> with no numeric score (<span className="font-mono">—</span>) rather than guessing.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-ink">3. Separating AI Suggestions from Human Judgments</h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          CultureLens AI treats model output strictly as an advisory review aid. AI assessments never overwrite original dataset text and never finalize a record&apos;s verification status. Human reviewers explicitly record <strong className="text-ink">Approved</strong>, <strong className="text-ink">Corrected</strong>, or <strong className="text-ink">Rejected</strong> decisions, optionally overriding individual AI category ratings.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-ink">4. Anti-Bias & Identity Inference Policy</h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          The system is instructed never to infer ethnicity, race, caste, religion of individuals, or nationality from people&apos;s physical appearance or unattributed craft scenes. Items that ask annotators to classify people or unseen vendors by demographic identity are flagged for human review and recommended for rejection or reframing around observable artifacts.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-ink">5. Unicode CSV Export Specification</h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          Exported CSV files include a UTF-8 Byte Order Mark (<span className="font-mono">\uFEFF</span>) and RFC-4180 quoting so Sinhala (<span className="font-sinhala">සිංහල</span>) and Tamil (<span className="font-tamil">தமிழ்</span>) characters display cleanly across Microsoft Excel, Google Sheets, R, and Python (<span className="font-mono">pandas.read_csv(..., encoding=&apos;utf-8-sig&apos;)</span>). Advisory columns are prefixed with <span className="font-mono">ai_</span> and verified human fields are prefixed with <span className="font-mono">human_</span> to preserve clean provenance.
        </p>
      </section>

      <section className="space-y-3 pt-4 border-t border-line">
        <p className="text-xs text-ink-subtle leading-relaxed">
          Storage note: Evaluation history and uploaded preview thumbnails are persisted locally in your browser via <span className="font-mono">localStorage</span>. Multimodal analysis runs through a server-side endpoint without exposing API credentials to the browser. Export CSV regularly to back up dataset work.
        </p>
      </section>
    </div>
  );
}
