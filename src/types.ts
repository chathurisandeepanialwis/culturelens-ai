export type LanguageCode = 'si' | 'ta' | 'en';

export type CategoryKey =
  | 'culturalRelevance'
  | 'languageQuality'
  | 'answerCorrectness'
  | 'visualGrounding';

export type CategoryStatus = 'pass' | 'needs_review' | 'fail' | 'uncertain';

export type AiRecommendation = 'approve' | 'revise' | 'reject' | 'uncertain';

export type HumanVerdict = 'pending' | 'approved' | 'corrected' | 'rejected';

export interface CategoryEvaluation {
  status: CategoryStatus;
  score: number | null;
  evidence: string;
  explanation: string;
}

export interface BiasSafetyCheck {
  inferredIdentityWarning: boolean;
  note: string;
}

export interface AiAssessment {
  overallRecommendation: AiRecommendation;
  overallSummary: string;
  confidenceNote: string;
  categories: Record<CategoryKey, CategoryEvaluation>;
  suggestedQuestionRevision: string;
  suggestedCorrection: string;
  biasSafetyCheck: BiasSafetyCheck;
  modelName: string;
  evaluatedAt: string;
}

export interface HumanReview {
  verdict: HumanVerdict;
  reviewerName: string;
  reviewedAt: string | null;
  correctedQuestion: string;
  correctedAnswer: string;
  categoryOverrides: Partial<Record<CategoryKey, CategoryStatus>>;
  notes: string;
}

export interface AnnotationRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  source: 'example' | 'upload';
  imageUrl: string;
  sampleImagePath?: string;
  imageName: string;
  language: LanguageCode;
  question: string;
  proposedAnswer: string;
  aiAssessment: AiAssessment | null;
  humanReview: HumanReview;
}

export type AppView = 'dashboard' | 'evaluate' | 'history' | 'methodology';

export const LANGUAGE_META: Record<
  LanguageCode,
  { label: string; nativeLabel: string; fontClass: string; questionPlaceholder: string; answerPlaceholder: string }
> = {
  si: {
    label: 'Sinhala',
    nativeLabel: 'සිංහල',
    fontClass: 'font-sinhala',
    questionPlaceholder: 'උදා: මෙම රූපයේ කෙසෙල් කොළය මත තබා ඇති ආහාරය කුමක්ද?',
    answerPlaceholder: 'උදා: කැට හැඩයට කපන ලද කිරිබත් සහ ලුණු මිරිස් දීසියක් තබා ඇත.',
  },
  ta: {
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    fontClass: 'font-tamil',
    questionPlaceholder: 'எ.கா: தரையில் அரிசி மாவால் வரையப்பட்ட வடிவமைப்பு என்ன?',
    answerPlaceholder: 'எ.கா: சிவப்புத் தரையில் வெண்ணிற அரிசி மாவால் கோலம் வரையப்பட்டுள்ளது.',
  },
  en: {
    label: 'English',
    nativeLabel: 'English',
    fontClass: '',
    questionPlaceholder: 'e.g., What woven objects are resting on the stone wall in the foreground?',
    answerPlaceholder: 'e.g., Two woven bamboo tea-harvesting baskets filled with green leaves.',
  },
};

export const CATEGORY_META: Array<{
  key: CategoryKey;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: 'culturalRelevance',
    label: 'Cultural Relevance',
    shortLabel: 'Cultural',
    description: 'Grounded in observable heritage, cuisine, architecture, craft, or practice without stereotyping.',
  },
  {
    key: 'languageQuality',
    label: 'Language Quality',
    shortLabel: 'Language',
    description: 'Grammatical accuracy, natural register, spelling, and correct Unicode script.',
  },
  {
    key: 'answerCorrectness',
    label: 'Answer Correctness',
    shortLabel: 'Correctness',
    description: 'Factual accuracy and responsiveness to the question given available evidence.',
  },
  {
    key: 'visualGrounding',
    label: 'Visual Grounding',
    shortLabel: 'Grounding',
    description: 'Concrete claims are directly verifiable from objects, details, and context in the image.',
  },
];

export const CATEGORY_STATUS_LABEL: Record<CategoryStatus, string> = {
  pass: 'Pass',
  needs_review: 'Needs review',
  fail: 'Fail',
  uncertain: 'Uncertain',
};

export const AI_RECOMMENDATION_LABEL: Record<AiRecommendation, string> = {
  approve: 'Suggest approve',
  revise: 'Suggest revision',
  reject: 'Suggest reject',
  uncertain: 'Uncertain — human needed',
};

export const HUMAN_VERDICT_LABEL: Record<HumanVerdict, string> = {
  pending: 'Pending review',
  approved: 'Approved',
  corrected: 'Corrected',
  rejected: 'Rejected',
};
