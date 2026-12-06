import type { Data } from 'plotly.js';
import PlotFrame from '../components/PlotFrame';
import type { AnalysisResult, RawRow } from '../types/api';

const rows = (value: unknown) => Array.isArray(value) ? value as RawRow[] : [];
const n = (row: RawRow, key: string) => Number(row[key] ?? 0);
const s = (row: RawRow, key: string) => String(row[key] ?? '');
const fmt = (value: number, digits = 3) => value.toFixed(digits);

export default function H5PhaseTwoView({ result }: { result: AnalysisResult }) {
  const groups = rows(result.views.latest_tie_groups);
  const scatter = rows(result.views.displacement_scatter);
  const correlations = rows(result.views.h5_correlations);
  const attention = rows(result.views.attention_ratio);
  const gradient = rows(result.views.gradient_ratio);
  const attentionEffect = rows(result.views.attention_order_effect);
  const adjusted = rows(result.views.adjusted_tie_effect)[0];
  const stateRho = correlations.find(row => s(row, 'x') === 'final_state_cosine_displacement' && s(row, 'y') === 'rbo_dissimilarity');
  const attentionRho = correlations.find(row => s(row, 'x') === 'abs_attention_order_change');
  const gradientRho = correlations.find(row => s(row, 'x') === 'abs_gradient_order_change');

  const displacementTraces: Data[] = ['Latest timestamp singleton', 'Latest timestamp tied (2+)'].map((group, index) => {
    const subset = scatter.filter(row => s(row, 'latest_tie_group') === group);
    return {
      type: 'scattergl', mode: 'markers', name: group === 'Latest timestamp singleton' ? 'No latest tie' : 'Latest group tied',
      x: subset.map(row => n(row, 'final_state_cosine_displacement')),
      y: subset.map(row => n(row, 'rbo_dissimilarity')),
      customdata: subset.map(row => [n(row, 'user_id'), n(row, 'latest_tie_size')]),
      marker: { color: index ? '#0f766e' : '#ea580c', size: 5, opacity: 0.32 },
      hovertemplate: 'User %{customdata[0]}<br>Latest tie size: %{customdata[1]}<br>State displacement: %{x:.4f}<br>Top-20 RBO change: %{y:.3f}<extra>%{fullData.name}</extra>',
    } as Data;
  });
  const groupTrace: Data[] = [{
    type: 'scatter', mode: 'markers',
    x: groups.map(row => n(row, 'mean_rbo_dissimilarity')),
    y: groups.map(row => s(row, 'latest_tie_group') === 'Latest timestamp singleton' ? 'No latest tie' : 'Latest group tied'),
    customdata: groups.map(row => [n(row, 'users'), n(row, 'mean_cosine_displacement')]),
    marker: { color: groups.map(row => s(row, 'latest_tie_group') === 'Latest timestamp singleton' ? '#ea580c' : '#0f766e'), size: 12 },
    hovertemplate: '%{y}<br>Users: %{customdata[0]}<br>Mean RBO change: %{x:.3f}<br>Mean state displacement: %{customdata[1]:.4f}<extra></extra>',
  } as Data];

  function ratioTrace(input: RawRow[], metric: string, key: string): Data[] {
    const subset = input.filter(row => s(row, 'metric') === metric);
    const labels = subset.map(row => `${s(row, 'latest_tie_group') === 'Latest timestamp singleton' ? 'No latest tie' : 'Latest tied'} · ${s(row, 'order') === 'canonical' ? 'original' : 'reversed'}`);
    return [{
      type: 'scatter', mode: 'markers', x: subset.map(row => n(row, 'mean')),
      y: labels, customdata: subset.map(row => n(row, 'users')),
      error_x: { type: 'data', symmetric: false,
        array: subset.map(row => Math.max(0, n(row, 'ci_high') - n(row, 'mean'))),
        arrayminus: subset.map(row => Math.max(0, n(row, 'mean') - n(row, 'ci_low'))),
        visible: true, color: '#64748b' },
      marker: { color: subset.map(row => s(row, 'latest_tie_group') === 'Latest timestamp singleton' ? '#ea580c' : '#0f766e'), size: 10 },
      hovertemplate: '%{y}<br>Mean ratio: %{x:.2f}<br>Users: %{customdata}<extra></extra>',
      name: key,
    } as Data];
  }

  const effectTrace: Data[] = [{
    type: 'scatter', mode: 'markers',
    x: attentionEffect.map(row => n(row, 'mean_reversed_minus_canonical')),
    y: attentionEffect.map(row => s(row, 'latest_tie_group') === 'Latest timestamp singleton' ? 'No latest tie' : 'Latest group tied'),
    customdata: attentionEffect.map(row => n(row, 'users')),
    error_x: { type: 'data', symmetric: false,
      array: attentionEffect.map(row => Math.max(0, n(row, 'ci_high') - n(row, 'mean_reversed_minus_canonical'))),
      arrayminus: attentionEffect.map(row => Math.max(0, n(row, 'mean_reversed_minus_canonical') - n(row, 'ci_low'))),
      visible: true, color: '#64748b' },
    marker: { color: '#7c3aed', size: 10 },
    hovertemplate: '%{y}<br>Reversed − original attention share: %{x:+.4f}<br>Users: %{customdata}<extra></extra>',
  } as Data];

  return <div className="space-y-4">
    <header className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-base font-bold text-slate-900">What changes inside SASRec when tied events are reordered?</h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">The comparison reverses events only within equal-timestamp groups in the model-visible history and keeps the movies and candidate catalog fixed. MovieLens does not record the true order within a second; this is a sensitivity test.</p>
    </header>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {groups.map(row => <div key={s(row, 'latest_tie_group')} className="surface p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s(row, 'latest_tie_group') === 'Latest timestamp singleton' ? 'Latest group: one movie' : 'Latest group: tied'}</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">{fmt(n(row, 'mean_rbo_dissimilarity'))} <span className="text-sm font-normal text-slate-500">mean RBO change</span></p>
        <p className="mt-1 text-xs text-slate-600">n={n(row, 'users').toLocaleString()} · state displacement {fmt(n(row, 'mean_cosine_displacement'), 5)}</p>
      </div>)}
      <div className="surface p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">State change tracks ranking change</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">ρ={fmt(n(stateRho ?? {}, 'rho'))}</p>
        <p className="mt-1 text-xs text-slate-600">Spearman association · n={n(stateRho ?? {}, 'n').toLocaleString()}</p>
      </div>
    </div>

    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
      <PlotFrame title="Internal state displacement and Top-20 change" height={390}
        note="Each point is one user. Larger values mean a larger state change or a more different Top-20 ranking."
        data={displacementTraces}
        layout={{ xaxis: { title: { text: 'Final-state cosine displacement' }, rangemode: 'tozero' },
          yaxis: { title: { text: 'Top-20 RBO dissimilarity' }, range: [0, 1] },
          legend: { orientation: 'h', y: 1.16 }, margin: { l: 58, r: 12, t: 10, b: 55 } }} />
      <PlotFrame title="Ranking sensitivity by latest timestamp group" height={390}
        note="Mean dissimilarity in each group. Tied means two or more movies at the latest visible time."
        data={groupTrace}
        layout={{ xaxis: { title: { text: 'Mean Top-20 RBO dissimilarity' }, range: [0, 0.42] },
          yaxis: { categoryorder: 'array', categoryarray: ['No latest tie', 'Latest group tied'] },
          margin: { l: 130, r: 18, t: 10, b: 55 } }} />
      <PlotFrame title="Latest-block attention relative to the preceding block" height={370}
        note="Equal-sized position blocks. A ratio above 1 means more attention per position goes to the latest block. The final position is also the query."
        data={ratioTrace(attention, 'attention_latest_vs_previous_ratio', 'attention ratio')}
        layout={{ xaxis: { title: { text: 'Latest / preceding attention ratio' }, rangemode: 'tozero' },
          yaxis: { automargin: true }, shapes: [{ type: 'line', x0: 1, x1: 1, y0: -0.5, y1: 3.5, line: { dash: 'dash', color: '#94a3b8' } }],
          margin: { l: 150, r: 16, t: 10, b: 55 } }} />
      <PlotFrame title="Gradient × Input share assigned to latest block" height={370}
        note="Local attribution for the same fixed Top-1 candidate, on 200 matched users per group. It is not a causal feature-importance measure."
        data={ratioTrace(gradient, 'gradient_latest_group_share', 'Gradient × Input share')}
        layout={{ xaxis: { title: { text: 'Share of total absolute attribution' }, range: [0, 0.3] },
          yaxis: { automargin: true }, margin: { l: 150, r: 16, t: 10, b: 55 } }} />
      <PlotFrame title="Mean attention-share change after reversal" height={320}
        note="Reversed minus original attention share. Intervals spanning zero do not indicate a clear average shift."
        data={effectTrace}
        layout={{ xaxis: { title: { text: 'Change in latest-block attention share' } },
          yaxis: { categoryorder: 'array', categoryarray: ['No latest tie', 'Latest group tied'] },
          shapes: [{ type: 'line', x0: 0, x1: 0, y0: -0.5, y1: 1.5, line: { dash: 'dash', color: '#94a3b8' } }],
          margin: { l: 130, r: 18, t: 10, b: 55 } }} />
    </div>

    <section className="surface p-4 text-sm leading-relaxed text-slate-700">
      <h3 className="font-bold text-slate-900">How the measures fit together</h3>
      <p className="mt-1">The latest-tie indicator's adjusted coefficient is {fmt(n(adjusted ?? {}, 'coefficient'))} RBO points (95% CI {fmt(n(adjusted ?? {}, 'ci_low'))} to {fmt(n(adjusted ?? {}, 'ci_high'))}), controlling for older tied groups, history length, and final-state displacement. Absolute attention-order change correlates with ranking change at ρ={fmt(n(attentionRho ?? {}, 'rho'))}; the matched Gradient × Input-order change correlation is ρ={fmt(n(gradientRho ?? {}, 'rho'))}. These associations connect internal changes to output changes, but attention and attribution do not establish a causal mechanism or recover the real event order.</p>
    </section>
  </div>;
}
