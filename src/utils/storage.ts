import type { AnnotationRecord } from '../types';
import { SYNTHETIC_EXAMPLES } from '../data/syntheticExamples';

const STORAGE_KEY = 'culturelens_records_v1';
const REVIEWER_KEY = 'culturelens_reviewer_name_v1';

export function loadRecords(): AnnotationRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return SYNTHETIC_EXAMPLES;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return SYNTHETIC_EXAMPLES;
    }
    return parsed as AnnotationRecord[];
  } catch {
    return SYNTHETIC_EXAMPLES;
  }
}

export function saveRecords(records: AnnotationRecord[]): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'QuotaExceededError'
        ? 'Browser storage limit reached. Please export your records to CSV and delete older uploaded items.'
        : 'Unable to save annotation records in browser storage.';
    return { ok: false, error: message };
  }
}

export function resetRecordsToExamples(): AnnotationRecord[] {
  saveRecords(SYNTHETIC_EXAMPLES);
  return SYNTHETIC_EXAMPLES;
}

export function loadReviewerName(): string {
  try {
    return window.localStorage.getItem(REVIEWER_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveReviewerName(name: string): void {
  try {
    window.localStorage.setItem(REVIEWER_KEY, name.trim());
  } catch {
    // Ignore preference storage errors
  }
}
