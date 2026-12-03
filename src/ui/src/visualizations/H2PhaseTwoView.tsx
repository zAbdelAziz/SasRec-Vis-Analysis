import { useState } from 'react';
import type { Data } from 'plotly.js';
import PlotFrame from '../components/PlotFrame';
import { num, str } from '../lib/records';
import type { VizProps } from './types';

type DecadeRow = {
  user_id: number; decade: string; candidate_count: number;
  mean_cosine: number; mean_score: number; mean_embedding_norm: number;
};
const decadeYear = (value: string) => Number(value.replace(/s$/, ''));

export default function H2PhaseTwoView({ result }: VizProps) {
  const allGeometry = (result.views.geometry ?? []) as DecadeRow[];
  const savedUsers = [...new Set(allGeometry.map((row) => row.user_id))].sort((a, b) => a - b);
  const [selectedId, selectUser] = useState<number | null>(null);
  const [selectedDecade, selectDecade] = useState<string>('');
  const user = selectedId != null && savedUsers.includes(selectedId) ? selectedId : savedUsers[0];
  const geometry = allGeometry.filter((row) => row.user_id === user)
    .sort((a, b) => decadeYear(a.decade) - decadeYear(b.decade));
  const total = geometry.reduce((sum, row) => sum + row.candidate_count, 0);
  const overallScore = total ? geometry.reduce((sum, row) => sum + row.candidate_count * row.mean_score, 0) / total : 0;
  const decade = geometry.some((row) => row.decade === selectedDecade) ? selectedDecade : '';
  const recent = result.records.find((row) => num(row, 'user_id') === user && str(row, 'window') === 'recent');
  const scoreAdvantage = geometry.map((row) => row.mean_score - overallScore);
  if (!geometry.length) return <div className="surface p-5 text-sm text-slate-600">There are no saved internal decade measurements for this research pair. Run H2 Phase II to calculate them.</div>;
  const choices = geometry.map((row) => row.decade);
  const choose = (value: unknown) => { const label = String(value ?? ''); if (choices.includes(label)) selectDecade(label); };
  return <div className="space-y-4">
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <h2 className="text-base font-bold text-slate-900">How do learned representations relate to movie release decades?</h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700">
        <label className="flex items-center gap-2 font-semibold">User <select className="field py-1.5 text-xs" value={user} onChange={(e) => { selectUser(Number(e.target.value)); selectDecade(''); }}>
          {savedUsers.map((id) => <option key={id} value={id}>User {id}</option>)}
        </select></label>
        <span><strong>{savedUsers.length}</strong> users have saved internal analysis</span>
        <span><strong>{total.toLocaleString()}</strong> eligible movies with known years</span>
        {recent && <span>History <strong>{num(recent, 'history_mean_year').toFixed(1)}</strong> → recommendations <strong>{num(recent, 'recommendation_mean_year').toFixed(1)}</strong> (mean release year)</span>}
      </div>
    </div>
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
      <PlotFrame title="Embedding alignment by release decade" height={390}
        note="Higher cosine = stronger alignment. Hover for candidate counts; select a decade to link both charts."
        data={[{ type: 'scatter', mode: 'markers', name: 'Mean cosine similarity',
          x: choices, y: geometry.map((row) => row.mean_cosine),
          customdata: geometry.map((row) => row.decade),
          text: geometry.map((row) => `${row.candidate_count} eligible movies<br>Mean embedding norm: ${row.mean_embedding_norm.toFixed(3)}`),
          marker: { color: geometry.map((row) => row.decade === decade ? '#ea580c' : '#0f766e'),
            size: geometry.map((row) => row.decade === decade ? 14 : 10), symbol: 'circle' },
          hovertemplate: '%{x}<br>Mean cosine: %{y:.4f}<br>%{text}<extra></extra>' } as Data]}
        layout={{ xaxis: { title: { text: 'Movie release decade' }, categoryorder: 'array', categoryarray: choices, tickangle: -35 },
          yaxis: { title: { text: 'Mean cosine similarity' }, zeroline: true, zerolinecolor: '#94a3b8' },
          margin: { l: 74, b: 80, t: 16, r: 26 } }}
        onPoint={(point) => choose(point.x)} />
      <PlotFrame title="Ranking-score advantage by decade" height={390}
        note="Positive = above the eligible-candidate mean score. Scores are not probabilities."
        data={[{ type: 'bar', name: 'Difference from eligible mean',
          x: choices, y: scoreAdvantage,
          customdata: choices,
          text: geometry.map((row) => `${row.candidate_count} eligible movies<br>Raw mean score: ${row.mean_score.toFixed(4)}`),
          marker: { color: geometry.map((row, index) => row.decade === decade ? '#f59e0b' : scoreAdvantage[index] >= 0 ? '#0f766e' : '#b45309'),
            line: { width: geometry.map((row) => row.decade === decade ? 2 : 0), color: '#1e293b' } },
          hovertemplate: '%{x}<br>Score advantage: %{y:+.4f}<br>%{text}<extra></extra>' } as Data]}
        layout={{ xaxis: { title: { text: 'Movie release decade' }, categoryorder: 'array', categoryarray: choices, tickangle: -35 },
          yaxis: { title: { text: 'Score minus eligible-catalog mean' }, zeroline: true, zerolinecolor: '#475569' },
          margin: { l: 90, b: 80, t: 16, r: 26 } }}
        onPoint={(point) => choose(point.x)} />
    </div>
  </div>;
}
