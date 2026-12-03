import { useState } from 'react';
import type { Data } from 'plotly.js';
import PlotFrame from '../components/PlotFrame';
import type { VizProps } from './types';

type Group = {
  age_code: string; age_label: string; gender: string; genre: string;
  n: number; group_users?: number; mean: number | null;
  ci_low: number | null; ci_high: number | null; sparse: boolean;
};
type InternalUser = {
  user_id: number; age_code: string; gender: string;
  relative_alignment: Record<string, number>;
  attention_excess: Record<string, number>;
  position_excess: Record<string, number> | null;
  history_profile: Record<string, number>;
  recommendation_profile: Record<string, number>;
  attention_self_mass: number; attention_padding_mass: number;
  attention_nonself_mass: number;
  attention_key_count: number;
  position_reference_available: boolean;
};
type AttentionViews = {
  layer: number; head: number; head_count: number;
  groups: Group[]; position_groups: Group[]; conditional_groups: Group[];
  position_available_users: number; position_unavailable_users: number;
  mean_self_mass: number | null; mean_padding_mass: number | null;
};
const person = (gender: string) => gender === 'M' ? 'Male' : gender === 'F' ? 'Female' : gender;
const groupKey = (row: { age_code: string; gender: string }) => `${row.age_code}/${row.gender}`;
const signed = (value: number, decimals = 3) => `${value >= 0 ? '+' : ''}${value.toFixed(decimals)}`;
const pct = (share: number) => `${(share * 100).toFixed(1)}%`;
const pp = (value: number) => `${signed(value * 100, 1)} pp`;

