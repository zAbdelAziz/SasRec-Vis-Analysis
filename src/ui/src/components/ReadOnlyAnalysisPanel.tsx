import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { AnalysisResult } from '../types/api';

export default function ReadOnlyAnalysisPanel({ hypothesis, phase, pair, onResult }: {
  hypothesis: string; phase: 1 | 2; pair: 'a' | 'b'; onResult: (value: AnalysisResult | null) => void;
}) {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const value = await api.analysisResults(hypothesis, phase, pair);
      setResult(value); onResult(value); setError('');
    } catch (cause) {
      setResult(null); onResult(null);
      setError(cause instanceof ApiError && cause.status === 404
        ? 'Saved Phase II results are not available.'
        : cause instanceof Error ? cause.message : 'Unable to load saved results');
    } finally { setBusy(false); }
  }, [hypothesis, phase, pair, onResult]);
  useEffect(() => { void refresh(); }, [refresh]);

  return <div className="space-y-3 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span>{result ? `${result.n_records.toLocaleString()} users · saved notebook analysis` : 'Saved notebook analysis'}</span>
      <button type="button" className="btn-muted" disabled={busy} onClick={() => void refresh()}>
        {busy ? 'Loading…' : 'Reload saved results'}
      </button>
    </div>
    <p className="text-xs leading-relaxed text-slate-600">
      These results come from the full-cohort Phase II notebook. The dashboard reads the saved analysis; rerun the notebook to recompute it.
    </p>
    {error && <p role="alert" className="text-sm text-amber-800">{error}</p>}
  </div>;
}
