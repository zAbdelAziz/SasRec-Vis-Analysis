"""Phase 2 integration: interactive source data, reproducible plots, guarded runs."""
import hashlib
import json
from pathlib import Path

from fastapi.testclient import TestClient
from app.main import create_app
from app.core.notebook_results import NotebookResearch
from app.core.notebook_figures import reproduce_figures, FIGURE_NAMES
from app.core.notebook_runner import NotebookPipeline

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / 'research/phase1/ai_pair'


def test_h4_hexbin_reproduces_all_original_users_and_selectable_examples():
    source = NotebookResearch(ROOT)
    bins = source.result('h4')['views']['q5_hex_bins']
    assert len(bins) > 100
    assert sum(row['users'] for row in bins) == 6040
    assert all(1 <= row['example_user_id'] <= 6040 for row in bins)
    assert all(0 <= row['recommendation_q5_share'] <= 1 for row in bins)


def test_user_drilldowns_and_saved_timestamp_examples():
    client = TestClient(create_app())
    for hypothesis, expected_table, count in [
        ('h1', 'user_genre_profiles', 18),
        ('h4', 'user_popularity_exposure', 5),
        ('h5', 'tie_order_sensitivity_users', 1),
    ]:
        response = client.get(f'/api/research/phase1/pair-b/users/{hypothesis}/1')
        assert response.status_code == 200
        assert len(response.json()['tables'][expected_table]) == count
    response = client.get('/api/research/phase1/pair-b/users/h5/5962')
    assert response.status_code == 200
    assert response.json()['has_detailed_example'] is True
    assert len(response.json()['tables']['tie_order_sensitive_examples']) >= 20
    for malformed in ['/api/research/phase1/pair-b/users/h2/1',
                      '/api/research/phase1/pair-b/users/h4/999999',
                      '/api/research/phase1/pair-b/runs/123/results/h4']:
        assert client.get(malformed).status_code == 422


def test_rerun_endpoint_requires_real_upstream_prerequisites():
    client = TestClient(create_app())
    state = client.get('/api/research/phase1/pair-b/run/readiness').json()
    assert state['cohort'] == 'all 6040 eligible users'
    assert state['top_k'] == 20 and state['maxlen'] == 200
    if not state['ready']:
        response = client.post('/api/research/phase1/pair-b/run')
        assert response.status_code == 409
        assert 'prerequisites missing' in response.json()['detail']


def test_original_notebook_matplotlib_reproduction_is_source_safe(tmp_path):
    original_hashes = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                       for p in SOURCE.glob('*.ipynb')}
    original_hashes.update({p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                            for p in SOURCE.glob('*.md')})
    outcome = reproduce_figures(SOURCE, tmp_path)
    assert set(outcome['figures']) == set(FIGURE_NAMES)
    assert all((tmp_path / name).stat().st_size > 30000 for name in FIGURE_NAMES)
    assert outcome['numeric_checks']['popularity_history_to_recommendation_summary']
    assert outcome['numeric_checks']['q5_user_level_shift_summary']
    # The following cells differ slightly from the existing exports; preserve
    # and report the discrepancy instead of rewriting the research/ files.
    assert not outcome['numeric_checks']['popularity_by_history_genre_diversity']
    assert not outcome['numeric_checks']['sensitivity_by_latest_tie_size']
    for p in list(SOURCE.glob('*.ipynb')) + list(SOURCE.glob('*.md')):
        assert hashlib.sha256(p.read_bytes()).hexdigest() == original_hashes[p.name]


def test_runner_preserves_source_and_separates_versioned_artifacts(tmp_path, monkeypatch):
    """Tests job orchestration with controlled synthetic cells, not SASRec findings."""
    import app.core.notebook_runner as runner
    root = tmp_path
    folder = root / 'research/phase1/ai_pair'
    output = folder / 'outputs'
    output.mkdir(parents=True)
    upstream = root / 'src/model/SASRec.pytorch/python'
    (upstream / 'data').mkdir(parents=True)
    (upstream / 'model.py').write_text('class SASRec: pass\n')
    (upstream / 'data/ml-1m.txt').write_text('1 1\n')
    ckpt = root / 'artifacts/checkpoints/SASREC_CHECKPOINT.pth'
    ckpt.parent.mkdir(parents=True)
    ckpt.write_bytes(b'synthetic-checkpoint')
    (ckpt.parent / 'args.txt').write_text('maxlen,200\n')
    for f in ['ratings.dat', 'movies.dat', 'users.dat']:
        p = root / 'src/data/raw/ml-1m' / f
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text('test')
    for f in ['sas_to_original_users.txt', 'sas_to_original_items.txt']:
        p = root / 'src/data/mapping-source' / f
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text('test')
    reference = {'users': 2, 'items': 3, 'checkpoint_sha256': hashlib.sha256(ckpt.read_bytes()).hexdigest()}
    (output / 'phase1_run_metadata.json').write_text(json.dumps(reference))
    cells = [{'cell_type': 'code', 'source': ['pass\n']} for _ in range(27)]
    cells[26]['source'] = ["(OUT_DIR / 'phase1_run_metadata.json').write_text(json.dumps({'users':2,'items':3}))\n"]
    notebook = folder / 'phase1_behavior_analysis.ipynb'
    notebook.write_text(json.dumps({'cells': cells}))
    before = hashlib.sha256(notebook.read_bytes()).hexdigest()
    monkeypatch.setattr(runner, 'RUN_CELLS', (26,))
    pipeline = NotebookPipeline(root)
    assert pipeline.readiness()['ready']
    result = pipeline.run()
    run_folder = pipeline.runs / result['run_id']
    assert (run_folder / 'app_run_provenance.json').is_file()
    assert (run_folder / 'phase1_run_metadata.json').is_file()
    assert hashlib.sha256(notebook.read_bytes()).hexdigest() == before
    assert (output / 'phase1_run_metadata.json').read_text() == json.dumps(reference)
