import { useState } from 'react';
import DivergingBarChart from '../components/charts/DivergingBarChart';
import GenreDumbbellChart from '../components/charts/GenreDumbbellChart';
import { rows, num, str } from '../lib/records';
import { asPercentagePoints, meanOf, ppValueLabel } from '../lib/visualizationData';
import type { VizProps } from './types';

export default function H1PhaseOneView({ result }: VizProps) {
  const users = rows(result.views.users);
  const dominant = rows(result.views.dominant);
  const genres = (result.views.genres as string[]) ?? [];
  const [chosenId, setChosenId] = useState('');
  const [chosenGenre, setChosenGenre] = useState<string | null>(null);
  const [sort, setSort] = useState<'difference' | 'magnitude' | 'user'>('difference');
  const [showAll, setShowAll] = useState(false);
  if (!users.length || !dominant.length) return <p className="surface p-4">No eligible users or genre comparisons were saved for this run.</p>;
  const options = dominant.map((r) => ({ userId: str(r, 'user_id'), genre: str(r, 'genre'),
    historyShare: num(r, 'history_share'), recommendationShare: num(r, 'recommendation_share'),
    differencePp: asPercentagePoints(num(r, 'amplification')) }));
  options.sort((a, b) => sort === 'magnitude' ? Math.abs(b.differencePp) - Math.abs(a.differencePp) :
    sort === 'user' ? Number(a.userId) - Number(b.userId) : b.differencePp - a.differencePp);
  const user = users.find((r) => str(r, 'user_id') === chosenId) ?? users[0];
  const userId = str(user, 'user_id');
  const hp = user.history_profile as Record<string, number>;
  const rp = user.recommendation_profile as Record<string, number>;
  const changed = genres.map((genre) => ({ genre, history: hp[genre] ?? 0, recommended: rp[genre] ?? 0 }));
  const positives = options.filter((r) => r.differencePp > 0).length;
  const negatives = options.filter((r) => r.differencePp < 0).length;
  const average = meanOf(options.map((r) => r.differencePp));
  return <div className="space-y-5">
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-base font-bold text-slate-900">Does SASRec reinforce dominant historical genres?</h2>
      <p className="text-xs text-slate-600" aria-live="polite">{options.length} users · <strong>{positives}</strong> increased · <strong>{negatives}</strong> decreased · {options.length - positives - negatives} unchanged · Mean change <strong>{ppValueLabel(average)}</strong></p>
    </header>
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-semibold text-slate-700">Order users by
        <select className="field mt-1" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="difference">Largest increases first</option><option value="magnitude">Largest absolute changes first</option><option value="user">User ID</option>
        </select>
      </label>
        </div>
        <DivergingBarChart values={options} selectedId={userId} onSelect={(id) => { setChosenId(id); setChosenGenre(null); }} />
      </div>
      <section className="min-w-0 space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-900">Selected user</h3>
        <label className="text-sm font-semibold text-slate-700">User
          <select className="field mt-1" value={userId} onChange={(e) => { setChosenId(e.target.value); setChosenGenre(null); }}>
            {options.map((row) => <option key={row.userId} value={row.userId}>User {row.userId} · {row.genre}</option>)}
          </select>
        </label>
      </div>
      <label className="inline-flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />Show all {genres.length} genres
      </label>
      <GenreDumbbellChart items={changed} selectedGenre={chosenGenre} onSelect={(genre) => setChosenGenre(chosenGenre === genre ? null : genre)} showAll={showAll} />
      </section>
    </div>
  </div>;
}
