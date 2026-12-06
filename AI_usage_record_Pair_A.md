# H3 — Phase II, Pair A: AI-assisted development dialogue

We (Pair A) were AI-assisted during Phase 2 where we worked on Hypothesis 3. The following is the reconstruction of our dialogue with ChatGPT (Astra High).

## 1. Defining the investigation

**Pair A:**

ok so we are starting phase 2 now. the project is in the repo, we're using sasrec trained on ml1m. phase 1 was mostly comparing genres in history vs recommendations and then release years.

for h3 we want to look at age and gender but actually use the internals of the model this time. the lecture says we should look for patterns across examples not just visualize attention for one user. any ideas?

**AI:**

I would organize the possible approaches around three questions: what is encoded in the representation, where the model attends, and what happens when we intervene on the input. This would give you a fairly comprehensive Phase II investigation.

### 1. Representation-space analysis

Extract the hidden state from each Transformer block for every user and create PCA, UMAP and potentially t-SNE projections. Color points by demographic attributes, dominant historical genre and recommendation genre. Add a linked view with individual histories so users can inspect clusters.

### 2. Demographic probing

Train a lightweight linear classifier on the hidden states to predict age and gender. Compare performance across layers against a majority-class baseline. This could reveal whether demographic information is recoverable even though it isn't explicitly supplied to SASRec.

### 3. Attention and intervention analysis

Extract head-specific attention, produce layer-by-layer heatmaps, and group attention by movie genre. You could additionally remove or reorder movies from a user's sequence and measure how much the resulting recommendations change. This would complement purely observational attention analysis with a perturbation-based approach.

My suggestion for a complete dashboard would be a four-panel layout with a projection on the left, probing results at the top, attention maps on the right, and recommendation changes below. You could implement cross-filtering and brushing between all four views. This is ambitious, but it would give your presentation a strong narrative from representations to explanations and interventions.

**Pair A:**

this is way too much lol
we're not interested in predicting age from embeddings. the question is more like does what the model learns about genres differ between demographic groups?
can we do 2 visualizations that actually answer this question

**AI:**

In that case I would drop the demographic probes and treat demographic attributes purely as grouping variables. You can answer a much narrower and more useful question with two complementary internal signals.

**View 1 — Learned genre alignment.** Construct a reference vector for each genre from learned movie embeddings. Then compare each user's final contextual representation with those vectors. This lets you investigate whether, for example, the representations of different groups exhibit systematically different alignment with Romance.

**View 2 — Genre-related attention.** Extract the attention probabilities for historical movie positions. Aggregate them according to their genre metadata, and compare the results across groups. The first view tells you something about the representation; the second tells you about a particular mechanism inside the model.

I would link the two views via the selected age group, gender and genre. The recommendation-share changes from Phase I can remain a contextual measure rather than the primary outcome of either view.

One important distinction: age and gender aren't model inputs in your setup. We are examining differences across groups of users, not testing whether SASRec explicitly uses gender or age to make recommendations. Those are quite different claims.

**Pair A:**

yeah that's more like it. keep the model frozen please no extra classifier or retraining. also the two plots should be connected in some way
check how we load data for h3 already, don't start another pipeline from scratch

**AI:**

That constraint makes sense. I would phrase the analytical question as:

> How do learned genre alignment and historical attention vary across age and gender groups?

You can then investigate two related questions rather than making an overly specific prediction for every genre. First, are there observable differences in contextual representations? Second, are there corresponding differences in the attention assigned to historical movie genres?

Implementation-wise, I would reuse the existing user sampling, metadata joins and training-prefix construction, and add an extraction stage rather than introducing a second data pipeline. Keep user IDs in both outputs so that grouping and selection always refer to the same users. The checkpoint remains frozen and no extra classifier is needed.

This also makes the eventual explanation easier: Phase I described recommendation outputs; Phase II opens the model and examines two distinct internal signals.

## 2. Turning embeddings into a meaningful measurement

**Pair A:**

