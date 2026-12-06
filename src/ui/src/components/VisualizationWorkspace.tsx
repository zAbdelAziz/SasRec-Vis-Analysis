import type { AnalysisResult, RawRow } from '../types/api';
import { findExample, str } from '../lib/records';
import { useAnalysisStore } from '../store/useAnalysisStore';
import H1PhaseOneView from '../visualizations/H1PhaseOneView';
import H3RepresentationView from '../visualizations/H3RepresentationView';
import H2PhaseOneView from '../visualizations/H2PhaseOneView';
import NotebookPhaseOneView from '../visualizations/NotebookPhaseOneView';
import H5PhaseTwoView from '../visualizations/H5PhaseTwoView';

const views = { 'h1-1-a': H1PhaseOneView, 'h2-1-a': H2PhaseOneView, 'h3-2-a': H3RepresentationView };
type Props = { hypothesis: string; phase: 1 | 2; pair: 'a' | 'b'; result: AnalysisResult | null };

export default function VisualizationWorkspace({ hypothesis, phase, pair, result }: Props) {
  const scope = `${hypothesis}-${phase}-${pair}`;
  const select = useAnalysisStore((s) => s.selectExample);
  const examples = result?.examples ?? [];
  const Component = views[scope as keyof typeof views];
  function onPick(row: RawRow, keys: string[]) {
    const example = findExample(examples, row, keys);
    if (example) select(scope, str(example, 'example_id'));
    else select(scope, null);
  }
  if (!result) return <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
    <p className="font-semibold text-slate-700">{phase === 1 && pair === 'b' ? 'No saved results loaded yet.' : 'No saved analysis for this pair and phase.'}</p>
    <p className="mt-2 text-sm text-slate-500">{phase === 1 && pair === 'b'
      ? 'Saved Pair B results should load automatically. If they do not appear, reload the data below.'
      : 'Run this analysis to generate its own results. No test data is displayed.'}</p>
  </div>;
  if (hypothesis === 'h5' && phase === 2 && pair === 'b') return <section className="space-y-3">
    <H5PhaseTwoView result={result} />
  </section>;
  if (phase === 1 && pair === 'b') return <NotebookPhaseOneView result={result} />;
  if (!Component) return <p className="surface p-4">This investigation is not part of the final demo.</p>;
  if (result.hypothesis === 'h1' && !Array.isArray(result.views.users)) {
    return <p className="surface p-4">This result does not contain the current genre analysis. Run the investigation again.</p>;
  }
  return <section className="space-y-3">
    {result.status !== 'complete' && <p className="text-xs text-amber-700">The saved analysis is incomplete.</p>}
    <Component result={result} scope={scope} onPick={onPick} />

  </section>;
}
