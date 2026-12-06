# SASRec Visual Analytics - Cosmic Mirage Group

React + FastAPI visual analytics for MovieLens-1M and a trained SASRec checkpoint. The final demo exposes Pair A’s `h1` and `h2` in behavioral **research Phase I**, and its AI-assisted `h3` investigation in internal-model **research Phase II**. Earlier investigations remain in the research backend and saved artifacts for reproducibility; they are not available as demo pages. Pair B covers `h1`, `h4`, and `h5` in Phase I, and its human-only H5 Phase II analysis is available as a saved notebook-backed view. The application never fabricates model outputs to fill missing results.

## Course project context

**Task.** Given a user's timestamp-ordered movie-rating interactions, SASRec ranks movies for the next-item recommendation. It predicts the next movie, not the numeric rating.

**Model and data.** The project uses the shared pretrained SASRec checkpoint without retraining. Its configuration uses a 200-event maximum history, 50 hidden units, two attention blocks, one head, and 0.2 dropout. The one-pass 5-core MovieLens-1M data has 999,611 interactions, 6,040 users, and 3,416 movies.

**Phase I.** The AI-assisted analysis compares recent histories, unseen catalog, and Top-20 recommendations, then stress-tests sensitivity to reversing same-timestamp events. For the most popular movie quintile (Q5), recommendations average 67.7% of slots, versus 64.0% in recent history and 17.7% of the unseen catalog. The mean paired increase is 3.6 percentage points, with differences across users. Notebook, figures, and methods are in `research/phase1/ai_pair/`; the interaction record is `ai-interactions/phase1_ai_pair.md`.

**Phase II.** Pair B's human-only notebook investigates genre structure in learned representations, demographic decodability, and internal changes under the timestamp-order stress test. Its report, notebook, and outputs are in `research/phase2/human_pair/`. Pair A's separate AI-assisted H3 dashboard result is at `src/data/artifacts/phase2/h3/pair-a/summary.json`. Pair A should add its own Phase II GenAI interaction record.

## Quick setup

Use Python 3.11–3.14 and Node.js 22.12 or later in the Node 22 series. Run commands from the repository root. The repository must include `research/phase1/ai_pair/` and `ai-interactions/phase1_ai_pair.md`; these contain the saved Pair B results and documents.

Create and activate a Python environment:

```bash
python -m venv .venv
# macOS / Linux:
source .venv/bin/activate
# Windows PowerShell (instead of the line above):
.venv\Scripts\Activate.ps1
```

Then install the dependencies and start the app:

```bash
python -m pip install -r src/python-vis/requirements.txt
npm ci
npm ci --prefix src/ui
npm run dev
```

**Viewing saved H1 Pair B, H4, and H5 results needs no model download, raw MovieLens data, or generated application runs.** Notes and prompts load independently of saved results. Keep both npm lockfiles in a checkout or distribution so `npm ci` can reproduce the JavaScript dependencies.

For model inference or a full-cohort rerun, also install the upstream source and data (Git and internet access required):

```bash
npm run setup:model            # run once; skip if this clone already exists
npm run setup:data             # download MovieLens and ID mapping, then verify
```

The matching checkpoint and `args.txt` must be present as described below. The full-cohort run button reports missing prerequisites; it is separate from loading saved results.

Open `http://localhost:5173`. The API is at `http://localhost:8000/docs`. For the supplied checkpoint, the canonical path is `artifacts/checkpoints/SASREC_CHECKPOINT.pth`, with its matching `args.txt`. The checkpoint is **not retrained** by this application. The ZIP includes this checkpoint and compatible cached H1/H2 research Phase II and H1/H2/H3 research Phase I results; it does not include upstream model source or raw MovieLens files.

## Final demo investigations

| Hypothesis | Pair | Research phase | Main visualizations |
|---|---|---|---|
| **H1** (`h1`) | A | I | Dominant-genre changes and linked individual genre comparison |
| **H1** (`h1`) | B | I | Existing Pair B genre analysis |
| **H2** (`h2`) | A | I | Release-year shifts and linked decade distributions |
| **H3** (`h3`) | A | II | Demographic genre alignment and linked attention excess |
| **H4** (`h4`) | B | I | Popularity exposure |
| **H5** (`h5`) | B | I | Timestamp-order sensitivity |
| **H5** (`h5`) | B | II | Saved full-cohort representation, attention, and Gradient × Input sensitivity results |

Earlier Pair A H1 Phase II, H2 Phase II and H3 Phase I analyses are retained in the backend and saved artifacts, but removed from the demo interface. H3 Phase II still uses the behavioral genre comparisons internally. Pair B H5 Phase II loads a saved full-cohort notebook artifact; rerunning the analysis remains a notebook task.

## Using the app

Choose a hypothesis. Pair A’s available phase is fixed to the final-demo selection; the shared H1 page retains the Pair A/Pair B selector. Pair A and Pair B are independent result namespaces; defaults use random seeds **42** and **1042**. Both research phases use verified item mappings and metadata. The full-width pages prioritize coordinated charts; run/reload controls are at the bottom. Pair B retains its research materials. Missing Pair B results are shown as missing, not copied from Pair A.

Different seeds do **not** establish independent human-only/AI-aided workflows for the course; keep the separate process and AI-use documentation required by the assignment.

## Installation checks

With the Python environment activated:

```bash
python -m pip check
npm run test:python
npm run build
```

The local tests cover saved Pair B results, user details, figures, notes, and prompts without model assets or generated runs, including an installation path with spaces and Unicode. Full model reruns require the separate assets above and are not exercised by these tests.
