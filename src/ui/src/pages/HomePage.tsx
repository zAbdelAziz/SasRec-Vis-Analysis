import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { availablePhases, hypotheses, hypothesisGroups } from '../content/hypotheses';
import { api } from '../api/client';
import type { LayoutContext } from '../components/Layout';

export default function HomePage() {
  const { status, refresh } = useOutletContext<LayoutContext>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const model = status?.model;
  const dataset = status?.dataset;

  async function reloadModel() {
    setBusy(true);
    setError('');
    try { await api.loadModel(); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to reload the checkpoint'); }
    finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <header>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Understanding SASRec recommendations</h1>
      <p className="mt-1 text-sm text-slate-600">
        Does SASRec preserve or reshape users' historical movie interaction profiles? We investigate its recommendations (Phase I) and learned internals (Phase II).
      </p>
    </header>

    <section aria-label="Dataset, model and recommendation task" className="surface p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="font-bold text-slate-900">MovieLens-1M</h2>
          <p className="text-xs text-slate-500">Processed SASRec dataset</p>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-slate-600">
          <div><dd className="text-xl font-bold tabular-nums text-slate-900">6,040</dd><dt>Users</dt></div>
          <div><dd className="text-xl font-bold tabular-nums text-slate-900">3,416</dd><dt>Movies</dt></div>
          <div><dd className="text-xl font-bold tabular-nums text-slate-900">999,611</dd><dt>Interactions</dt></div>
        </dl>
      </div>

      <div className="mt-3 border-t border-slate-100 pt-3">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">Task: next-item prediction</h3>
          <p className="text-xs text-slate-500">Saved example · User 2648 · selected input movies and first 3 recommendations</p>
        </div>
        <div className="grid items-stretch gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,0.8fr)_auto_minmax(0,1fr)]">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Input</h4>
            <p className="mt-1 text-sm font-semibold text-slate-900">Up to 200 historical movie interactions</p>
            <p className="text-xs text-slate-500">Ordered by rating time</p>
            <ul className="mt-2 space-y-0.5 text-xs text-slate-700">
              <li>The Day the Earth Stood Still (1951)</li>
              <li>Planet of the Apes (1968)</li>
              <li>Twelve Monkeys (1995)</li>
            </ul>
          </div>
          <div aria-hidden="true" className="self-center text-center text-lg text-slate-400"><span className="hidden md:inline">→</span><span className="md:hidden">↓</span></div>
          <div className="flex flex-col justify-center rounded-xl border border-teal-200 bg-teal-50/60 p-3 text-center">
            <h4 className="text-xs font-bold uppercase tracking-wide text-teal-700">Model</h4>
            <p className="mt-1 text-xl font-bold text-slate-900">SASRec</p>
            <p className="text-xs text-slate-700">Self-Attentive Sequential Recommendation</p>
            <p className="mt-1 text-xs text-teal-800">Predicts the next movie interaction</p>
          </div>
          <div aria-hidden="true" className="self-center text-center text-lg text-slate-400"><span className="hidden md:inline">→</span><span className="md:hidden">↓</span></div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Output</h4>
            <p className="mt-1 text-sm font-semibold text-slate-900">Top 20 unseen movies</p>
            <p className="text-xs text-slate-500">Ranked by model score</p>
            <ol className="mt-2 list-inside list-decimal space-y-0.5 text-xs text-slate-700">
              <li>Soylent Green (1973)</li>
              <li>Fantastic Voyage (1966)</li>
              <li>The Fly (1958)</li>
            </ol>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-600">Rating values are not model inputs. Genres, release years, age and gender are used for analysis only.</p>
      </div>
    </section>

    <section aria-label="AI assistance by research pair" className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
        <strong className="text-slate-900">Pair A</strong><span className="mx-2 text-slate-300">·</span><strong>Phase I:</strong> No AI assistance <span className="mx-1 text-slate-300">·</span> <strong>Phase II:</strong> AI assistance
      </div>
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
        <strong className="text-slate-900">Pair B</strong><span className="mx-2 text-slate-300">·</span><strong>Phase I:</strong> AI assistance <span className="mx-1 text-slate-300">·</span> <strong>Phase II:</strong> No AI assistance (not available)
      </div>
    </section>

    <section aria-label="Investigations">
      <h2 className="mb-2 text-base font-semibold text-slate-900">Investigations</h2>
      <div className="grid gap-3 lg:grid-cols-3">
        {hypothesisGroups.map(group => <div key={group.id} className="min-w-0">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{group.label}</h3>
          <div className="space-y-2">
            {hypotheses.filter(hypothesis => hypothesis.group === group.id).map(hypothesis => <Link
              to={`/hypotheses/${hypothesis.id}`} key={hypothesis.id}
              className="surface group block p-3 transition hover:border-teal-300">
              <div className="text-xs font-semibold text-teal-700">H{Number(hypothesis.accent)} · {availablePhases(hypothesis).map(phase => `Phase ${phase === 1 ? 'I' : 'II'}`).join(' / ')}</div>
              <h4 className="mt-0.5 text-sm font-semibold text-slate-900 group-hover:text-teal-800">{hypothesis.short}</h4>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{hypothesis.question}</p>
            </Link>)}
          </div>
        </div>)}
      </div>
    </section>

    <section aria-label="Data and model status" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
      <span className="font-semibold text-slate-600">Data &amp; model</span>
      <span>Metadata: <strong className={dataset?.id_mapping === 'verified' ? 'text-emerald-700' : 'text-amber-700'}>{dataset?.id_mapping ?? 'unknown'}</strong></span>
      <span className={model?.ready ? 'text-emerald-700' : 'text-amber-700'}>{model?.ready ? 'Model ready' : 'Model not ready'}</span>
      <div className="flex items-center gap-3 lg:ml-auto">
        <button type="button" onClick={() => void refresh()} className="underline underline-offset-2 hover:text-slate-900">Refresh status</button>
        {model?.checkpoint_found && <button type="button" disabled={busy} onClick={() => void reloadModel()}
          className="underline underline-offset-2 hover:text-slate-900">{busy ? 'Loading…' : 'Reload checkpoint'}</button>}
      </div>
      {(error || model?.error) && <p role="alert" className="w-full text-xs text-red-700">{error || model?.error}</p>}
    </section>
  </div>;
}
