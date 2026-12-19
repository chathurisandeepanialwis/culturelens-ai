import { useCallback, useEffect, useState } from 'react';
import type { AnnotationRecord, AppView, HumanVerdict } from './types';
import {
  loadRecords,
  loadReviewerName,
  resetRecordsToExamples,
  saveRecords,
  saveReviewerName,
} from './utils/storage';
import { downloadCsvFile } from './utils/csv';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { EvaluateView } from './components/EvaluateView';
import { HistoryView } from './components/HistoryView';
import { MethodologyView } from './components/MethodologyView';

export default function App() {
  const [records, setRecords] = useState<AnnotationRecord[]>(() => loadRecords());
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [activeRecord, setActiveRecord] = useState<AnnotationRecord | null>(null);
  const [reviewerName, setReviewerName] = useState<string>(() => loadReviewerName());
  const [historyFilter, setHistoryFilter] = useState<{
    verdict: HumanVerdict | 'all';
    aiFlag: 'all' | 'uncertain' | 'bias';
    key: number;
  }>({ verdict: 'all', aiFlag: 'all', key: 0 });
  const [storageWarning, setStorageWarning] = useState<string>('');

  useEffect(() => {
    const res = saveRecords(records);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
    } else {
      setStorageWarning('');
    }
  }, [records]);

  const handleReviewerNameChange = useCallback((name: string) => {
    setReviewerName(name);
    saveReviewerName(name);
  }, []);

  const generateNextId = useCallback((): string => {
    const maxNum = records.reduce((max, rec) => {
      const match = /^CL-(\d+)$/.exec(rec.id);
      const num = match ? Number.parseInt(match[1], 10) : 0;
      return Math.max(max, num);
    }, 0);
    return `CL-${String(maxNum + 1).padStart(3, '0')}`;
  }, [records]);

  const handleSaveRecord = useCallback(
    (incoming: AnnotationRecord): { ok: boolean; error?: string } => {
      let nextList: AnnotationRecord[];
      const exists = records.some((r) => r.id === incoming.id);
      if (exists) {
        nextList = records.map((r) => (r.id === incoming.id ? incoming : r));
      } else {
        nextList = [incoming, ...records];
      }
      const persistRes = saveRecords(nextList);
      if (!persistRes.ok) {
        return persistRes;
      }
      setRecords(nextList);
      setActiveRecord(incoming);
      return { ok: true };
    },
    [records],
  );

  const handleDeleteRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setActiveRecord((prev) => (prev?.id === id ? null : prev));
  }, []);

  const handleResetExamples = useCallback(() => {
    const fresh = resetRecordsToExamples();
    setRecords(fresh);
    setActiveRecord(null);
  }, []);

  const handleOpenRecord = useCallback((record: AnnotationRecord) => {
    setActiveRecord(record);
    setActiveView('evaluate');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartNew = useCallback(() => {
    setActiveRecord(null);
    setActiveView('evaluate');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenHistoryWithFilter = useCallback(
    (filter: { verdict?: HumanVerdict | 'all'; aiFlag?: 'all' | 'uncertain' | 'bias' }) => {
      setHistoryFilter((prev) => ({
        verdict: filter.verdict ?? 'all',
        aiFlag: filter.aiFlag ?? 'all',
        key: prev.key + 1,
      }));
      setActiveView('history');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const handleNavigate = useCallback((view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-ink">
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        onExportCsv={() => downloadCsvFile(records, 'culturelens-annotations')}
        exportDisabled={records.length === 0}
      />

      {storageWarning && (
        <div role="alert" className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-900">
          {storageWarning}
        </div>
      )}

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {activeView === 'dashboard' && (
          <DashboardView
            records={records}
            onStartNew={handleStartNew}
            onOpenRecord={handleOpenRecord}
            onOpenHistoryWithFilter={handleOpenHistoryWithFilter}
          />
        )}

        {activeView === 'evaluate' && (
          <EvaluateView
            activeRecord={activeRecord}
            reviewerNameDefault={reviewerName}
            onReviewerNameChange={handleReviewerNameChange}
            onSaveRecord={handleSaveRecord}
            onClearActive={() => setActiveRecord(null)}
            onOpenHistory={() => handleOpenHistoryWithFilter({ verdict: 'all', aiFlag: 'all' })}
            generateNextId={generateNextId}
          />
        )}

        {activeView === 'history' && (
          <HistoryView
            key={historyFilter.key}
            records={records}
            initialVerdictFilter={historyFilter.verdict}
            initialAiFlagFilter={historyFilter.aiFlag}
            onEditRecord={handleOpenRecord}
            onDeleteRecord={handleDeleteRecord}
            onResetExamples={handleResetExamples}
          />
        )}

        {activeView === 'methodology' && <MethodologyView />}
      </main>

      <footer className="border-t border-line bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-subtle">
          <p>CultureLens AI · Cultural VQA Dataset Quality Workbench</p>
          <p>Sinhala · Tamil · English · Synthetic example records included for demonstration</p>
        </div>
      </footer>
    </div>
  );
}
