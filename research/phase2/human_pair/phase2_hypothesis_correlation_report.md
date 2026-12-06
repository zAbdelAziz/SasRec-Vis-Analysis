# Phase II hypothesis analysis — H1, H3, and H5

## Scope and evidence status

Phase II follows the black-box behavior analysis of the shared, frozen SASRec checkpoint on MovieLens-1M. It examines three selected hypotheses using learned item/user representations, attention weights, and Gradient × Input attribution. The model was not retrained. The evaluation cohort contains 6,040 users and 3,416 movies after the repository's one-pass 5-core preprocessing.

**Pair attribution:** The H1, H3, and H5 notebook analyses reported below are Pair B's human-only Phase II work. Pair A's AI-assisted H3 dashboard result is shown separately for comparison; it is not included in Pair B's estimates. The combined notebook retains Phase I setup/analysis cells needed to reconstruct the model and data context.

The notebook and generated CSV/PNG outputs are included in this repository. On 6 December 2026, the notebook was executed from a fresh `sasrec-py37` kernel; this regenerated the Phase II figures and tables in the [output directory](outputs/). The saved notebook contains the analysis code, while the generated tables and figures are stored as separate files.

The Phase I behavior correlations carried forward below are now reproducible from eight source tables generated from the current full-cohort Phase I outputs. The user-level table contains 6,040 users; the summary tables cover genre-profile similarity, demographic subgroup comparisons, timestamp sensitivity, and the adjusted RBO regression. They are stored under [`research/phase1/ai_pair/outputs/`](../../phase1/ai_pair/outputs/), with the table-generation script at [`phase1_hypothesis_correlations.py`](../../phase1/ai_pair/phase1_hypothesis_correlations.py).

## H1 — Genre structure in learned representations

### Phase I behavior context

The Phase I recommendation genre profile retains substantial similarity to each user's recent-history profile. The earlier report summarized mean per-user Pearson correlation as 0.814 (user-bootstrap 95% CI [0.809, 0.818]), mean Spearman correlation as 0.666 [0.662, 0.670], mean cosine similarity as 0.864, and mean Jensen–Shannon divergence as 0.147. These are behavioral profile comparisons: they show how recommendation genres relate to history genres, not how the model encodes genres internally.

### Phase II representation results

Across 244,517 sampled unique movie pairs, cosine similarity between learned item embeddings had a positive Spearman association with Jaccard overlap between genre sets (ρ = **0.260**). Movies sharing at least one genre had mean embedding cosine similarity **0.166**, compared with **0.087** for pairs with no shared genre. The association is modest: genre overlap corresponds to some embedding-space organization, while substantial variation remains.

For each user, the notebook also compared a final user state's similarity to genre centroids with the observed genre-share profiles. Across 6,040 users, the mean per-user Spearman correlation between alignment and recommendation genre shares was **0.039** (95% interval [0.030, 0.046]); the corresponding association with recent-history genre shares was approximately zero (**−0.001**, interval [−0.008, 0.007]). This is a small association, so the item-embedding result is clearer evidence of genre structure than the user-centroid comparison.

**Interpretation:** H1 receives partial support. Movie embeddings have a modest relationship to genre overlap, but the tested user-state-to-centroid alignment only weakly tracks the genres in recommendations. The centroid test is descriptive; genre labels were not training inputs or supervised targets in this analysis.

![Item embedding cosine similarity by movie-genre overlap](outputs/phase2_h1_item_embedding_genre_hexbin.png)

## H3 — Demographic information in interaction-derived states

Age and gender are not direct SASRec inputs. The Phase II analysis therefore asks whether demographic labels can be decoded from final user states and whether demographic groups differ in the multivariate genre shift from history to recommendation.

Five-fold cross-validated linear probes on 6,040 final user states achieved:

| Target | Classes | Chance balanced accuracy | Probe balanced accuracy | Permutation p-value |
|---|---:|---:|---:|---:|
| Gender | 2 | 0.500 | **0.734** | 0.0196 |
| Age group | 7 | 0.143 | **0.372** | 0.0196 |

The permutation test used 50 shuffles, so 0.0196 is the smallest attainable p-value (1/51); it indicates a coarse test resolution, not a precise tail probability. Above-chance prediction means demographic information is recoverable from interaction-derived states. It does not show that SASRec explicitly receives or uses those demographic attributes.

The MANOVA on each user's 18-dimensional genre-share change vector found no conventionally significant overall effects: age Pillai p = **0.193**, gender p = **0.093**, and age × gender p = **0.383**. This does not support a broad demographic difference in the genre transformation, despite demographic labels being decodable from representations. The earlier Phase I report also found only small or negligible associations for its selected behavioral summaries; those should remain secondary and should not be generalized from individual uncorrected genre tests.

**Interpretation:** H3 is mixed. The final states contain decodable demographic information, but the multivariate output-shift test does not show reliable overall age or gender differences. Decodability and behavior differences answer different questions.

### Separate AI-assisted Pair A Phase II analysis in the dashboard