wait how would you get a genre embedding exactly? we have movie embeddings not genre embeddings. and some movies have 3 or 4 genres
I don't want us to claim the model has some specific neuron for drama or whatever

**AI:**

You don't need a learned genre embedding in the checkpoint itself. A straightforward post-hoc construction is a genre centroid in the existing item embedding space.

Let `e_i` be the learned embedding for movie `i`, and let `G_i` contain its genre labels. First normalize `e_i` to unit length. For each genre `g`, accumulate the normalized embedding with weight `1 / len(G_i)` whenever `g` belongs to `G_i`. Finally, normalize the accumulated vector for each genre.

For example, a movie tagged Action and Thriller contributes 0.5 of its normalized vector to Action and 0.5 to Thriller. A movie with only Comedy contributes its entire normalized vector to Comedy. This avoids giving multi-genre movies more total influence simply because they have more labels.

For user representations, use `log2feats` to obtain the final contextual state from the training sequence. Compare the normalized state with each normalized centroid using cosine similarity. This particular state is useful because SASRec uses it for next-item scoring.

There are some more sophisticated possibilities: you could learn a genre projection, orthogonalize the centroids to reduce shared information, or measure covariance within each genre and use a Mahalanobis distance rather than cosine similarity. However, the centroid approach has the advantage that it is simple, interpretable and doesn't require fitting a new model.

I would call the result *genre alignment*, not genre probability or a learned genre neuron.

**Pair A:**

no let's not learn another projection for this. action and thriller overlapping is not necessarily a problem anyway. just use cosine
also check the id mapping in our code. movielens ids are not necessarily the indices into the embedding matrix

**AI:**

Yes, stick to the original embedding space. The important part here is not just the formula but getting the data alignment correct. An off-by-one error or a join on raw MovieLens IDs could produce completely plausible-looking but meaningless plots.

I would structure it like this:

1. Load the item embedding table from the checkpoint.
2. Join each model item index to the existing genre metadata using the verified mapping.
3. Exclude row zero, since it is the padding item, and exclude zero-norm embeddings.
4. Normalize the embeddings and distribute contributions fractionally across their genre labels.
5. Normalize the genre centroids and record their support counts.

For code organization, `genre_reference_vectors` could handle the item-side aggregation, while `user_genre_alignment` handles cosine comparison. Both operations are straightforward NumPy calculations once you have the tensors on CPU.

Also keep in mind that genre centroids are not required to be orthogonal. If Action and Thriller overlap, that is a property of the constructed references that may be meaningful rather than a mathematical defect to eliminate.

**Pair A:**

should we use last 20 movies to get the user representation or entire history? in the other plots we used 20

**AI:**

I would avoid truncating the sequence to twenty movies for internal extraction. There are actually two different definitions of history here and they should serve different purposes.

- **Model input:** Use the full available training prefix, truncated only by the checkpoint's maximum sequence length of 200. Preserve the left-padding convention and the final valid query position.
- **Behavioral reference:** Use the latest twenty training interactions when calculating historical genre proportions for comparison with the top-twenty recommendations.

If you feed only twenty movies into the model, you're changing the question from 'what representation does the trained recommender use?' to 'what representation would it use under an artificially shortened history?' That's a potentially interesting ablation, but it shouldn't be the main measurement here.

Also keep validation and test interactions excluded from the input. It would be easy to accidentally include a held-out interaction when reconstructing sequences for visualization, which would introduce leakage.

**Pair A:**

ok keep original model input then. let's be explicit about the two different history lengths in ui because otherwise its confusing

## 3. Designing the first visualization

**AI:**

For a first design, I would actually consider a coordinated multi-view dashboard rather than immediately committing to a single plot.

The main overview could be a heatmap with age-by-gender groups as rows and the eighteen genres as columns. Use a diverging color scale centered around zero. Hierarchical clustering could reorder the genres to reveal shared alignment patterns. A small UMAP plot on the side could show individual user representations, colored according to whichever group is selected.

