# AI Reflection: Pair A - Phase 2

## **1. Did the two pairs formulate different questions or pursue different investigative directions?**

**a. Did AI suggest questions or directions that the human-only pair did not consider?**

In Phase II, AI suggested several possible directions, including dimensionality reduction, demographic probing, genre alignment and attention analysis. After discussing these options, we decided to focus on genre alignment and actual attention weights, as we found these approaches more relevant to our investigation. Later, we extended the analysis by introducing a position-sensitive attention reference.

**b. Did the human-only pair pursue interesting directions that the AI pair overlooked?**

In Phase I, the human-only pair came up with a good visualization, at least from our perspective, for representing shifts in movie release years. They used arrows to show both the direction and magnitude of these shifts over time. This was a relatively simple but intuitive visual encoding that we had not considered in our own approach.

**Phase II:**

## **2. How did the visualization designs developed by the two pairs differ?**

**a. Did AI facilitate the exploration of design alternatives, implementation, or refinement?**

In Phase II, AI helped us explore different ways of visualizing our results. Through several iterations, we arrived at gender-separated dot plots with confidence intervals and an interactively linked attention bar chart. AI also helped us implement the reference selector, which allowed us to explore how our findings changed depending on the attention baseline we used.

**b. Were there inappropriate visualization suggestions or implementation issues introduced by AI?**

In Phase II, AI sometimes suggested visualizations that were unnecessary complex for what we wanted to investigate, such as UMAP projections and Sankey diagrams. It also suggested adding an attention-head selector, even though our model only had one attention head. A more significant issue was an incorrect normalization of attention weights in the generated implementation, which we discovered and corrected by manually going through the calculations.

## **3. Did both pairs reach similar findings?**

In Phase I, both pairs reached the same general conclusion for the one hypothesis we shared. However, since our remaining hypotheses addressed different questions, the other findings were quite different and not directly comparable.

**a. Did either pair discover findings that the other pair overlooked?**

**Pair A, Phase II:** One finding was that females aged 25–34 showed higher relative Romance alignment than males of the same age group (+0.053 versus −0.049).

Another observation was that the attention excess for Drama among females aged 35–44 dropped from +1.90 to just +0.02 percentage points after switching to the position-sensitive reference. This suggested that much of what we observed in the beginning could actually be explained by the positions of movies in the interaction history rather than their genres.

**b. Did AI contribute to any misinterpretations?**

In Phase II, AI initially interpreted differences in Romance alignment as evidence that the model had learned gender-specific preferences. However, gender was not explicitly provided to the model, and negative relative alignment does not necessarily mean that a user dislikes a specific genre. We therefore revised this interpretation to describe the observed differences in learned representations without making causal claims or drawing statistical conclusions that our analysis did not support.

## **4. How did you collaborate with the AI?**

**a. Discuss at which stages of the process AI was most helpful or least helpful and why.**

In Phase II, we found AI helpful during brainstorming, developing our methodology, implementing visualizations and refining them through multiple iterations. It allowed us to explore different ideas much faster than we could have done on our own.

However, AI was less reliable when it came to deciding whether a proposed approach was actually relevant to our research question, checking the mathematical correctness of the implementation, and interpreting the results. for example AI sometimes tended to make our findings sound more significant than they actually were.

**b. Discuss where human intervention was particularly important and why.**

In Phase II, human intervention was especially important when deciding what was worth investigating and keeping the scope of the analysis manageable. We also had to question some of the methodological assumptions, especially those related to genre exposure and the influence of historical positions on attention.

Another important aspect was verifying the generated implementation rather than simply assuming that it was correct. The same applied to interpreting the results, where we often had to reconsider AI's conclusions and distinguish between what we actually observed and what we could conclude from those observations.

**c. How did your way of working with AI evolve throughout the process, and what are the best practices you discovered?**

At the beginning of Phase II, our interaction with AI was relatively open-ended. We asked broader questions and explored various ideas without necessarily having a specific direction in mind. As the investigation progressed, our prompts became more specific, and we started providing more context and clearer constraints.

Rather than asking AI to develop an entire approach independently, we almost made the methodological decisions ourselves and used AI to help us implement and refine them.

Some of the most useful practices we discovered were providing sufficient context about the model architecture, for example stating our requirements and constraints, checking mathematical operations using simple numerical examples, and critical reviewing the interpretations suggested by AI.

## **5. When relevant, support your reflection with examples.**

In Phase II, a negative example was the incorrect attention normalization. In one of our numerical examples, the AI-generated implementation produced residuals of +15 and +35 percentage points, whereas the correct values were −5 and +5. We only discovered this issue after manually working through the calculations. This demonstrated why it is important to verify generated code, even when its output appears reasonable at first glance.

A positive example was the introduction of the position-sensitive attention reference. We questioned whether the observed attention excess could simply be a consequence of where certain movies appeared in the interaction history. AI then helped us develop and implement an alternative reference that accounted for historical positions. This enriched our investigation and allowed us to reconsider some of our initial findings.

This was a useful example of collaboration, where we identified a methodological problem ourselves and used AI to help us develop a practical solution.