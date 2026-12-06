"""Phase 1 integration tests: original notebook and Pair A must stay intact."""
import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.core.notebook_phase1 import (
    bootstrap_mean_ci, genre_profile, left_pad, popularity_quintiles,
    rbo_dissimilarity, reverse_visible_ties, topk_excluding_seen,
)
from app.core.research_registry import manifest, validate

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / 'research/phase1/ai_pair'


@pytest.fixture(scope='module')
def client():
    return TestClient(create_app())


def test_registry_and_invalid_combinations(client):
    assert manifest() == {
        'h1': {'phase1': ['a', 'b'], 'phase2': ['a']},
        'h2': {'phase1': ['a'], 'phase2': ['a']},
        'h3': {'phase1': ['a'], 'phase2': ['a']},
        'h4': {'phase1': ['b']}, 'h5': {'phase1': ['b'], 'phase2': ['b']},
    }
    validate('h1', 1, 'b')
    for hypothesis, phase, pair in [('h2', 1, 'b'), ('h3', 2, 'b'),
                                    ('h4', 1, 'a'), ('h4', 2, 'b')]:
        with pytest.raises(ValueError):
            validate(hypothesis, phase, pair)
        assert client.get(f'/api/analyses/{hypothesis}/results?phase={phase}&pair={pair}').status_code == 422


def test_pair_a_uses_original_json(client):
    stored = json.loads((ROOT / 'src/data/artifacts/phase1/h1/pair-a/summary.json').read_text())
    response = client.get('/api/analyses/h1/results?phase=1&pair=a')
    assert response.status_code == 200
    assert response.json()['run_id'] == stored['run_id']
    assert response.json()['n_records'] == stored['n_records']


def test_pair_b_h5_phase_two_uses_saved_full_cohort_artifact(client):
    response = client.get('/api/analyses/h5/results?phase=2&pair=b')
    assert response.status_code == 200, response.text
    result = response.json()
    assert result['n_records'] == 6040
    assert result['hypothesis'] == 'h5'
    assert result['phase'] == 2 and result['pair'] == 'b'
    assert len(result['views']['displacement_scatter']) == 6040
    assert client.post('/api/analyses/h5/run', json={'phase': 2, 'pair': 'b'}).status_code == 409


@pytest.mark.parametrize('hypothesis', ['h1', 'h4', 'h5'])
def test_notebook_results_are_full_cohort(client, hypothesis):
    response = client.get(f'/api/analyses/{hypothesis}/results?phase=1&pair=b')
    assert response.status_code == 200, response.text
    result = response.json()
    assert result['n_records'] == 6040
    assert result['views']['notebook_source'] is True
    assert result['pair'] == 'b'
    assert result['run_id'].startswith('notebook-')
    assert result['provenance']['source_kind'] == 'original notebook CSV exports'


def test_original_notebook_text_is_verbatim(client):
    response = client.get('/api/research/phase1/pair-b/notebook/notes')
    assert response.status_code == 200
    original = json.loads((SOURCE / 'phase1_behavior_analysis.ipynb').read_text())
    expected = [{'index': index, 'markdown': ''.join(cell['source'])}
                for index, cell in enumerate(original['cells']) if cell['cell_type'] == 'markdown']
    assert response.json()['cells'] == expected
    response = client.get('/api/research/phase1/pair-b/prompts')
    assert response.status_code == 200
    assert response.json()['markdown'].encode('utf-8') == (SOURCE / 'AI_interaction_record_phase1.md').read_bytes()


def test_manifest_and_source_schema_discrepancy(client):
    manifest = client.get('/api/research/phase1/pair-b/manifest').json()
    assert manifest['available'] is True
    assert len(manifest['tables']) == 18
    assert len(manifest['figures']) == 8
    assert len(manifest['schema_warnings']) == 1
    assert manifest['metadata']['users'] == 6040


def test_csv_pagination_and_filtering(client):
    r = client.get('/api/research/phase1/pair-b/tables/user_genre_profiles?user_id=1&limit=6')
    assert r.status_code == 200
    body = r.json()
    assert body['total'] == 18 and len(body['rows']) == 6
    assert all(row['user_id'] == 1 for row in body['rows'])
    assert client.get('/api/research/phase1/pair-b/tables/user_genre_profiles?user_id=1&limit=5001').status_code == 422
    assert client.get('/api/research/phase1/pair-b/tables/../../README.md').status_code in (404, 422)
    r = client.get('/api/research/phase1/pair-b/tables/genre_share_summary?genre=Comedy')
    assert r.status_code == 200 and r.json()['total'] == 1
    assert client.get('/api/research/phase1/pair-b/tables/genre_share_summary?user_id=1').status_code == 422


def test_notebook_figures_are_whitelisted(client):
    assert client.get('/api/research/phase1/pair-b/figures/genre_share_change.png').headers['content-type'].startswith('image/png')
    assert client.get('/api/research/phase1/pair-b/figures/notebook.txt').status_code == 404


@pytest.mark.parametrize('hypothesis', ['h1', 'h4', 'h5'])
def test_source_csv_reaggregation_and_bootstrap(client, hypothesis):
    r = client.get(f'/api/research/phase1/pair-b/audit/{hypothesis}')
    assert r.status_code == 200, r.text
    payload = r.json()
    assert payload['ok'] and all(payload['checks'].values())
    assert payload['full_model_rerun'] is False


def test_read_only_run_and_invalid_phase(client):
    payload = {'phase': 1, 'pair': 'b'}
    response = client.post('/api/analyses/h4/run', json=payload)
    assert response.status_code == 409
    assert 'recomputation' in response.json()['detail'].lower()
    assert client.post('/api/analyses/h2/run', json=payload).status_code == 422
    assert client.get('/api/analyses/status').json()['h4']['ready'] is True


def test_reusable_notebook_math():
    assert left_pad([[1, 2], [3]], 3).tolist() == [[0, 1, 2], [0, 0, 3]]
    assert topk_excluding_seen(np.array([[0., 7., 6., 2.]]), [[2]], 2).tolist() == [[3, 4]]
    assert genre_profile([1, 2], np.array([[0.5, 0.5], [1., 0.]])).tolist() == [0.75, 0.25]
    assert len(popularity_quintiles([5, 4, 3, 2, 1])) == 5
    assert popularity_quintiles([5, 4, 3, 2, 1]).tolist() == [4, 3, 2, 1, 0]
    assert reverse_visible_ties([1, 2, 3, 4, 5], [10, 11, 11, 11, 12]) == ([1, 4, 3, 2, 5], 1, 3, 1)
    assert rbo_dissimilarity([1, 2, 3], [1, 2, 3]) == pytest.approx(0.0)
    assert rbo_dissimilarity([1, 2, 3], [3, 2, 1]) > 0
    assert bootstrap_mean_ci([1., 2., 3.], seed=42, draws=100)[0] <= 2 <= bootstrap_mean_ci([1., 2., 3.], seed=42, draws=100)[1]