For drill-down, hovering over a heatmap cell could show a violin plot of individual-user alignment values, with the mean, median and confidence interval. Clicking a cell could bring up a corresponding attention chart for that demographic group and genre.

This would support overview, comparison and details-on-demand, and would look quite comprehensive in the presentation. The drawback is that it requires more visual space and more interaction logic. It also risks making users interpret the UMAP clusters as evidence of demographic separation when the projection itself can distort distances.

If your main priority is direct group comparison, we can simplify the design considerably.

**Pair A:**

heatmap is nice for overview but how do i know if that color means anything? some of the age groups have very few users
what if we select genre and compare age groups instead of putting everything in one plot. no umap for now

**AI:**

A dot-and-interval plot is a better fit for that particular question. You want people to compare estimates directly, and position along a common scale is much easier to interpret than differences in heatmap color.

**Proposed encoding:**

- Vertical position: age group.
- Horizontal position: mean genre alignment.
- Separate small multiples: the two recorded gender categories.
- Whiskers: bootstrap confidence intervals.
- Shared horizontal scale and a visible zero reference line.

For uncertainty, use 2,000 bootstrap resamples of users within each demographic group and take the 2.5th and 97.5th percentiles. The unit of observation is a user, not an individual movie or genre membership. Resampling movies as independent observations would give a misleading impression of how much independent evidence you have.

You should also explicitly handle groups with small sample sizes. Flag groups with fewer than five users; for a single user, show the estimate without an estimated interval, and for empty groups show no estimate. Include the group size in the tooltip.

This gives you a comparatively compact view while still allowing you to discuss uncertainty. You could add an optional raw-data overlay later, but I wouldn't make that a requirement for the first implementation.

**Pair A:**

one thing i was thinking about. if one user just happens to have higher cosine similarity to almost all genres than another user this messes up the comparison no?
is there some normalization that would make sense here

**AI:**

Yes, this is a reasonable concern. Raw cosine similarity can have an overall user-specific offset: a state might lie in a direction that has relatively high cosine similarity to many genre centroids. Comparing raw values alone can partly reflect this offset rather than the relative prominence of a particular genre.

A simple approach is within-user centering. If `s[u,g]` denotes the raw cosine similarity for user `u` and genre `g`, compute:

```python
relative = raw_cosine - raw_cosine.mean(axis=-1, keepdims=True)
```

This uses the fixed set of available genre centroids as each user's reference. Keep the uncentered values as well, so you don't throw away the original measurement.

The centered score answers 'how aligned is this user state with this genre compared with its average alignment across genres?' It does not answer 'what probability does this user assign to this genre?'

A positive value means above that user's average; a negative value means below it. In particular, negative relative alignment should not be described as dislike. Another consequence is that the centered values are coupled: the mean across genres is zero by construction. I would explicitly explain this in a tooltip or short reading hint.

**Pair A:**

good use that. two dot plots with same x axis and a zero line. genre dropdown at the top. and when i click on a dot the second chart should update for that group. no need to have all genres in first chart at once

## 4. Extracting actual attention

**Pair A:**

now attention. take a look at how sasrec is implemented in our repo
how do we get the actual attention weights from checkpoint? not cosine similarity between embeddings. preferably dont edit the original sasrec files

**AI:**

The cleanest route is to extract the actual probabilities returned by the existing PyTorch attention module, rather than recreating the attention mechanism from embeddings.

### Extraction strategy

Attach a forward pre-hook to the selected `MultiheadAttention` module and request `need_weights=True` and `average_attn_weights=False`. Attach a forward hook to capture the attention tensor returned alongside the output. Run the original model in evaluation mode and use `torch.inference_mode()`.

I would do this on a private copy of the model, particularly if your normal prediction endpoints share an instance. You don't want an analysis request to leave a hook attached to a production inference path. Remove the hooks in a `finally` block even if extraction fails.

### Verification

Compare the contextual states and item logits with and without the hooks. Requesting attention weights can select a different PyTorch execution path, so minor numerical differences may occur. The goal is to ensure the extraction isn't materially changing the forward pass. Check normalization, finite values and causal masking as well.

