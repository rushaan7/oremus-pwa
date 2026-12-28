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

    def test_generated_pack_has_semantically_aligned_boundary_rows(self):
        pack = json.loads(Path('public/data/treasury/treasury-pack.json').read_text())
        item = next(i for i in pack['items'] if i['slug'] == 'rite-major-exorcism')
        cases = [
            ('Psalm 90', ['The praise', 'He that dwelleth', 'He shall say'],
             ['Laus cantici', 'Qui habitat', 'Dicet Domino'],
             ['He shall cry', 'I will fill him'],
             ['Clamabit ad me', 'Longitudine dierum']),
            ('Psalm 3 (', ['The psalm of David', 'Why, O Lord', 'Many say to my soul'],
             ['Psalmus David', 'Domine, quid multiplicati', 'multi dicunt animae'],
             ['For thou hast struck', 'Salvation is of the Lord'],
             ['Quoniam tu percussisti', 'Domini est salus']),
            ('Psalm 10 (', ['Unto the end', 'In the Lord I put my trust', 'For, lo, the wicked'],
             ['In finem', 'In Domino confido', 'Quoniam ecce peccatores'],
             ['He shall rain snares', 'For the Lord is just'],
             ['Pluet super peccatores', 'Quoniam iustus Dominus']),
            ('Psalm 12 (', ['Unto the end', 'How long, O Lord', 'How long shall I take'],
             ['In finem', 'Usquequo, Domine', 'Quamdiu ponam consilia'],
             ['But I have trusted', 'I will sing to the Lord'],
             ['ego autem in misericordia', 'Cantabo Domino']),
            ('Psalm 21 (', ['Unto the end', 'O God my God', 'O my God, I shall cry'],
             ['In finem', 'Deus, Deus meus', 'Deus meus, clamabo'],
             ['And to him my soul shall live', 'There shall be declared'],
             ['Et anima mea illi vivet', 'Annuntiabitur Domino']),
            ('Psalm 30 (', ['Unto the end', 'In thee, O Lord', 'Bow down thy ear'],
             ['In finem', 'In te, Domine', 'Inclina ad me'],
             ['O love the Lord', 'Do ye manfully'],
             ['Diligite Dominum', 'Viriliter agite']),
            ('Psalm 34 (', ['For David himself', 'Judge thou, O Lord', 'Take hold of arms'],
             ['Ipsi David', 'Iudica, Domine', 'Apprehende arma'],
             ['Let them rejoice', 'And my tongue'],
             ['Exsultent et laetentur', 'Et lingua mea']),
            ('Psalm 67 (', ['Unto the end', 'Let God arise', 'As smoke vanisheth'],
             ['In finem', 'Exsurgat Deus', 'Sicut deficit fumus'],
             ['God is wonderful', 'Blessed be God'],
             ['Mirabilis Deus', 'Benedictus Deus']),
            ('Psalm 53 (', ['Unto the end', 'Save me, O God', 'O God, hear my prayer'],
             ['In finem', 'Deus, in nomine tuo', 'Deus, exaudi orationem'],
             ['Glory be to the Father', 'As it was in the beginning'],
             ['Gloria Patri', 'Sicut erat in principio']),
        ]
        for title, en_start, la_start, en_end, la_end in cases:
            section = next(s for s in item['sections'] if title in s['titleEn'])
            expected_rows = {
                'Psalm 90': 17, 'Psalm 3 (': 9, 'Psalm 10 (': 9,
                'Psalm 12 (': 8, 'Psalm 21 (': 34, 'Psalm 30 (': 26,
                'Psalm 34 (': 29, 'Psalm 67 (': 37, 'Psalm 53 (': 10,
            }
            self.assertEqual(len(section['lines']['en']), expected_rows[title])
            self.assertEqual(
                [line.lower().startswith(prefix.lower()) for line, prefix in zip(section['lines']['en'][:3], en_start)],
                [True] * 3, section['titleEn'])
            self.assertEqual(
                [line.lower().startswith(prefix.lower()) for line, prefix in zip(section['lines']['la'][:3], la_start)],
                [True] * 3, section['titleEn'])
            self.assertEqual(
                [line.lower().startswith(prefix.lower()) for line, prefix in zip(section['lines']['en'][-2:], en_end)],
                [True] * 2, section['titleEn'])
            self.assertEqual(
                [line.lower().startswith(prefix.lower()) for line, prefix in zip(section['lines']['la'][-2:], la_end)],
                [True] * 2, section['titleEn'])

        creed = next(s for s in item['sections'] if s['titleEn'].startswith('Step 7 ·'))
        self.assertEqual(creed['lines']['en'][9].lower(),
                         'the forgiveness of sins, the resurrection of the body,')
        self.assertEqual(creed['lines']['la'][9].lower(),
                         'remissionem peccatorum, carnis resurrectionem,')
        self.assertEqual(creed['lines']['en'][10].lower(), 'and life everlasting. amen.')
        self.assertEqual(creed['lines']['la'][10].lower(), 'vitam aeternam. amen.')
        benedictus = next(s for s in item['sections'] if 'Benedictus' in s['titleEn'])
        self.assertIn('from the beginning', benedictus['lines']['en'][0].lower())
        self.assertTrue(benedictus['lines']['en'][1].lower().startswith('salvation from our enemies'))
        for section in item['sections']:
            if 'John 1:' in section['titleEn'] or 'Alternative ' in section['titleEn']:
                en_numbers = [re.match(r'\d+[a-z]?', line, re.I).group().lower()
                              for line in section['lines']['en']]
                la_numbers = [re.match(r'\d+[a-z]?', line, re.I).group().lower()
                              for line in section['lines']['la']]
                self.assertEqual(en_numbers, la_numbers, section['titleEn'])

        psalm90 = next(s for s in item['sections'] if 'Psalm 90' in s['titleEn'])
        self.assertTrue(psalm90['lines']['en'][0].startswith('The praise of a canticle'))
        self.assertTrue(psalm90['lines']['la'][0].startswith('Laus cantici David.'))
        self.assertTrue(psalm90['lines']['en'][1].startswith('He that dwelleth'))
        psalm67 = next(s for s in item['sections'] if 'Psalm 67' in s['titleEn'])
        self.assertTrue(psalm67['lines']['en'][1].startswith('Let God arise'))
        self.assertTrue(psalm67['lines']['la'][1].startswith('Exsurgat Deus'))
        self.assertTrue(psalm67['lines']['en'][4].endswith('at his presence,'))
        self.assertTrue(psalm67['lines']['la'][4].endswith('Turbabuntur a facie eius,'))
        self.assertTrue(psalm67['lines']['en'][5].startswith('Who is the father of orphans'))
        self.assertTrue(psalm67['lines']['la'][5].startswith('patris orphanorum'))
        self.assertEqual(psalm67['lines']['en'][-1], 'Blessed be God.')
        self.assertEqual(psalm67['lines']['la'][-1], 'Benedictus Deus!')
        psalm34 = next(s for s in item['sections'] if 'Psalm 34' in s['titleEn'])
        self.assertEqual(psalm34['lines']['en'][0], 'For David himself.')
        self.assertEqual(psalm34['lines']['la'][0], 'Ipsi David.')
        psalm53 = next(s for s in item['sections'] if 'Psalm 53' in s['titleEn'])
        self.assertTrue(psalm53['lines']['en'][1].startswith('Save me, O God'))
        self.assertTrue(psalm53['lines']['la'][1].startswith('Deus, in nomine tuo'))
        self.assertTrue(psalm53['lines']['en'][-2].startswith('Glory be to the Father'))
        self.assertTrue(psalm53['lines']['la'][-2].startswith('Gloria Patri'))
        psalm12 = next(s for s in item['sections'] if 'Psalm 12' in s['titleEn'])
        self.assertTrue(psalm12['lines']['en'][4].startswith('Consider, and hear me'))
        self.assertTrue(psalm12['lines']['la'][4].startswith('Respice, et exaudi me'))
        self.assertTrue(psalm12['lines']['en'][5].startswith('Lest at any time my enemy say'))
        self.assertTrue(psalm12['lines']['la'][5].startswith('nequando dicat inimicus'))
        psalm21 = next(s for s in item['sections'] if 'Psalm 21' in s['titleEn'])
        self.assertTrue(psalm21['lines']['en'][19].startswith('They have numbered all my bones'))
        self.assertTrue(psalm21['lines']['la'][19].startswith('Dinumeraverunt omnia ossa mea'))
        self.assertTrue(psalm21['lines']['en'][20].startswith('They parted my garments'))
        self.assertTrue(psalm21['lines']['la'][20].startswith('Diviserunt sibi vestimenta mea'))

        antiphon = next(s for s in item['sections'] if s['titleEn'] == 'Antiphon')
        self.assertIn('neither take thou vengeance', antiphon['lines']['en'][0].lower())
        self.assertIn('neque vindictam sumas', antiphon['lines']['la'][0].lower())
        preces = next(s for s in item['sections'] if s['titleEn'] == 'Intercessions')
        self.assertEqual(len(preces['lines']['en']), 6)
        self.assertTrue(all('V.' in line and 'R.' in line for line in preces['lines']['en']))
        formula = next(s for s in item['sections'] if s['titleEn'] == 'Exorcism Formula III')
        self.assertIn('who walked upon the asp', formula['lines']['en'][0].lower())
        self.assertIn('qui ambulavit super aspidem', formula['lines']['la'][0].lower())
        self.assertEqual(formula['lines']['en'][-3], 'R. Amen.')
        self.assertEqual(formula['lines']['la'][-3], 'R. Amen.')
        self.assertTrue(formula['lines']['en'][3].endswith('those standing around):'))
        self.assertTrue(formula['lines']['la'][3].endswith('super circumstantes):'))
        self.assertTrue(formula['lines']['en'][4].startswith('tremble, and flee'))
        self.assertTrue(formula['lines']['la'][4].startswith('contremisce, et effuge'))
        prayer1 = next(s for s in item['sections'] if s['titleEn'] == 'Prayer I')
        self.assertTrue(prayer1['lines']['en'][1].endswith('unclean spirit,'))
        self.assertTrue(prayer1['lines']['la'][1].endswith('spiritus appetitur,'))
        self.assertTrue(prayer1['lines']['en'][2].startswith('whom the old adversary'))
        self.assertTrue(prayer1['lines']['la'][2].startswith('quem vetus adversarius'))
        step10 = next(s for s in item['sections'] if s['titleEn'].startswith('Step 10 ·'))
        self.assertTrue(step10['lines']['en'][0].endswith('this servant of God:'))
        self.assertTrue(step10['lines']['la'][0].endswith('famulum obsidentibus:'))
        self.assertTrue(step10['lines']['en'][1].endswith('Jesus Christ,'))
        self.assertTrue(step10['lines']['la'][1].endswith('Iesu Christi,'))
        preparatory = next(s for s in item['sections'] if s['titleEn'] == 'Preparatory Prayer')
        self.assertEqual(preparatory['lines']['en'][0], 'Let us pray.')
        self.assertEqual(preparatory['lines']['la'][0], 'Oremus.')
        self.assertEqual(preparatory['lines']['en'][-1], 'R. Amen.')
        self.assertEqual(preparatory['lines']['la'][-1], 'R. Amen.')
        prayer2 = next(s for s in item['sections'] if s['titleEn'] == 'Prayer II')
        self.assertEqual(prayer2['lines']['en'][-2], 'Through Christ our Lord.')
        self.assertEqual(prayer2['lines']['la'][-2], 'Per Christum Dominum nostrum.')
        self.assertEqual(prayer2['lines']['en'][-1], 'R. Amen.')
        prayer3 = next(s for s in item['sections'] if s['titleEn'] == 'Prayer III')
        self.assertEqual(prayer3['lines']['en'][0], 'Let us pray.')
        self.assertEqual(prayer3['lines']['la'][0], 'Oremus.')
        self.assertEqual(prayer3['lines']['en'][-1], 'R. Amen.')
        self.assertEqual(prayer3['lines']['la'][-1], 'R. Amen.')
        formula1 = next(s for s in item['sections'] if s['titleEn'] == 'Exorcism Formula I')
        self.assertEqual(formula1['lines']['en'][-3], 'R. Amen.')
        self.assertEqual(formula1['lines']['la'][-3], 'R. Amen.')
        formula2 = next(s for s in item['sections'] if s['titleEn'] == 'Exorcism Formula II')
        self.assertTrue(formula2['lines']['en'][0].endswith('the Maker of the world,'))
        self.assertTrue(formula2['lines']['la'][0].endswith('per factorem mundi,'))
        self.assertEqual(len(formula2['lines']['en']), 23)
        self.assertTrue(formula2['lines']['en'][-3].startswith('You are guilty before almighty God'))
        self.assertTrue(formula2['lines']['la'][-3].startswith('Reus es omnipotenti Deo'))
        self.assertTrue(formula2['lines']['en'][-2].startswith('You are guilty before his Son'))
        self.assertTrue(formula2['lines']['la'][-2].startswith('Reus es Filio eius'))
        self.assertTrue(formula2['lines']['en'][-1].startswith('You are guilty before the human race'))
        self.assertTrue(formula2['lines']['la'][-1].startswith('Reus es humano generi'))
        magnificat = next(s for s in item['sections'] if 'Magnificat' in s['titleEn'])
        self.assertTrue(magnificat['lines']['en'][1].startswith('Because he hath regarded'))
        self.assertTrue(magnificat['lines']['la'][1].startswith('Quia respexit'))
        self.assertTrue(magnificat['lines']['en'][8].startswith('As he spoke to our fathers'))
        self.assertTrue(magnificat['lines']['la'][8].startswith('Sicut locutus est'))
        self.assertTrue(magnificat['lines']['en'][9].startswith('Glory be to the Father'))
        self.assertTrue(magnificat['lines']['la'][9].startswith('Gloria Patri'))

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
