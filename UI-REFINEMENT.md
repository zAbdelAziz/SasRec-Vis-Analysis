# Interface refinement — Pair A and Pair B

This revision starts from `SASRec-pair-integration-phase2.zip`. Only interface presentation and the Python dependency list were changed.

- Removed the duplicate static figure panels from the H1-B, H4, and H5 dashboards. Their interactive plots and analytical data remain intact. Distinct supporting research figures remain available in the optional supporting-findings section.
- Replaced source-implementation labels in the application interface with investigation-focused wording. Source research Markdown and prompts are still rendered verbatim, so their actual recorded text has not been edited.
- Restored the shared question/explanation/reading-hint layout for H1-B, and supplied equivalent focused headers for H4 and H5. Refined H4/H5 metadata shown on the Overview page.
- Added the Pair A / Pair B AI-assistance protocols to the Overview page, with a note that Pair B Phase II investigations are not available in this application.
- Added `matplotlib>=3.8,<4` to `src/python-vis/requirements.txt`.

## Verification

- Python backend tests: 19 passed.
- Frontend source syntax and relative imports: checked successfully over 52 TypeScript/TSX files.
- Research files, checkpoint, and cached results: verified unchanged by SHA-256.
- Full frontend typecheck/build was **not** completed: the environment lacks the project's installed Vite and Node type dependencies. Install the dependencies with `npm run setup:ui`, then run `npm run typecheck` and `npm run build`.