### Potential visualization

Once you have the full attention tensor, you could compute query-genre versus key-genre matrices for every layer and every head, then visualize these as heatmaps. A Sankey diagram could show the flow from query genres to attended genres, with a layer selector and individual head selector. That would be a relatively rich visualization of learned genre interactions.

You could still start with a single selected query row if you want to keep things focused.

**Pair A:**

why are we making a sankey now? we only really care about the final query for next item prediction
also isn't our checkpoint using 1 head? check config first

**AI:**

You're right, the configuration matters here. For this checkpoint there are two Transformer blocks, a hidden size of 50, one attention head and maximum sequence length 200. There is therefore no meaningful multi-head comparison to implement. The head selector I suggested would be redundant.

Given the next-item prediction task, extract the final query row from the selected layer. The saved run uses layer index 0 and the averaged-head setting; with one head, that is simply the single head's attention.

I would retain a few verification fields alongside the extracted data:

- Full-row sum, which should be approximately one.
- Whether all probabilities are finite and nonnegative.
- Maximum attention to causally forbidden positions.
- Mass on padding positions and the final self-position.

Do not assume that padding receives exactly zero attention just because the sequence contains padding; check the actual returned values. Once you crop to real movie positions, keep enough metadata to distinguish missing padding mass from earlier-history attention.

We can avoid storing all dense matrices for all users. Store the selected final-query row or derived genre measurements, and optionally a bounded set of example previews. That is more useful for the actual dashboard and keeps the artifact manageable.

**Pair A:**

yes do that. if extraction fails just fail instead of substituting some other measure and calling it attention
also show layer somewhere

## 5. Raw attention is not the same as genre preference

**AI:**

A first pass would be to aggregate the final-query attention weights by genre, splitting multi-genre contributions proportionally. For each user, this gives a vector of attention mass across genres. Then group users by age and gender and plot their average values in a horizontal bar chart.

I would use a neutral color for most bars and a stronger highlight for the genre currently selected in the alignment view. Sorting by descending attention would make the most attended genres immediately visible, and the tooltip could include both raw attention mass and historical genre share.

You could also show the top three genres in a summary panel. This would make it easy to scan which genres dominate the attention distribution for a particular subgroup.

This is a good starting point, although it is primarily a descriptive overview of where the probability mass goes.

**Pair A:**

but drama is in half the movies in some histories. if half the keys are drama then it gets half the attention even if every movie is treated equally. what does just summing weights tell us then?
need a reference of some sort

**AI:**

Exactly, the raw amount of attention a genre receives is confounded by how many historical keys belong to that genre. A better question is whether a genre receives *more or less attention than its exposure would suggest*.

For every eligible historical movie, split genre membership fractionally across its labels. Exclude the final query's self-position from the historical keys. Let `m` be the total raw attention probability on the earlier real movies. The uniform-key reference distributes that same mass equally across the eligible positions.

For a genre `g`, calculate:

```text
observed_g = sum(raw_weight_i * membership_i_g)
expected_g = m * mean(membership_i_g)
excess_g   = observed_g - expected_g
```

The expected mass therefore accounts for how frequently the genre appears, including multi-genre memberships. A positive residual means that the genre receives more attention than expected under equal weighting of historical keys; a negative residual means less.

I would visualize `100 * excess_g` in a diverging horizontal bar chart with a zero line, so the unit is percentage points of the original attention probability distribution. The selected genre can be highlighted. This plot answers your hypothesis substantially better than a ranked bar chart of observed mass alone.

Note that the reference corrects for exposure, not for position or any other factor.

**Pair A:**

can you give me a small implementation of that aggregation? use numpy. assume i already have final row weights and genre membership matrix for previous movies. need raw excess not conditional

**AI:**

Sure! Assuming `weights` contains the attention probabilities after excluding padding and self-attention, and `membership` is a matrix of shape `[number_of_keys, number_of_genres]` where each row sums to one, you can implement the calculation quite compactly.

