import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from ingest_major_exorcism import build_item, norm_text

def synthetic_source():
    parts = []
    for n in range(1, 13):
        parts.append(f'STEP {n}\nTitle {n}\nRubric {n}.')
        if n == 6:
            continue
        parts.append('LATIN\nDomnum nostrum Iesu Christum.\n\nLITURGICAL ENGLISH TRANSLATION\nOur Lord Jesus Christ.')
    return '\n\n'.join(parts)

def test_build_item_twelve_steps_and_rubric_only_step6():
    item = build_item(synthetic_source())
    assert item['slug'] == 'rite-major-exorcism'
    steps = [s for s in item['sections'] if s['titleEn'].startswith('Step ')]
    assert len(steps) == 12
    step6 = steps[5]
    assert step6['lines'] == {'en': [], 'la': []}
    assert step6['rubricEn']
    for section in item['sections']:
        assert len(section['lines']['en']) == len(section['lines']['la'])
        if section.get('rubricEn'):
            assert section['rubricEn'] not in ' '.join(section['lines']['en'])

def test_normalisation_keeps_sourced_forms():
    assert norm_text('Jesu Domnum adiutorio eius Reppelle', 'la') == 'Iesu Domnum adiutorio eius Reppelle'
    assert norm_text('O Jesu', 'en') == 'O Jesus'
