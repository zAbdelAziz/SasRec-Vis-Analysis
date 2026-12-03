import { useState } from 'react';
import type { Data } from 'plotly.js';
import PlotFrame from '../components/PlotFrame';
import type { VizProps } from './types';

type Matched = {
  user_id: number; distance: number; overlapping: number; disjoint: number;
  weight: number; gap: number;
};
type GenreStat = {
  query: string; key: string;
  nonself: { mean: number | null; count: number; mass: number; users: number };
};
export default function H1InternalView({ result }: VizProps) {
  const diagnostics = result.views.diagnostics as {
    distance?: { matched?: Matched[]; summary?: { matched_users: number; gap: number | null; positive_users: number } };
    genre_statistics?: GenreStat[];
  } | undefined;
  const [fullMatrix, setFullMatrix] = useState(false);
  const [queryGenre, setQueryGenre] = useState('');
  const [keyGenre, setKeyGenre] = useState('');
  const users = (result.views.users as { user_id: number }[]) ?? [];
  const matched = diagnostics?.distance?.matched ?? [];
  const genreStats = diagnostics?.genre_statistics ?? [];
  if (!diagnostics?.distance || !genreStats.length) {
    return <div className="surface p-5 text-sm text-slate-700">The saved Phase II analysis does not contain the position-matched attention audit. Rerun H1 Phase II to generate it.</div>;
  }
  const byUser = new Map<number, Matched[]>();
  matched.forEach((row) => byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]));
  const comparison = [...byUser.entries()].map(([user_id, data]) => {
    const weight = data.reduce((sum, row) => sum + row.weight, 0);
    return { user_id, n: data.length, pairs: weight,
      shared: data.reduce((sum, row) => sum + row.overlapping * row.weight, 0) / weight,
      disjoint: data.reduce((sum, row) => sum + row.disjoint * row.weight, 0) / weight };
  }).sort((a, b) => (a.shared - a.disjoint) - (b.shared - b.disjoint));
  const genreMass = new Map<string, number>();
  for (const row of genreStats) {
    genreMass.set(row.query, (genreMass.get(row.query) ?? 0) + (row.nonself?.mass ?? 0));
  }
  const allGenres = [...genreMass.keys()].sort((a, b) => a.localeCompare(b));
  const defaultGenres = [...genreMass.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name]) => name).sort();
  const genres = fullMatrix ? allGenres : defaultGenres;
  const cell = new Map(genreStats.map((row) => [`${row.query}::${row.key}`, row]));
  const heatmap = genres.map((query) => genres.map((key) => cell.get(`${query}::${key}`)?.nonself?.mean ?? null));
  const support = genres.map((query) => genres.map((key) => {
    const s = cell.get(`${query}::${key}`)?.nonself;
    return s?.mean == null ? `${query} → ${key}<br>No non-self observations` :
      `${query} → ${key}<br>${s.users} users · ${s.count} movie pairs<br>Fractional contribution ${s.mass.toFixed(1)}`;
  }));
  const focusedCell = cell.get(`${queryGenre}::${keyGenre}`)?.nonself;
  const labels = comparison.map((row) => `User ${row.user_id}`);
  const comparePlots: Data[] = comparison.length ? [
    { type: 'scatter', mode: 'lines', showlegend: false, hoverinfo: 'skip',
      x: comparison.flatMap((r) => [r.disjoint, r.shared, null]),
      y: labels.flatMap((label) => [label, label, null]), line: { color: '#cbd5e1', width: 2 } },
    { type: 'scatter', mode: 'markers', name: 'No shared genres',
      x: comparison.map((r) => r.disjoint), y: labels,
      customdata: comparison.map((r) => r.user_id),
      text: comparison.map((r) => `${r.n} distance-matched strata · weight ${r.pairs}`),
      marker: { color: '#64748b', size: 8 },
      hovertemplate: 'User %{customdata}<br>No shared genres: %{x:.5f}<br>%{text}<extra></extra>' },
    { type: 'scatter', mode: 'markers', name: 'At least one shared genre',
      x: comparison.map((r) => r.shared), y: labels,
      customdata: comparison.map((r) => r.user_id),
      text: comparison.map((r) => `${r.n} distance-matched strata · weight ${r.pairs}`),
      marker: { color: '#0f766e', size: 8, symbol: 'diamond' },
      hovertemplate: 'User %{customdata}<br>Shared genres: %{x:.5f}<br>%{text}<extra></extra>' },
  ] as Data[] : [];
  return <div className="space-y-4">
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <h2 className="text-base font-bold text-slate-900">Does SASRec attend differently to movies that share genres?</h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">Compare shared and disjoint genres at equal sequence distances; the heatmap shows observed genre-pair means without self-pairs.</p>
      <p className="mt-2 text-xs text-slate-500">{comparison.length} of {users.length} users have valid distance-matched comparisons · {diagnostics.distance.summary?.positive_users ?? 0} show greater attention for shared genres.</p>
    </div>
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
      <PlotFrame title="Shared vs different genres by user" height={Math.max(340, comparison.length * 33 + 120)}
        note="Diamond to the right of gray dot = more attention to shared genres."
        data={comparePlots}
        layout={{ xaxis: { title: { text: 'Mean attention probability' } },
          yaxis: { categoryorder: 'array', categoryarray: labels, autorange: 'reversed' },
          legend: { orientation: 'h', y: 1.18 }, margin: { l: 85, b: 70, t: 55 } }} />
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
          <label className="flex items-center gap-2"><input type="checkbox" checked={fullMatrix} onChange={(e) => setFullMatrix(e.target.checked)} />Show all 18 genres</label>
        </div>
        <PlotFrame title="Which genres attend to which other genres?" height={440}
          note="Rows attend to columns. Gray = no observed pairs. Select a cell for its support."
          data={[{ type: 'heatmap', x: genres, y: genres, z: heatmap, text: support,
            colorscale: 'Viridis', zmin: 0, hoverongaps: false,
            hovertemplate: '%{text}<br>Mean attention: %{z:.5f}<extra></extra>' } as Data]}
          layout={{ plot_bgcolor: '#e2e8f0', xaxis: { title: { text: 'Attended-to genre' } },
            yaxis: { title: { text: 'Attending genre' }, autorange: 'reversed' },
            margin: { l: fullMatrix ? 100 : 90, b: fullMatrix ? 120 : 85, t: 20 } }}
          onPoint={(point) => { setQueryGenre(String(point.y ?? '')); setKeyGenre(String(point.x ?? '')); }} />
        {queryGenre && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700" aria-live="polite">
          <strong>{queryGenre} → {keyGenre}:</strong> {focusedCell?.mean == null ? 'No observations.' :
            `mean ${focusedCell.mean.toFixed(5)} · ${focusedCell.users} contributing users · ${focusedCell.count} observed pairs.`}
        </p>}
      </div>
    </div>
  </div>;
}