The repository also contains Pair A's separate AI-assisted H3 Phase II dashboard result (`src/data/artifacts/phase2/h3/pair-a/summary.json`). It analyzes 300 users and compares age/gender cohorts using post-hoc genre-centroid alignment and actual final-query attention, with user-bootstrap intervals. This complements Pair B's full-cohort linear probes and MANOVA: Pair A asks which genres align with user states and receive attention across demographic groups; Pair B asks whether age/gender can be decoded at all and whether the full genre-shift vector varies by group. These are different measurements and samples, so they should be presented as complementary analyses, not as replications or as one pooled estimate. Sparse cohort cells are explicitly flagged in the dashboard result.

## H5 — Internal changes under same-timestamp order perturbation

The Phase I perturbation reverses events only within equal-timestamp groups in the model-visible training history, keeping the item set and candidate catalog fixed. MovieLens does not provide the true within-second order, so this is a controlled sensitivity test, not a correction of the historical sequence.

### Representation displacement and recommendation change

Across 6,040 users, latest timestamp group size had a strong Spearman association with Top-20 RBO dissimilarity (ρ = **0.800**). Final-state cosine displacement between canonical and reversed histories was also strongly associated with RBO dissimilarity (ρ = **0.886**). Mean displacement was **0.00041** when the latest timestamp group contained one movie (n = 3,480), versus **0.01568** when the latest group was tied (n = 2,560). Mean RBO dissimilarity in those groups was **0.045** and **0.346**, respectively.

An HC3-robust regression included latest-tie presence, total visible tied groups, history length, and final-state displacement. The adjusted coefficient for latest-tie presence was **0.169** (95% CI [0.159, 0.178]) in RBO-dissimilarity units. This is an adjusted association within the perturbation experiment, not evidence that the source ordering is wrong.

### Attention and local score attribution

The last attention layer assigned a larger share to the latest block when that block contained multiple movies: the latest-to-previous equal-sized-block attention ratio averaged **1.50** (95% interval [1.42, 1.59]) for tied latest groups, compared with **1.03** [0.97, 1.11] for singleton latest groups under canonical ordering. This block comparison is descriptive; the final position is also the query position. Reversing tied events did not produce a clear change in the mean tied-block attention ratio (canonical 1.501; reversed 1.506).

Gradient × Input was computed for the same fixed Top-1 candidate on a history-length and older-tie-count matched sample of 200 users per group (400 total). The matching diagnostics show standardized mean differences below 0.003 for those two matching variables. The absolute attribution-order change was positively associated with RBO (ρ = **0.635**, n = 400). Attention-order change was also associated with RBO across users (ρ = **0.733**, n = 6,040). On the matched sample, attention share and Gradient × Input share were more aligned for tied latest groups (canonical Spearman ρ = **0.712**) than singleton latest groups (ρ = **0.325**).

These measures are not interchangeable. Attention weights describe one component of the transformer computation; Gradient × Input is a local, candidate-specific score attribution. Their association with output changes does not establish that either measure causes the ranking change. In particular, the aggregate attention share changed little under reversal even though representation and recommendation changes were larger for users with tied latest groups.

![Latest timestamp block attention ratios](outputs/phase2_attention_latest_group.png)

![Attention and Gradient × Input comparison](outputs/phase2_attention_vs_gradient.png)

![Final-state displacement and Top-20 ranking dissimilarity](outputs/phase2_representation_vs_rbo.png)

**Interpretation:** H5 receives the strongest support among the three selected hypotheses. The tie-reversal perturbation is associated with large recommendation changes when the latest visible group is tied, and users with larger final-state displacement tend to show larger ranking changes. Attention and Gradient × Input provide complementary, limited views of the internal computation; they do not identify a true order or a causal mechanism.

## Overall conclusion

The three hypotheses receive different levels of support. H1 shows modest genre organization in item embeddings but weak user-centroid alignment with recommendation genres. H3 shows that age and gender can be decoded from interaction-derived user states, while the multivariate genre-shift analysis does not support a general demographic effect on outputs. H5 shows the clearest internal-to-output association: the same-second order stress test produces larger state and recommendation changes when the latest visible timestamp group is tied.

These findings are descriptive associations under one fixed checkpoint and one MovieLens preprocessing/order policy. They do not measure user satisfaction, prove that demographics cause output differences, or recover the true order of same-second events.

## Statistical and reproducibility cautions

- The item-pair observations are dependent because movies recur across sampled pairs. The reported item-pair correlation is descriptive; do not treat its nominal pairwise p-value as an independent-observation significance test. Its computed p-value underflowed numerically to zero and is not reported as zero probability.
- The probe permutation test used 50 shuffles; its p-value resolution is limited to 1/51.
- The HC3 regression adjusts for the listed covariates but does not make the stress-test ordering causal or historically correct.
- Gradient × Input uses a matched 400-user sample and one fixed candidate per user; it is not a global explanation of the model.
- Attention is one part of the Transformer computation and should not be interpreted alone as feature importance.
- The notebook was rerun from a fresh supported kernel and regenerated the separate CSV/PNG artifacts in `outputs/`. Its saved file contains the analysis code; `jupyter execute` does not embed execution outputs back into the notebook.

## Included output tables

The `outputs/` folder contains the per-user analysis tables and summaries, including item-embedding/genre correlations, user-centroid alignment, demographic linear probes and MANOVA, attention summaries, matched Gradient × Input results and diagnostics, final-state displacement, H5 correlation results, and the adjusted regression. The Phase I notebook and outputs remain under `research/phase1/ai_pair/`.
