import { useState } from 'react';
import DemographicBeforeAfterChart, { demographicKey, genderLabel, type DemographicEstimate } from '../components/charts/DemographicBeforeAfterChart';
import GroupGenreChanges from '../components/charts/GroupGenreChanges';
import { percentLabel, ppLabel } from '../lib/visualizationData';
import type { VizProps } from './types';

function labelFor(key: string, ages: Record<string, string>) {
  const [ageCode, gender] = key.split('/');
  return `${ages[ageCode] ?? ageCode} · ${genderLabel(gender)}`;
}

/** Research Phase I remains the original age/gender genre representation study. */
export default function DemographicGenreView({ result }: VizProps) {
  if (result.views.analysis !== 'demographic_genre_amplification') {
    return <p className="surface p-4">This H3 result cannot display the demographic genre comparison. Rerun Phase I to generate compatible results.</p>;
  }
  return <DemographicDashboard result={result} />;
}

function DemographicDashboard({ result }: Pick<VizProps, 'result'>) {
  const users = result.views.users as unknown[];
  const groups = result.views.groups as DemographicEstimate[];
  const genres = result.views.genres as string[];
  const ages = result.views.ages as Record<string, string>;
  const genders = result.views.genders as string[];
  const [chosenGenre, setChosenGenre] = useState('Drama');
  const [chosenGroup, setChosenGroup] = useState('');

  const genre = genres.includes(chosenGenre) ? chosenGenre : genres[0];
  const estimates = groups.filter((row) => row.genre === genre);
  const populated = estimates.filter((row) => row.n > 0 && row.mean != null);
  // Always show a meaningful secondary chart: start at the best-supported group.
  // User selection takes priority; no stored selection is needed until an interaction.
  const defaultGroup = [...populated].sort((a, b) => b.n - a.n || demographicKey(a).localeCompare(demographicKey(b)))[0];
  const group = populated.some((row) => demographicKey(row) === chosenGroup)
    ? chosenGroup : defaultGroup ? demographicKey(defaultGroup) : '';
  const selected = populated.find((row) => demographicKey(row) === group);
  const groupLabel = group ? labelFor(group, ages) : 'No group available';
  const groupGenres = groups.filter((row) => demographicKey(row) === group);
  const increases = populated.filter((row) => row.mean! > 0).length;
  const decreases = populated.filter((row) => row.mean! < 0).length;
  // Both facets share the same 0-based horizontal axis for honest comparison.
  const largestShare = Math.max(0.01, ...estimates.flatMap((row) => [row.history_mean, row.recommendation_mean]
    .filter((value): value is number => value != null)));
  const xMax = Math.min(100, Math.max(10, Math.ceil((largestShare * 100 + 4) / 5) * 5));
  const displayGenders = ['M', 'F', ...genders.filter((value) => value !== 'M' && value !== 'F')]
    .filter((value) => genders.includes(value));

  return <div className="space-y-4">
    <h2 className="text-base font-bold text-slate-900">Do age and gender groups receive different genre mixes?</h2>
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
      <label className="flex items-center gap-3 text-xs font-semibold text-slate-700">Genre
        <select className="field w-48 py-1.5" value={genre} onChange={(event) => setChosenGenre(event.target.value)}>
          {genres.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <span>{users.length} users</span>
        <span><strong className="text-teal-700">{increases}</strong> groups increased</span>
        <span><strong className="text-amber-700">{decreases}</strong> decreased</span>
        <span className="text-slate-400">Gray = history · diamond = recommendations · select a group</span>
      </div>
    </div>

    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,0.93fr)_minmax(0,1.07fr)]">
      <section className="min-w-0 space-y-3" aria-label="Genre share by gender and age">
        {displayGenders.map((gender) => <DemographicBeforeAfterChart key={gender} gender={gender}
          ages={ages} estimates={estimates} genre={genre} xMax={xMax}
          selectedGroup={group} onSelect={setChosenGroup} />)}
      </section>

      <section className="min-w-0 space-y-3" aria-label="Selected group's genre changes">
        {selected ? <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{groupLabel}</h3>
            </div>
            <p className="text-xs text-slate-700">{genre}: <strong>{ppLabel(selected.mean)}</strong> · {selected.n} users</p>
          </div>
          <GroupGenreChanges groupLabel={groupLabel} estimates={groupGenres} selectedGenre={genre} onGenre={setChosenGenre} />
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
            {genre} share: {selected.history_mean == null ? '-' : percentLabel(selected.history_mean)} in history → {selected.recommendation_mean == null ? '-' : percentLabel(selected.recommendation_mean)} in recommendations.
            {' '}95% interval for the change: {selected.ci_low == null || selected.ci_high == null ? 'not available' : `${ppLabel(selected.ci_low)} to ${ppLabel(selected.ci_high)}`}.
            {selected.n < 5 ? ' Small group; interpret cautiously.' : ''}
          </p>
        </> : <p className="surface p-5 text-sm text-slate-600">No observations for this genre.</p>}
      </section>
    </div>

  </div>;
}