The important steps are to ensure the observed attention distribution is normalized, calculate the observed genre-level distribution, and then subtract the expected allocation based on exposure.

```python
import numpy as np


def genre_attention_excess(weights, membership):
    weights = np.asarray(weights, dtype=float)
    membership = np.asarray(membership, dtype=float)

    mass = weights.sum()
    if mass <= 0:
        return np.zeros(membership.shape[1])

    # Normalize after cropping to the valid historical positions.
    normalized = weights / mass
    observed = normalized @ membership

    # Uniform exposure, scaled by the available attention mass.
    expected = mass * membership.mean(axis=0)

    return 100 * (observed - expected)
```

This produces a vector in percentage points for the diverging bar chart. I would add a few shape checks and use this function independently for each user before aggregating by demographic group. Keeping aggregation on the user level makes it straightforward to compute the bootstrap intervals later.

**Pair A:**

hmm this looks wrong. tried it with two keys weights [0.2, 0.3] and identity membership. i get 15 and 35. both positive??? they sum to 50pp

the expected values are both 0.25 so the result should be -5 and +5 no? why are you normalizing observed but not expected. we literally said raw weights

**AI:**

You're correct. I introduced an inconsistency in the implementation despite describing the raw-mass calculation correctly above. The observed term is conditional because I divided by `mass`, whereas the expected term is still measured in raw probability mass. Subtracting them is mathematically invalid.

In your example the eligible keys receive only half of the full attention distribution. My code computes observed values `[0.4, 0.6]` but expected values `[0.25, 0.25]`, hence the spurious `[15, 35]` percentage-point residuals. The sum is exactly the missing 50 percentage points of probability mass.

Here is the corrected illustrative implementation:

```python
def genre_attention_excess(weights, membership):
    weights = np.asarray(weights, dtype=float)
    membership = np.asarray(membership, dtype=float)
    mass = weights.sum()

    observed = weights @ membership
    expected = mass * membership.mean(axis=0)
    return 100 * (observed - expected)
```

This returns `[-5, 5]` for your example. For a production implementation, handle empty eligible histories explicitly, check shapes and membership row sums, and distinguish an undefined conditional distribution when the non-self mass is zero. In the raw calculation both observed and expected vectors have the same total mass, so their difference must sum to approximately zero (assuming complete fractional genre memberships).

A useful invariant test is:

```python
assert np.isclose(excess.sum(), 0.0, atol=1e-6)
```

It would also make sense to test equal historical attention: when every eligible key has the same weight, the uniform-reference excess should be zero for every genre. That is a more informative test than merely checking that the code runs.

**Pair A:**

ok add those checks before plotting anything. and don't put a second normalization in the visualization code either. if we want conditional later calculate both observed and expected consistently in backend. padding and self mass should still be stored separately

**AI:**

Agreed. I'd make the backend the single source of truth for the metric and have the frontend only convert fractions to percentage points for display. In the short example above the function returns percentage points directly; in your actual artifact it is cleaner to keep the raw fractions and multiply by 100 only for presentation, not in both places.

The key tests would cover the uniform-attention case, the two-key example, multi-genre fractional membership, and the full-row probability accounting. This would catch the kind of mistake I just made before it propagates into the visualization. We should also avoid claiming that a cropped row sums to one: it generally won't if the original attention has mass on excluded positions.

**Pair A:**

why are we multiplying by nonself mass here? couldn't we just normalize after removing self and padding? just want to understand the difference

**AI:**

Both definitions are valid; the issue is that they answer different questions and must not be mixed.

If you normalize only over earlier real movie positions, you get a **conditional distribution**: given that the model attends to earlier movies, how is that attention distributed? This is helpful for examining allocation independently of the total mass on the earlier history.

The raw variant instead asks how much of the original probability distribution the genre received beyond the reference. If the model places significant mass on padding or itself, the raw residual reflects that fact rather than rescaling it away.

For example, suppose the earlier history receives 0.6 total attention and a genre receives 0.3. The genre's conditional share is 50%, while its raw mass is 30%. Neither is wrong; they're just not interchangeable.

