import sys
import json
import re
import unittest
from copy import deepcopy
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from ingest_major_exorcism import (
    align_item, build_item, combine_litany_rows, norm_text,
)

def words(lines):
    return re.findall(r"[\w’'-]+", " ".join(lines).casefold())

def synthetic_source():
    parts = []
    for n in range(1, 13):
        parts.append(f'STEP {n}\nTitle {n}\nRubric {n}.')
        if n == 6:
            continue
        parts.append('LATIN\nDomnum nostrum Iesu Christum.\n\nLITURGICAL ENGLISH TRANSLATION\nOur Lord Jesus Christ.')
    return '\n\n'.join(parts)

class MajorExorcismIngestTest(unittest.TestCase):
    def test_build_item_twelve_steps_and_rubric_only_step6(self):
        item = build_item(synthetic_source())
        self.assertEqual(item['slug'], 'rite-major-exorcism')
        steps = [s for s in item['sections'] if s['titleEn'].startswith('Step ')]
        self.assertEqual(len(steps), 12)
        step6 = steps[5]
        self.assertEqual(step6['lines'], {'en': [], 'la': []})
        self.assertTrue(step6['rubricEn'])
        for section in item['sections']:
            self.assertEqual(len(section['lines']['en']), len(section['lines']['la']))
            if section.get('rubricEn'):
                self.assertNotIn(section['rubricEn'], ' '.join(section['lines']['en']))

    def test_normalisation_keeps_sourced_forms(self):
        self.assertEqual(norm_text('Jesu Domnum adiutorio eius Reppelle', 'la'),
                         'Iesu Domnum adiutorio eius Reppelle')
        self.assertEqual(norm_text('O Jesu', 'en'), 'O Jesus')

    def test_sub_tuum_splits_final_amen_without_changing_words(self):
        item = {'sections': [{
            'titleEn': 'Sub tuum praesidium',
            'lines': {
                'en': ['We fly to thy patronage, O holy Mother of God; despise not our petitions in our necessities, but deliver us always from all dangers, O glorious and blessed Virgin. Amen.'],
                'la': ['Sub tuum praesidium confugimus, Sancta Dei Genetrix. Nostras deprecationes ne despicias in necessitatibus nostris, sed a periculis cunctis libera nos semper, Virgo gloriosa et benedicta. Amen.'],
            },
        }]}
        before = {
            lang: words(item['sections'][0]['lines'][lang])
            for lang in ('en', 'la')
        }
        align_item(item)
        lines = item['sections'][0]['lines']
        self.assertEqual(lines['en'][-1], 'Amen.')
        self.assertEqual(lines['la'][-1], 'Amen.')
        self.assertEqual(len(lines['en']), len(lines['la']))
        for lang in ('en', 'la'):
            self.assertEqual(words(lines[lang]), before[lang])

    def test_litany_combines_calls_and_keeps_standalone_response(self):
        self.assertEqual(combine_litany_rows(['Invocation,', 'response.', 'Kyrie, eleison.']),
                         ['Invocation, response.', 'Kyrie, eleison.'])
        pack = json.loads(Path('public/data/treasury/treasury-pack.json').read_text())
        item = next(i for i in pack['items'] if i['slug'] == 'rite-major-exorcism')
        litany = next(s for s in item['sections'] if s['titleEn'].startswith('Step 3 ·'))
        self.assertEqual(len(litany['lines']['en']), 121)
        self.assertEqual(len(litany['lines']['la']), 121)
        self.assertEqual(litany['lines']['la'][-1], 'Kyrie, eleison.')

    def test_alignment_preserves_words_while_reflowing_blank_rows_and_gender_variants(self):
        item = {'sections': [
            {'titleEn': 'Narrative', 'lines': {
                'en': ['First sentence.', '', 'Third sentence.'],
                'la': ['Prima.', 'Secunda.', 'Tertia.'],
            }},
            {'titleEn': 'Intercessions', 'lines': {
                'en': ['A male phrase.', ''],
                'la': ['Vox masculina.', 'Secunda.'],
            }, 'variants': {
                'male': {'en': ['A male phrase.', ''], 'la': ['Vox masculina.', 'Secunda.']},
                'female': {'en': ['A female phrase.', ''], 'la': ['Vox feminina.', 'Secunda.']},
            }},
            {'titleEn': 'Step 3 · The Litany', 'lines': {
                'en': ['Invocation,', 'response.', 'Second call,', 'response.', 'Third call,', 'response.'],
                'la': ['Invocatio,', 'continuatio,', 'responsum.', 'Secunda,',
                       'continuatio,', 'responsum.', 'Tertia, responsum.'],
            }},
        ]}
        original = {
            (section['titleEn'], gender, lang): words(lines[lang])
            for section in item['sections']
            for gender, lines in section.get('variants', {'male': section['lines']}).items()
            for lang in ('en', 'la')
        }
        align_item(item)
        for section in item['sections']:
            for gender, lines in section.get('variants', {'male': section['lines']}).items():
                for lang in ('en', 'la'):
                    self.assertEqual(words(lines[lang]), original[(section['titleEn'], gender, lang)])
                    self.assertEqual(len(lines['en']), len(lines['la']))
                    self.assertTrue(all(line.strip() for line in lines['en'] + lines['la']))

    def test_alignment_preserves_each_language_word_sequence_and_is_idempotent(self):
        pack = json.loads(Path('public/data/treasury/treasury-pack.json').read_text())
        item = deepcopy(next(i for i in pack['items'] if i['slug'] == 'rite-major-exorcism'))
        original = {
            (section['titleEn'], gender, lang): words(lines[lang])
            for section in item['sections']
            for gender, lines in section.get('variants', {'male': section['lines']}).items()
            for lang in ('en', 'la')
        }
        align_item(item)
        once = deepcopy(item)
        align_item(item)
        self.assertEqual(item, once)
        for section in item['sections']:
            for gender, lines in section.get('variants', {'male': section['lines']}).items():
                for lang in ('en', 'la'):
                    self.assertEqual(words(lines[lang]), original[(section['titleEn'], gender, lang)])
                    self.assertEqual(len(lines['en']), len(lines['la']))
                    self.assertTrue(all(line.strip() and len(line) <= 450
                                        for line in lines['en'] + lines['la']))

if __name__ == '__main__':
    unittest.main()
