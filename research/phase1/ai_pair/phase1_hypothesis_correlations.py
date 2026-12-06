"""Rebuild the Phase I correlation tables referenced by the Phase II report.

Run from the repository root with the Python environment in
research/phase2/human_pair/requirements-phase2.txt. This reads the saved Phase I
user-level outputs and writes eight auditable tables beside them.
"""
from pathlib import Path
import shutil

import numpy as np
import pandas as pd
from scipy.spatial.distance import jensenshannon
from scipy.stats import kruskal, mannwhitneyu, pearsonr, spearmanr
import statsmodels.formula.api as smf
from statsmodels.stats.multitest import multipletests


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "research/phase1/ai_pair/outputs"
PHASE2_OUT = ROOT / "research/phase2/human_pair/outputs"
BOOTSTRAPS = 2000


def bootstrap_mean_ci(values, seed):
    values = np.asarray(values, dtype=float)
    values = values[np.isfinite(values)]
    if len(values) < 2:
        return (np.nan, np.nan)
    rng = np.random.RandomState(seed)
    draws = rng.randint(0, len(values), size=(BOOTSTRAPS, len(values)))
    means = values[draws].mean(axis=1)
    return tuple(np.quantile(means, [0.025, 0.975]))


def correlation(x, y, method):
    if method == "pearson":
        result = pearsonr(x, y)
    else:
        result = spearmanr(x, y)
    return float(result[0]), float(result[1])


profiles = pd.read_csv(OUT / "user_genre_profiles.csv")
summary = pd.read_csv(OUT / "user_summary.csv")
sensitivity = pd.read_csv(OUT / "tie_order_sensitivity_users.csv")
popularity = pd.read_csv(OUT / "user_popularity_exposure.csv")

genres = sorted(profiles.genre.unique())
history = profiles.pivot(index="user_id", columns="genre", values="history_share").reindex(columns=genres).fillna(0.0)
recommendations = profiles.pivot(index="user_id", columns="genre", values="recommendation_share").reindex(columns=genres).fillna(0.0)
common_users = history.index.intersection(recommendations.index)
history = history.loc[common_users]
recommendations = recommendations.loc[common_users]

user_rows = []
for user_id in common_users:
    h = history.loc[user_id].to_numpy(dtype=float)
    r = recommendations.loc[user_id].to_numpy(dtype=float)
    pearson, _ = correlation(h, r, "pearson")
    spearman, _ = correlation(h, r, "spearman")
    denom = np.linalg.norm(h) * np.linalg.norm(r)
    cosine = float(np.dot(h, r) / denom) if denom else np.nan
    js_divergence = float(jensenshannon(h, r, base=2) ** 2)
    user_rows.append({
        "user_id": int(user_id), "genre_profile_pearson": pearson,
        "genre_profile_spearman": spearman, "genre_profile_cosine": cosine,
        "genre_profile_js_divergence": js_divergence,
        "history_effective_genres": float(1 / np.square(h).sum()) if np.square(h).sum() else np.nan,
        "recommendation_effective_genres": float(1 / np.square(r).sum()) if np.square(r).sum() else np.nan,
    })

metrics = pd.DataFrame(user_rows).merge(
    summary[["user_id", "gender", "age", "visible_tie_groups", "train_history_length",
             "visible_latest_timestamp_tie_size"]], on="user_id", validate="one_to_one"
).merge(
    sensitivity[["user_id", "rbo_dissimilarity", "jaccard_dissimilarity",
                 "genre_profile_tv_distance", "top20_set_changed"]],
    on="user_id", validate="one_to_one"
)
q5 = popularity[popularity.popularity_quintile == "Q5 popular"][[
    "user_id", "latest20_history_share", "unseen_catalog_share", "recommendation_exposure_share"
]]
q5["q5_recommendation_minus_history"] = q5.recommendation_exposure_share - q5.latest20_history_share
q5["q5_recommendation_minus_availability"] = q5.recommendation_exposure_share - q5.unseen_catalog_share
metrics = metrics.merge(q5, on="user_id", validate="one_to_one")
metrics["has_latest_tie"] = (metrics.visible_latest_timestamp_tie_size > 1).astype(int)
metrics.to_csv(OUT / "phase1_user_level_hypothesis_metrics.csv", index=False)

# H1: user-level similarity of history and recommendation genre profiles.
h1_rows = []
for i, metric in enumerate(["genre_profile_pearson", "genre_profile_spearman",
                            "genre_profile_cosine", "genre_profile_js_divergence"]):
    values = metrics[metric].to_numpy(dtype=float)
    low, high = bootstrap_mean_ci(values, 9200 + i)
    h1_rows.append({"metric": metric, "users": int(np.isfinite(values).sum()),
                    "mean": float(np.nanmean(values)), "median": float(np.nanmedian(values)),
                    "ci_low": float(low), "ci_high": float(high)})
for x_name, y_name in [("history_effective_genres", "recommendation_effective_genres"),
                       ("history_effective_genres", "q5_recommendation_minus_availability")]:
    rho, p = correlation(metrics[x_name].to_numpy(), metrics[y_name].to_numpy(), "spearman")
    h1_rows.append({"metric": "%s_vs_%s_spearman" % (x_name, y_name),
                    "users": len(metrics), "mean": rho, "median": np.nan,
                    "ci_low": np.nan, "ci_high": np.nan, "p_value": p})
pd.DataFrame(h1_rows).to_csv(OUT / "phase1_h1_genre_profile_correlations.csv", index=False)