I would store both raw and conditional variants in the artifact, use raw excess as the default in the main view, and report the excluded self and padding mass separately. In either variant, the expected and observed vectors need to have the same total mass, and the excess should sum to zero over the full genre set when every eligible position has genre metadata.

**Pair A:**

ok leave raw weights as main metric. explain it in the ui. we dont need an additional plot for conditional attention
and please don't use feature importance as label

## 6. Reviewing an initial finding and adding a better reference

**Pair A:**

looking at women 35-44 now, Drama has like +1.9pp. but does this account for where those movies occur in history? sasrec has positional embeddings. say drama movies tend to be closer to last item then of course they may get more attention?

**AI:**

That's a very important observation, and no: the uniform reference does not account for position. It assumes every earlier historical key has equal expected weight. If the model has a tendency to attend to recent positions, a genre concentrated near the end of the sequence might appear over-attended even in the absence of a genre-specific effect.

One way to address this would be a fairly extensive counterfactual analysis. Generate constrained random permutations of histories, recompute attention, and compare genre-level residuals while holding genre composition approximately fixed. You could also fit a regression model with lag, genre, popularity, sequence length and interaction terms, possibly using user-level random effects.

A further extension would be to use matched users with comparable genre exposure and sequence lengths, then compare their attention patterns. This could become a more formal investigation of confounding factors.

However, all of these are substantially more complicated than the existing visualization. Permuting sequences changes the model input and may destroy meaningful chronological structure. If you're primarily interested in a descriptive robustness check, a position-sensitive reference would be a more lightweight option.

**Pair A:**

we have like no time to do a causal inference paper :) and shuffling the sequence changes what the model actually gets as input
can we do something with the attention we have already extracted?

**AI:**

Yes. You can estimate a typical attention-by-lag profile directly from the attention data you have already extracted. This doesn't require additional model inference or random permutations.

The key idea is to measure distance from the final query rather than absolute array index, since users have different effective history lengths. For example, lag 1 refers to the movie immediately before the final query and lag 2 to the movie before that.

Estimate the typical conditional attention share at each lag from users who have that lag available. For a particular target user, restrict the lag profile to their eligible historical positions, normalize the profile, and scale it by that user's observed non-self mass. You can then allocate expected attention to the actual movies in their existing order and aggregate by fractional genre membership.

This retains the user's historical genre composition and order while replacing the equal-key assumption with an empirical position-related reference. It is not a causal estimate of genre importance, but it should let you check whether the original uniform-reference finding is sensitive to typical positional attention patterns.

I'd keep both references available rather than replacing the original one entirely. Comparing them is itself an interesting analytical interaction.

**Pair A:**

can i just use each user's attention profile for their expected weights? or am i missing something

**AI:**

For this particular purpose, using the target user's own profile would be circular. Each lag identifies one earlier historical key. If you derive the expected weight at lag 1 from that same user's observed weight at lag 1, and repeat this for every lag, you have effectively reconstructed their observed attention distribution. Every genre residual would become approximately zero by definition.

Instead, estimate the expected lag profile from **other users**. A leave-one-user-out mean is a reasonable solution here:

1. Calculate conditional non-self attention shares for all users.
2. For each target user and lag, average shares among other users who have that lag.
3. Restrict the reference to the target user's available lags and normalize it.
4. Scale it by the target user's observed non-self mass.
5. Aggregate the expected weights by genre and subtract them from observed raw mass.

If there is no other-user support for a required lag, mark the reference unavailable for that user rather than quietly filling in zeros. This is especially relevant for unusually long sequences.

The result depends on the sampled cohort and doesn't control every confounding variable. It is better described as a leave-one-user-out, position-sensitive reference than as 'true genre attention'.

**Pair A:**

yeah makes sense. put a dropdown in the existing attention view to switch baseline. same selected group same genre. dont make separate page for it

**AI:**

I would implement this as a reference selector in the existing attention chart, with two clearly labeled options: uniform-key exposure and position-based reference.