export default function H3RepresentationView({ result }: VizProps) {
  const groups = (result.views.groups ?? []) as Group[];
  const users = (result.views.users ?? []) as InternalUser[];
  const genres = (result.views.genres ?? []) as string[];
  const ages = (result.views.ages ?? {}) as Record<string, string>;
  const references = (result.views.genre_reference_support ?? {}) as Record<string, { movies: number }>;
  const attention = result.views.attention as AttentionViews | undefined;
  const [chosenGenre, chooseGenre] = useState('Drama');
  const [groupChoice, chooseGroup] = useState('');
  const [attentionReference, chooseReference] = useState<'uniform' | 'position'>('uniform');
  if (result.views.analysis !== 'demographic_internal_attention_v2' || !attention?.groups || !result.views.attention_available) {
    return <div className="surface p-5 text-sm text-amber-800">The saved result uses an older H3 methodology. Run H3 Phase II with the updated analysis to obtain actual learned-state and final-query attention measurements. Previous accuracy or representation-only results are not shown as attention evidence.</div>;
  }

  const genre = genres.includes(chosenGenre) ? chosenGenre : genres[0];
  const relevant = groups.filter((row) => row.genre === genre);
  const available = relevant.filter((row) => row.n > 0 && row.mean !== null);
  const preferred = [...available].sort((a, b) => b.n - a.n || groupKey(a).localeCompare(groupKey(b)))[0];
  const selectedGroup = available.some((row) => groupKey(row) === groupChoice) ? groupChoice : preferred ? groupKey(preferred) : '';
  const active = available.find((row) => groupKey(row) === selectedGroup);
  const groupUsers = users.filter((row) => groupKey(row) === selectedGroup);
  const allLimits = groups.flatMap((row) => [row.mean, row.ci_low, row.ci_high])
    .filter((value): value is number => value != null && Number.isFinite(value));
  const span = Math.max(0.025, ...allLimits.map(Math.abs)) * 1.15;
  const baselineRows = (attentionReference === 'position' ? attention.position_groups : attention.groups) ?? [];
  const rightRows = baselineRows.filter((row) => groupKey(row) === selectedGroup && row.n > 0 && row.mean !== null)
    .sort((a, b) => Math.abs(b.mean ?? 0) - Math.abs(a.mean ?? 0));
  const groupAttention = baselineRows.find((row) => groupKey(row) === selectedGroup && row.genre === genre);
  const groupPhaseOne = groupUsers.length
    ? groupUsers.reduce((sum, row) => sum + ((row.recommendation_profile[genre] ?? 0) - (row.history_profile[genre] ?? 0)), 0) / groupUsers.length
    : null;
  const cohort = (result.views.cohort_user_ids ?? []) as number[];
  const cohortOK = cohort.length === users.length && new Set(cohort).size === users.length &&
    cohort.every((id) => users.some((row) => row.user_id === id));

  return <div className="space-y-4">
    <header className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <h2 className="text-base font-bold text-slate-900">What genre information appears in SASRec’s learned representations and attention?</h2>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
        <label className="flex items-center gap-2 font-semibold text-slate-800">Genre
          <select className="field max-w-52 py-1.5 text-xs" value={genre} onChange={(event) => chooseGenre(event.target.value)}>
            {genres.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <span>{users.length} users · {references[genre]?.movies ?? '-'} movies in the {genre} reference</span>
        <span>Attention: layer {attention.layer + 1}, {attention.head === -1 ? `all ${attention.head_count} heads averaged` : `head ${attention.head + 1}`}</span>
      </div>
    </header>

    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,0.93fr)_minmax(0,1.07fr)]">
      <section className="min-w-0 space-y-3" aria-label="Learned genre alignment by age and gender">
        {(['M', 'F'] as const).map((gender) => {
          const ageItems = Object.entries(ages).map(([code, label]) => ({
            code, label, row: relevant.find((value) => value.age_code === code && value.gender === gender),
          }));
          const traces = ageItems.filter((item) => item.row?.n && item.row.mean != null).map((item) => {
            const row = item.row!;
            const focused = groupKey(row) === selectedGroup;
            return {
              type: 'scatter', mode: 'markers', showlegend: false,
              x: [row.mean], y: [item.label], customdata: [groupKey(row)],
              text: [`${row.n} users${row.sparse ? ' · small group' : ''}<br>95% CI: ${row.ci_low == null || row.ci_high == null ? 'unavailable' : `${row.ci_low.toFixed(4)} to ${row.ci_high.toFixed(4)}`}`],
              marker: { color: focused ? '#ea580c' : '#0f766e', symbol: 'diamond', size: focused ? 12 : 9 },
              error_x: row.ci_low != null && row.ci_high != null ? {
                type: 'data', symmetric: false, visible: true,
                array: [Math.max(0, row.ci_high - row.mean!)],
                arrayminus: [Math.max(0, row.mean! - row.ci_low)],
                color: focused ? '#ea580c' : '#64748b', thickness: 1.5,
              } : undefined,
              hovertemplate: `${item.label} · ${person(gender)}<br>Relative cosine: %{x:+.4f}<br>%{text}<extra></extra>`,
            } as Data;
          });
          return <PlotFrame key={gender} title={person(gender)} height={258}
            note="Select a group. Zero = mean alignment across genres; whiskers = 95% intervals."
            data={traces}
            layout={{ xaxis: { title: { text: 'Relative cosine alignment' }, range: [-span, span], zeroline: true, zerolinecolor: '#475569' },
              yaxis: { categoryorder: 'array', categoryarray: ageItems.map((item) => item.label), autorange: 'reversed' },
              margin: { l: 78, b: 55, t: 12 } }}
            onPoint={(point) => { if (point.customdata != null) { chooseGroup(String(point.customdata)); } }} />;
        })}
      </section>

      <section className="min-w-0 space-y-3" aria-label="Selected group's actual historical genre attention">
        {active ? <>
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs">
            <p className="font-semibold text-slate-900">{active.age_label} · {person(active.gender)} · {active.n} users</p>
            <p className="mt-1 text-slate-700">{genre}: relative alignment <strong>{signed(active.mean!)}</strong> · attention excess <strong>{groupAttention?.mean == null ? 'unavailable' : pp(groupAttention.mean)}</strong> · recommendation share change (same run) <strong>{groupPhaseOne == null ? 'unavailable' : pp(groupPhaseOne)}</strong></p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
            <span className="font-medium text-slate-700">Attention reference</span>
            <select className="field max-w-full py-1 text-xs" value={attentionReference} onChange={(event) => chooseReference(event.target.value as 'uniform' | 'position')}>
              <option value="uniform">Same attention to each earlier movie</option>
              <option value="position">Other users’ attention at the same history distance</option>
            </select>
          </div>
          <PlotFrame title="Which historical genres receive more attention than expected?" height={510}
            note={attentionReference === 'uniform'
              ? "Zero = attention expected from the genre's share of earlier movies; whiskers = 95% intervals."
              : 'Zero = expected attention at matching history distances (other users); whiskers = 95% intervals.'}
            data={rightRows.length ? [{ type: 'bar', orientation: 'h',
              y: rightRows.map((row) => row.genre),
              x: rightRows.map((row) => (row.mean ?? 0) * 100),
              marker: { color: rightRows.map((row) => row.genre === genre ? '#ea580c' : (row.mean ?? 0) >= 0 ? '#0f766e' : '#b45309') },
              customdata: rightRows.map((row) => `${row.n} users · ${row.sparse ? 'sparse group · ' : ''}${row.ci_low == null ? 'CI unavailable' : `95% CI ${pp(row.ci_low)} to ${pp(row.ci_high!)}`}`),
              error_x: { type: 'data', symmetric: false, visible: true,
                array: rightRows.map((row) => row.ci_high == null || row.mean == null ? 0 : 100 * Math.max(0, row.ci_high - row.mean)),
                arrayminus: rightRows.map((row) => row.ci_low == null || row.mean == null ? 0 : 100 * Math.max(0, row.mean - row.ci_low)),
                color: '#64748b', thickness: 1.2 },
              hovertemplate: '%{y}<br>Attention excess: %{x:+.2f} pp<br>%{customdata}<extra></extra>' } as Data] : []}
            layout={{ xaxis: { title: { text: 'Attention mass above / below reference (pp)' }, zeroline: true, zerolinecolor: '#475569' },
              yaxis: { autorange: 'reversed' }, margin: { l: 102, b: 68, t: 15 } }} />
          <p className="text-xs text-slate-500">{attentionReference === 'position'
            ? `Position reference available for ${attention.position_available_users}/${users.length} sampled users; group estimates use only supported users.`
            : `Mean attention to self: ${attention.mean_self_mass == null ? '-' : pct(attention.mean_self_mass)} · to padding: ${attention.mean_padding_mass == null ? '-' : pct(attention.mean_padding_mass)}. Raw model probabilities are not renormalized.`}</p>
        </> : <p className="surface p-5 text-sm">No demographic observations are available for this genre.</p>}
      </section>
    </div>

    {!cohortOK && <p className="text-xs text-amber-700">Cohort metadata is incomplete; verify cross-phase comparisons.</p>}
  </div>;
}