# H3: subgroup differences in user-level behavior measures.
h3_rows = []
for metric in ["genre_profile_cosine", "q5_recommendation_minus_history", "rbo_dissimilarity"]:
    male = metrics.loc[metrics.gender == "M", metric].dropna().to_numpy()
    female = metrics.loc[metrics.gender == "F", metric].dropna().to_numpy()
    result = mannwhitneyu(female, male, alternative="two-sided")
    h3_rows.append({"factor": "gender", "measure": metric, "group_1": "F", "n_1": len(female),
                    "mean_1": float(female.mean()), "group_2": "M", "n_2": len(male),
                    "mean_2": float(male.mean()), "test": "Mann–Whitney U",
                    "statistic": float(result[0]), "p_value": float(result[1])})
for metric in ["genre_profile_cosine", "q5_recommendation_minus_history"]:
    rho, p = correlation(metrics.age.to_numpy(dtype=float), metrics[metric].to_numpy(dtype=float), "spearman")
    h3_rows.append({"factor": "ordinal age code", "measure": metric, "group_1": "all", "n_1": len(metrics),
                    "mean_1": float(metrics[metric].mean()), "group_2": "", "n_2": 0,
                    "mean_2": np.nan, "test": "Spearman", "statistic": rho, "p_value": p})
pd.DataFrame(h3_rows).to_csv(OUT / "phase1_h3_demographic_correlations.csv", index=False)

# H3: per-genre age and gender tests, with Benjamini–Hochberg correction per factor.
genre_rows = []
for genre in genres:
    block = profiles[profiles.genre == genre]
    male = block.loc[block.gender == "M", "delta_recommendation_minus_history"].dropna().to_numpy()
    female = block.loc[block.gender == "F", "delta_recommendation_minus_history"].dropna().to_numpy()
    gender_test = mannwhitneyu(female, male, alternative="two-sided")
    age_groups = [group.delta_recommendation_minus_history.dropna().to_numpy()
                  for _, group in block.groupby("age")]
    age_groups = [values for values in age_groups if len(values)]
    age_test = kruskal(*age_groups) if len(age_groups) > 1 else (np.nan, np.nan)
    genre_rows.extend([
        {"genre": genre, "factor": "gender", "users_female": len(female), "users_male": len(male),
         "mean_female": float(female.mean()) if len(female) else np.nan,
         "mean_male": float(male.mean()) if len(male) else np.nan,
         "test": "Mann–Whitney U", "statistic": float(gender_test[0]), "p_value": float(gender_test[1])},
        {"genre": genre, "factor": "age group", "users_female": np.nan, "users_male": np.nan,
         "mean_female": np.nan, "mean_male": np.nan, "test": "Kruskal–Wallis",
         "statistic": float(age_test[0]), "p_value": float(age_test[1])},
    ])
genre_tests = pd.DataFrame(genre_rows)
for factor in ["gender", "age group"]:
    mask = genre_tests.factor == factor
    genre_tests.loc[mask, "p_fdr"] = multipletests(genre_tests.loc[mask, "p_value"], method="fdr_bh")[1]
genre_tests.to_csv(OUT / "phase1_h3_genre_specific_demographic_tests.csv", index=False)

# The full-cohort MANOVA is computed in the combined Phase I/II notebook and is
# copied here so the Phase I source table cited by the earlier report exists.
shutil.copy2(PHASE2_OUT / "phase2_h3_genre_shift_manova.csv",
             OUT / "phase1_h3_genre_shift_manova.csv")

# H5: correlation and adjusted linear-model tables.
h5_rows = []
for field in ["visible_latest_timestamp_tie_size", "visible_tie_groups"]:
    rho, p = correlation(metrics[field].to_numpy(dtype=float), metrics.rbo_dissimilarity.to_numpy(dtype=float), "spearman")
    h5_rows.append({"predictor": field, "outcome": "rbo_dissimilarity", "users": len(metrics),
                    "method": "Spearman", "correlation": rho, "p_value": p})
pd.DataFrame(h5_rows).to_csv(OUT / "phase1_h5_timestamp_sensitivity_correlations.csv", index=False)
shutil.copy2(OUT / "sensitivity_by_latest_tie_size.csv",
             OUT / "phase1_h5_latest_tie_group_contrast.csv")
fit = smf.ols("rbo_dissimilarity ~ has_latest_tie + visible_tie_groups + train_history_length", data=metrics).fit(cov_type="HC3")
ci = fit.conf_int()
regression = pd.DataFrame({"term": fit.params.index, "coefficient": fit.params.values,
                           "robust_p_value": fit.pvalues.values,
                           "ci_low": ci[0].values, "ci_high": ci[1].values})
regression.to_csv(OUT / "phase1_h5_adjusted_rbo_regression.csv", index=False)

expected = ["phase1_user_level_hypothesis_metrics.csv", "phase1_h1_genre_profile_correlations.csv",
            "phase1_h3_demographic_correlations.csv", "phase1_h3_genre_specific_demographic_tests.csv",
            "phase1_h3_genre_shift_manova.csv", "phase1_h5_timestamp_sensitivity_correlations.csv",
            "phase1_h5_latest_tie_group_contrast.csv", "phase1_h5_adjusted_rbo_regression.csv"]
missing = [name for name in expected if not (OUT / name).is_file()]
if missing:
    raise RuntimeError("Failed to create expected Phase I source tables: " + ", ".join(missing))
print("Wrote %d Phase I hypothesis-correlation tables for %d users." % (len(expected), len(metrics)))