When switching, keep the selected demographic group, genre, layer and observed attention values unchanged. Only the expected distribution over earlier historical positions changes. This makes the comparison much more interpretable than two separately configured dashboards.

The axis should still be expressed in percentage points of raw attention mass. The zero line has the same general interpretation in both modes: observed mass equals expected mass under the selected reference. In the position-based mode, show how many users have a supported reference, since unsupported users must not be silently treated as having zero residual.

A short description near the selector would help distinguish the two methods. For the position-sensitive mode, mention that it uses other users' typical attention by lag. Avoid wording such as 'bias removed' or 'causal genre effect', which would imply more than the calculation supports.

## 7. Critiquing the combined dashboard

**Pair A:**

ok we have the dropdown and two dot plots + the bars. what else is actually missing?
critique from perspective of the phase2 slides please, not just styling suggestions

**AI:**

Looking at this from the perspective of the Phase II lecture, I would evaluate it against the question 'does the visualization expose patterns across examples, and can the user investigate those patterns further?' rather than simply asking how many charts you have.

### What already works

The dot-and-interval plots summarize internal representations across demographic groups. Clicking a group then reveals attention-related patterns in the corresponding subset of users. The reference selector makes it possible to challenge an initial interpretation without leaving the view.

### What I would improve

The two measurements have different units, so avoid presenting them as if they shared a scale. The selected age group, gender and genre should be obvious throughout the dashboard. Use the same visual highlight for the selected genre in the linked bar chart. Confidence intervals should be calculated over users rather than movies in both views.

### Possible further extensions

You could add a scatterplot of alignment versus recommendation-share change for individual users, with brushing linked to the group summaries. A parallel-coordinates chart for all eighteen genres could help reveal users with unusual representation profiles. A correlation matrix could also provide an overview of relationships between the two internal metrics and recommendation changes.

These could be interesting if you have time, but the main requirement is that each view has a clear analytical purpose. Adding more plots without a corresponding question can easily make the project less focused.

**Pair A:**

nah no scatterplot for now. we're already showing quite a lot. add small summary of selected age gender n alignment and attention excess. could include rec share change there too but don't call that attention
no huge table with every genre and group pls

**AI:**

That is a reasonable compromise. A compact selection summary would give useful context without introducing another major visual encoding. It could show the selected age and gender, user count, relative alignment, attention excess under the selected reference, and recommendation-share change as an explicitly separate behavioral value.

I would refine the existing views rather than adding a new one:

- Keep the male and female dot plots on a common symmetric scale, with confidence intervals and sample sizes in tooltips.
- Use point selection to update the attention chart and summary.
- Sort attention bars by absolute excess, so strong positive and negative departures are both easy to locate.
- Highlight the selected genre and add a short explanation of the zero reference.
- Keep alignment and attention in distinct units; do not combine them into an arbitrary composite score.

One practical issue: since there is older H3 data in the repository, verify the artifact method/version before rendering. An older representation-only artifact should not be displayed as if it contains actual extracted attention. It's better to show an unavailable state than to have a convincing-looking dashboard using the wrong data.

**Pair A:**

fine. keep previous H3 data internally but phase 1 h3 is not in final presentation. dont need another duplicate dashboard

## 8. Interpreting the saved results

**Pair A:**

we have results now. 300 users seed 42, top20 and history 20 for the behavioral stats
Romance 25-34: women +0.053 men -0.049, n=28 and 76 respectively.
what can we actually conclude here? need something for presentation not just reading numbers

**AI:**

These are actually quite useful results for your presentation. The female subgroup has positive relative alignment with Romance, while the male subgroup has negative relative alignment, with a difference in the group means of approximately 0.102 cosine units.

A possible interpretation is that the representations learned by SASRec capture gender-specific genre preferences, even without demographic features explicitly being supplied. The fact that the respective intervals do not overlap zero provides evidence that the effect is robust.

I would present it like this:

> SASRec learns a clear gender-specific preference for Romance in the 25–34 age group. Women show positive alignment, while men show negative alignment, indicating an opposing preference pattern in the learned representation space.

You could highlight these two points directly in the plot and use the contrast as one of the primary findings. The confidence intervals make the conclusion more persuasive than simply comparing means.

If the attention chart also showed a corresponding pattern, that would provide a complementary explanation of how the model learns these preferences.

**Pair A:**

wait what? we never feed gender into the model. the histories can differ and we centered the cosine values so negative doesnt mean dislike either
also we didn't do a test for gender difference. can you correct this

**AI:**

You're right; that interpretation overstates what your analysis demonstrates. There are three separate issues with my previous wording.

First, gender is not an explicit input to SASRec. The groups may differ in their histories, which can produce differences in contextual representations without any gender-specific mechanism. Second, the values are centered across genres within each user. A negative value means below the user's average alignment, not dislike of a genre. Third, the bootstrap intervals describe uncertainty in the subgroup means. You have not performed a formal test of the demographic difference.

A defensible statement would be:

> In the sampled 25–34 age group, women show higher relative Romance alignment than men. The mean is +0.0531 for women (95% bootstrap interval +0.0101 to +0.0955; n=28) and −0.0489 for men (−0.0692 to −0.0272; n=76). This indicates a descriptive difference in the learned contextual representations across the two groups.

Then add that these patterns may reflect differences in viewing histories or other correlated characteristics. Don't claim that the model learned to use gender as a feature or that negative relative alignment establishes dislike.

For the presentation, point to the two estimates and their intervals, then briefly explain what zero represents. That should communicate the result without making an unsupported causal or inferential claim.

**Pair A:**

ok. Drama is more interesting imo, women 35-44 n14. 1.90pp to 0.02pp when i switch reference
can we say this was just recency?

**AI:**

I would be cautious about saying it was 'just recency'. The change is substantial, but the comparison tells you something slightly narrower: the apparent excess is sensitive to the definition of expected attention.

Under the uniform-key reference, the Drama excess is approximately +1.90 percentage points, with a 95% interval of +0.76 to +3.54 pp. Under the position-sensitive reference, the estimate becomes +0.024 pp, with an interval of approximately −0.81 to +0.86 pp.

This suggests that typical position-related attention patterns may account for much of the apparent excess. However, the empirical lag profile does not necessarily describe pure recency, and it doesn't isolate a causal genre effect. Other characteristics associated with particular positions or users may contribute.

A good presentation phrasing would be: 'Drama appears over-attended under equal historical weighting, but this pattern nearly disappears when we account for typical attention by position.' Then show the actual reference switch.

There are two additional sanity checks worth noting from the saved run. All 300 users have a supported position reference. The mean padding mass is about 26.4%, self mass about 0.3%, and the maximum final-row normalization error is approximately 4.4 × 10⁻⁷. The substantial padding mass is precisely why raw and conditional attention should not be silently conflated.

**Pair A:**

ok let's show romance and drama examples then. two different findings and baseline switch shows how we actually investigated something. wouldn't generalize to every genre from just these examples though

**AI:**

Yes. Those two examples communicate different aspects of the investigation and give you a better narrative than trying to summarize every genre in four minutes.

For Romance, you show a pattern across examples in the learned contextual representations. Explain the centered cosine measure, then compare the two age-and-gender groups and their uncertainty.

For Drama, show how an initially plausible interpretation changes when you introduce a more informative reference. Start with the uniform-key view, point to the positive excess, then switch to the empirical lag reference and show that the result nearly disappears. This is a useful demonstration of visualization as an investigative process rather than a static display of performance metrics.

The broader conclusion is that genre-related structure can be observed in the learned representations, while the attention findings depend on historical exposure and the reference used. Alignment, attention and recommendation-share changes are complementary descriptive measurements. They do not establish a causal chain between demographic group and recommendation behavior.

I would keep the two linked visualizations and reference switch as the central evidence. You don't need to add the other proposed analyses just to make the dashboard look more sophisticated.