#!/usr/bin/env python3
"""Ingest the Rite of Major Exorcism source text into the treasury pack.

Text/UI only (PR6a): this writes one treasury item with bilingual sections,
muted rubrics (kept out of the speakable lines) and collapsible optional
psalms / gospel alternatives / canticle. It does not touch MP3s, TTS
manifests, the G2P lexicon or sanitize rules.

Usage: python3 scripts/ingest_major_exorcism.py [source.txt] [pack.json]
If source.txt is absent, re-align the existing rite in pack.json instead.
"""
import json, re, sys
from pathlib import Path

SLUG = "rite-major-exorcism"
HEADING_RE = re.compile(
    r"^(PSALM \d+|PSALMUS \d+ .*|ALTERNATIVE \d+( · .*)?|SIGNUM CRUCIS|ASPERSIO .*|ANTIPHONA|PRECES|ORATIO PRAEPARATORIA|"
    r"EXORCISMUS [IV]+|ORATIO [IV]+|PRAECIPIO TIBI|CANTICUM [A-Z]+|"
    r"MAGNIFICAT|BENEDICTUS|GLORIA PATRI|SANCTE MICHAEL ARCHANGELE|"
    r"AVE MARIA|SUB TUUM PRAESIDIUM|PATER NOSTER|CREDO|ASPERSION .*|"
    r"PROFESSION OF FAITH|PRESENTATION OF THE CROSS|BLESSING .*|"
    r"IOANNES [0-9:.-–]+|MATTHAEUS [0-9:.-–]+|MARCUS [0-9:.-–]+|LUCAS [0-9:.-–]+)$")
REF_EN = {"IOANNES": "John", "MATTHAEUS": "Matthew", "MARCUS": "Mark", "LUCAS": "Luke"}

def norm_space(s):
    return re.sub(r"[ \t]+", " ", s).strip()

def norm_text(s, lang):
    s = norm_space(s)
    if lang == "la":  # Latin normalised to Iesus / Iesu / Iesum
        s = re.sub(r"\bJesus\b", "Iesus", s)
        s = re.sub(r"\bJesu\b", "Iesu", s)
        s = re.sub(r"\bJesum\b", "Iesum", s)
        s = re.sub(r"\bRep{2}elle\b", "Repelle", s)
    else:  # English normalised to Jesus
        s = re.sub(r"\bJesu\b", "Jesus", s)
        s = re.sub(r"\bIesus\b", "Jesus", s)
        s = re.sub(r"\bIesu\b", "Jesus", s)
    # Domnum, adiutorio and eius are kept exactly as sourced; Repelle is corrected to single p.
    return s

def clean_lines(text):
    lines = text.splitlines()
    start = next(i for i, l in enumerate(lines) if l.strip() == "STEP 1")
    out = []
    for l in lines[start:]:
        if "THE RITE OF MAJOR EXORCISM" in l:
            continue
        if re.fullmatch(r"\s*\d{1,2}\s*", l):
            continue
        out.append(l.rstrip())
    return out

def split_tail_heading(block_lines):
    """Headings for the next pair sit at the tail of an English block."""
    lines = [l.strip() for l in block_lines]
    while lines and not lines[-1]:
        lines.pop()
    # scan the last up-to-4 non-empty lines for a heading start
    idx = [i for i, l in enumerate(lines) if l]
    for pos in range(max(0, len(idx) - 4), len(idx)):
        i = idx[pos]
        if HEADING_RE.match(norm_space(lines[i])):
            # a heading must follow a sentence end / Amen, not mid-text
            prev = lines[idx[pos - 1]] if pos > 0 else ""
            if pos == 0 or prev in ("or", "Or") or prev.endswith((".", "Amen.", ":", "”", '"')):
                return lines[:i], [norm_space(x) for x in lines[i:] if x.strip()]
    return lines, []

def parse(text):
    steps = []
    step = None; pre = []; cur = None; buf = []; pending_pre = []
    def flush_block():
        nonlocal buf, pending_pre
        if cur and step is not None:
            if cur == "en":
                body, tail = split_tail_heading(buf)
                step["pairs"][-1]["en"] = body
                pending_pre = tail
            else:
                step["pairs"].append({"pre": list(pre), "la": list(buf), "en": []})
        buf = []
    for line in clean_lines(text):
        s = line.strip()
        if re.fullmatch(r"STEP \d+", s):
            flush_block()
            step = {"n": int(s.split()[1]), "pre": [], "pairs": []}
            steps.append(step); pre = []; cur = None; pending_pre = []
            continue
        if s in ("LATIN", "LITURGICAL ENGLISH TRANSLATION"):
            flush_block()
            if s == "LATIN":
                pre = pending_pre if pending_pre else (pre if not step["pairs"] else [])
                pending_pre = []
                cur = "la"
            else:
                cur = "en"
            continue
        if cur:
            buf.append(line)
        elif s:
            pre.append(norm_space(s))
            if step is not None and not step["pairs"]:
                step["pre"] = list(pre)
    flush_block()
    return steps

def paras(block):
    text = "\n".join(block).strip()
    return [norm_space(p.replace("\n", " ")) for p in re.split(r"\n\s*\n", text) if p.strip()]

def lines_of(block):
    return [norm_space(l) for l in block if l.strip()]

def split_rows(text, count):
    """Split existing text at balanced word boundaries, preferring punctuation."""
    words = norm_space(text).split()
    if not count:
        return []
    if len(words) < count:
        raise ValueError(f"cannot split {len(words)} words into {count} rows")
    rows = []
    start = 0
    remaining_chars = sum(map(len, words)) + len(words) - 1
    for row_index in range(count - 1):
        remaining_rows = count - row_index
        latest = len(words) - (remaining_rows - 1)
        target = remaining_chars / remaining_rows
        candidates = []
        chars = 0
        for end in range(start + 1, latest + 1):
            chars += len(words[end - 1]) + (1 if end > start + 1 else 0)
            last = words[end - 1]
            punctuation_cost = (
                0 if re.search(r"[.!?]$", last) else
                10 if re.search(r"[;:]$", last) else
                25 if last.endswith(",") else 60
            )
            if chars <= 450:
                candidates.append((abs(chars - target) + punctuation_cost, end, chars))
        if not candidates:
            raise ValueError("unable to split text into rows of at most 450 characters")
        _, end, used = min(candidates)
        rows.append(" ".join(words[start:end]))
        start = end
        remaining_chars -= used + 1
    rows.append(" ".join(words[start:]))
    if any(len(row) > 450 for row in rows):
        raise ValueError("reflow produced a row longer than 450 characters")
    return rows

def combine_litany_rows(lines):
    """Combine complete litany sentences, including source-wrapped clauses."""
    source = [norm_space(line) for line in lines if line and line.strip()]
    rows = []
    pending = []
    for line in source:
        pending.append(line)
        if re.search(r"[.!?][”\"]?$", line):
            rows.append(" ".join(pending))
            pending = []
    if pending:
        rows.append(" ".join(pending))
    return rows

def split_at_markers(text, markers):
    rows = []
    start = 0
    for marker in markers:
        match = re.search(marker, text[start:], flags=re.IGNORECASE)
        if not match:
            raise ValueError(f"missing alignment boundary {marker!r}")
        end = start + match.end()
        rows.append(norm_space(text[start:end]))
        start = end
    remainder = norm_space(text[start:])
    if remainder:
        rows.append(remainder)
    return rows

def split_before_final_amen(text):
    match = re.fullmatch(r"(.*\.)\s+(Amen\.)", norm_space(text), re.IGNORECASE)
    if not match:
        return [norm_space(text)]
    return [match.group(1), match.group(2)]

def semantic_reflow(text, count, prefix_markers=(), suffix_markers=()):
    """Keep explicit semantic boundaries and reflow only the intervening text."""
    stream = norm_space(text if isinstance(text, str) else " ".join(text))
    prefix = []
    start = 0
    for marker in prefix_markers:
        match = re.search(marker, stream[start:], re.IGNORECASE)
        if not match:
            raise ValueError(f"missing semantic boundary {marker!r}")
        end = start + match.end()
        prefix.append(norm_space(stream[start:end]))
        start = end
    middle_start = start
    suffix_positions = []
    for marker in suffix_markers:
        match = re.search(marker, stream[start:], re.IGNORECASE)
        if not match:
            raise ValueError(f"missing final semantic boundary {marker!r}")
        position = start + match.start()
        suffix_positions.append(position)
        start += match.end()
    if count < len(prefix) + len(suffix_positions):
        raise ValueError("semantic boundaries exceed target row count")
    middle_end = suffix_positions[0] if suffix_positions else len(stream)
    middle = norm_space(stream[middle_start:middle_end])
    middle_count = count - len(prefix) - len(suffix_positions)
    if not middle_count and middle:
        raise ValueError("semantic boundaries leave unassigned text")
    rows = split_rows(middle, middle_count) if middle_count else []
    suffix = []
    positions = suffix_positions + [len(stream)]
    for index, position in enumerate(suffix_positions):
        suffix.append(norm_space(stream[position:positions[index + 1]]))
    return prefix + rows + suffix

def has_markers(text, markers):
    return all(re.search(marker, text, re.IGNORECASE) for marker in markers)

def split_punctuation_rows(text, reference_rows):
    pieces = [
        norm_space(piece) for piece in re.findall(r".+?(?:[.!?;:]|$)", norm_space(text))
        if piece.strip()
    ]
    count = len(reference_rows)
    if len(pieces) < count:
        raise ValueError(f"cannot align {len(pieces)} punctuation units to {count} verses")
    en_length = sum(len(piece) for piece in pieces) + len(pieces) - 1
    la_length = sum(len(row) for row in reference_rows)
    ratio = en_length / la_length
    lengths = [len(piece) for piece in pieces]
    prefix_lengths = [0]
    for length in lengths:
        prefix_lengths.append(prefix_lengths[-1] + length + 1)
    previous = {(0, 0): 0.0}
    parents = {}
    for row_index in range(count):
        current = {}
        remaining_rows = count - row_index - 1
        target = len(reference_rows[row_index]) * ratio
        for start in range(row_index, len(pieces) - remaining_rows):
            base = previous.get((row_index, start))
            if base is None:
                continue
            latest = len(pieces) - remaining_rows
            for end in range(start + 1, latest + 1):
                length = prefix_lengths[end] - prefix_lengths[start] - 1
                if length > 450:
                    break
                cost = ((length - target) / max(target, 50)) ** 2
                punctuation = pieces[end - 1][-1]
                cost += {".": 0, "?": 0, "!": 0, ":": 0.05, ";": 0.05}.get(punctuation, 0.1)
                key = (row_index + 1, end)
                candidate = base + cost
                if candidate < current.get(key, float("inf")):
                    current[key] = candidate
                    parents[key] = (row_index, start)
        previous = current
    key = (count, len(pieces))
    if key not in previous:
        raise ValueError("unable to align punctuation units to Latin verses")
    rows = []
    while key[0]:
        row_index, end = key
        prior = parents[key]
        start = prior[1]
        rows.append(" ".join(pieces[start:end]))
        key = prior
    rows.reverse()
    return rows

def split_numbered_verses(lines, verse_numbers):
    stream = norm_space(" ".join(lines))
    rows = []
    start = 0
    for number in verse_numbers:
        marker = re.escape(number) + r"\s+(?=[A-Za-zÀ-Þ])"
        match = re.search(marker, stream[start:], re.IGNORECASE)
        if not match:
            raise ValueError(f"missing numbered verse {number!r}")
        position = start + match.start()
        rows.append(position)
        start = position + match.end() - match.start()
    result = [
        norm_space(stream[position:(rows[index + 1] if index + 1 < len(rows) else len(stream))])
        for index, position in enumerate(rows)
    ]
    if any(not row for row in result):
        raise ValueError("numbered verse alignment produced an empty row")
    return result

def split_versicle_responses(lines):
    stream = norm_space(" ".join(lines))
    starts = [match.start() for match in re.finditer(r"(?<![A-Za-z])V\.\s+", stream)]
    if not starts or starts[0] != 0:
        return lines
    return [
        norm_space(stream[position:(starts[index + 1] if index + 1 < len(starts) else len(stream))])
        for index, position in enumerate(starts)
    ]

PSALM_LAYOUTS = {
    90: (
        (r"The praise of a canticle for David\.", r"God of heaven\."),
        (r"Laus cantici David\.", r"commorabitur\."),
        (r"He shall cry to me", r"I will fill him"),
        (r"Clamabit ad me", r"Longitudine dierum"),
    ),
    3: (
        (r"Absalom\.", r"rise up against me\."),
        (r"filii sui\.", r"adversum me;"),
        (r"For thou hast struck", r"Salvation is of the Lord"),
        (r"Quoniam tu percussisti", r"Domini est salus"),
    ),
    10: (
        (r"A psalm for David\.", r"like a sparrow\?"),
        (r"Psalmus David\.", r"sicut passer\?"),
        (r"For the Lord is just",),
        (r"Quoniam iustus Dominus",),
    ),
    12: (
        (r"a psalm for David\.", r"turn away thy face from me\?"),
        (r"Psalmus David\.", r"faciem tuam a me\?"),
        (r"But I have trusted in thy mercy", r"I will sing to the Lord"),
        (r"ego autem in misericordia tua speravi", r"Cantabo Domino"),
    ),
    21: (
        (r"a psalm for David\.", r"words of my sins\."),
        (r"Psalmus David\.", r"verba delictorum meorum\."),
        (r"And to him my soul shall live", r"There shall be declared"),
        (r"Et anima mea illi vivet", r"Annuntiabitur Domino generatio ventura"),
    ),
    30: (
        (r"in an ecstasy\.", r"deliver me in thy justice\."),
        (r"pro extasi\.", r"in iustitia tua libera me\."),
        (r"O love the Lord", r"Do ye manfully"),
        (r"Diligite Dominum", r"Viriliter agite"),
    ),
    34: (
        (r"For David himself\.", r"fight against me\.", r"rise up to help me\."),
        (r"Ipsi David\.", r"expugna impugnantes me\.", r"adiutorium mihi\."),
        (r"Let them rejoice and be glad", r"And my tongue shall meditate"),
        (r"Exsultent et laetentur", r"Et lingua mea meditabitur"),
    ),
    67: (
        (r"for David himself\.", r"before his face\.", r"at the presence of God\.",
         r"with gladness\.", r"at his presence,"),
        (r"ipsi David\.", r"a facie eius\."),
        (r"God is wonderful in his saints", r"Blessed be God\."),
        (r"Mirabilis Deus in sanctis suis", r"Benedictus Deus!"),
    ),
    53: (
        (r"Is not David hidden with us\?", r"in thy strength\.", r"words of my mouth\."),
        (r"apud nos\?", r"iudica me\.", r"verba oris mei\."),
        (r"Glory be to the Father", r"As it was in the beginning"),
        (r"Gloria Patri", r"Sicut erat in principio"),
    ),
}

def align_psalm(section, en, la):
    match = re.search(r"\bPsalm\s+(\d+)\b", section["titleEn"])
    if not match or int(match.group(1)) not in PSALM_LAYOUTS:
        return None
    number = int(match.group(1))
    en_prefix, _, en_suffix, _ = PSALM_LAYOUTS[number]
    if number == 34 and la and not re.fullmatch(r"Ipsi David\.", la[0], re.IGNORECASE):
        match = re.match(r"(Ipsi David\.)\s*(.+)", la[0], re.IGNORECASE)
        if not match:
            raise ValueError("Psalm 34 is missing its Ipsi David superscription")
        la = [match.group(1), match.group(2)] + la[1:]
    if number == 12:
        en_prefix = (
            r"a psalm for David\.",
            r"turn away thy face from me\?",
            r"sorrow in my heart all the day\?",
            r"enemy be exalted over me\?",
            r"sleep in death:",
            r"when I am moved:",
        )
        en_suffix = ()
    elif number == 21:
        en_prefix = (
            r"a psalm for David\.",
            r"words of my sins\.",
            r"folly in me\.",
            r"the praise of Israel\.",
            r"thou hast delivered them\.",
            r"were not confounded\.",
            r"outcast of the people\.",
            r"wagged the head\.",
            r"seeing he delighteth in him\.",
            r"breasts of my mother\.",
            r"thou art my God,",
            r"none to help me\.",
            r"fat bulls have besieged me\.",
            r"lion ravening and roaring\.",
            r"all my bones are scattered\.",
            r"midst of my bowels\.",
            r"dust of death\.",
            r"council of the malignant hath besieged me\.",
            r"They have dug my hands and feet\.",
            r"They have looked and stared upon me\.",
            r"upon my vesture they cast lots\.",
            r"look towards my defence\.",
            r"my only one from the hand of the dog\.",
            r"horns of the unicorns\.",
            r"in the midst of the church will I praise thee\.",
            r"glorify him\.",
            r"when I cried to him he heard me\.",
            r"in the sight of them that fear him\.",
            r"their hearts shall live for ever and ever\.",
            r"adore in his sight\.",
            r"dominion over the nations\.",
            r"shall fall before him\.",
            r"and my seed shall serve him\.",
        )
        en_suffix = ()
    stream = norm_space(" ".join(en))
    prefix = []
    start = 0
    for marker in en_prefix:
        match = re.search(marker, stream[start:], re.IGNORECASE)
        if not match:
            raise ValueError(f"missing Psalm {number} English verse boundary {marker!r}")
        end = start + match.end()
        prefix.append(norm_space(stream[start:end]))
        start = end
    suffix_positions = []
    suffix_cursor = start
    for marker in en_suffix:
        match = re.search(marker, stream[suffix_cursor:], re.IGNORECASE)
        if not match:
            raise ValueError(f"missing Psalm {number} final English verse {marker!r}")
        suffix_positions.append(suffix_cursor + match.start())
        suffix_cursor += match.end()
    middle_end = suffix_positions[0] if suffix_positions else len(stream)
    middle = norm_space(stream[start:middle_end])
    middle_rows = len(la) - len(prefix) - len(suffix_positions)
    reference_rows = la[len(prefix):len(la) - len(suffix_positions) if suffix_positions else len(la)]
    if middle_rows:
        en_middle = split_punctuation_rows(middle, reference_rows)
    else:
        if middle:
            raise ValueError(f"Psalm {number} has unassigned English text")
        en_middle = []
    suffix = []
    positions = suffix_positions + [len(stream)]
    for index, position in enumerate(suffix_positions):
        suffix.append(norm_space(stream[position:positions[index + 1]]))
    return prefix + en_middle + suffix, la

def align_item(item):
    for section in item["sections"]:
        variants = section.get("variants")
        line_sets = variants.values() if variants else (section["lines"],)
        for lines in line_sets:
            en = [norm_space(line) for line in lines["en"] if line and line.strip()]
            la = [norm_space(line) for line in lines["la"] if line and line.strip()]
            la = [re.sub(r"\bRep{2}elle\b", "Repelle", line) for line in la]
            if section["titleEn"].startswith("Step 3 · The Litany"):
                en_groups = combine_litany_rows(en)
                la_groups = combine_litany_rows(la)
                if len(la_groups) != len(en_groups):
                    raise ValueError(
                        f"litany groups differ unexpectedly: EN {len(en_groups)}, LA {len(la_groups)}"
                    )
                en = en_groups
                la = la_groups
            elif "Psalm " in section["titleEn"] and align_psalm(section, en, la):
                en, la = align_psalm(section, en, la)
            elif section["titleEn"] == "Antiphon":
                en = semantic_reflow(" ".join(en), 3, (
                    r"neither take thou vengeance of our sins\.",
                    r"Our Father \(said silently up to\) V\.",
                ))
                la = semantic_reflow(" ".join(la), 3, (
                    r"neque vindictam sumas de peccatis nostris\.",
                    r"Pater noster secreto usque ad",
                ))
            elif section["titleEn"].startswith("Step 7 · Profession of Faith"):
                en = semantic_reflow(" ".join(en), len(la), suffix_markers=(
                    r"the holy catholic Church",
                    r"the forgiveness of sins",
                    r"and life everlasting\.",
                ))
                la = semantic_reflow(" ".join(la), len(la), suffix_markers=(
                    r"sanctam Ecclesiam catholicam",
                    r"remissionem peccatorum",
                    r"vitam aeternam\.",
                ))
            elif "Benedictus" in section["titleEn"]:
                en = semantic_reflow(" ".join(en), 6, (
                    r"from the beginning:",
                    r"all our days\.",
                    r"unto the remission of their sins:",
                    r"to direct our feet into the way of peace\.",
                ), (
                    r"Glory be to the Father",
                    r"As it was in the beginning",
                ))
                la = semantic_reflow(" ".join(la), 6, (
                    r"prophetarum eius;",
                    r"omnibus diebus nostris\.",
                    r"salutis plebi eius",
                    r"viam pacis\.",
                ), (
                    r"Gloria Patri",
                    r"Sicut erat in principio",
                ))
            elif (
                section["titleEn"] == "Intercessions" and
                has_markers(" ".join(en), (r"V\.", r"R\.")) and
                has_markers(" ".join(la), (r"V\.", r"R\."))
            ):
                en = split_versicle_responses(en)
                la = split_versicle_responses(la)
            elif section["titleEn"].startswith("Exorcism Formula III"):
                en = semantic_reflow(" ".join(en), len(la), (
                    r"who walked upon the asp",
                    r"who trampled the lion and the dragon,",
                    r"that you depart from this (?:man|woman) \(?make the sign of the cross on the forehead\),",
                    r"depart from the Church of God \(make the sign of the cross over those standing around\):",
                    r"at the invocation of the name of that Lord, whom hell fears:",
                    r"are subject:",
                    r"Lord God of Sabaoth\.",
                    r"who was born of the Virgin commands you\.",
                    r"to go out from the (?:man|woman):",
                    r"into a herd of swine\.",
                    r"whom he himself fashioned\.",
                    r"kick against the goad\.",
                    r"because you despise not men,",
                    r"and the world by fire\.",
                ), (
                    r"R\. Amen\.",
                    r"V\. O Lord, hear my prayer\.",
                    r"V\. The Lord be with you\.",
                ))
                la = semantic_reflow(" ".join(la), len(la), (
                    r"qui ambulavit super aspidem",
                    r"qui conculcavit leonem et draconem,",
                    r"ut discedas ab h(?:oc homine|ac muliere) \(?fiat signum crucis in fronte\),",
                    r"discedas ab Ecclesia Dei \(fiat signum crucis super circumstantes\):",
                    r"invocato nomine Domini illius, quem inferi tremunt:",
                    r"et Dominationes subiectae sunt:",
                    r"Dominus Deus Sabaoth\.",
                    r"Imperat tibi natus ex Virgine\.",
                    r"exire praecepit ab (?:homine|muliere):",
                    r"porcorum gregem ingredi praesumebas\.",
                    r"qu(?:em|am) ipse plasmavit\.",
                    r"contra stimulum calcitrare\.",
                    r"quia non homines contemnis,",
                    r"et saeculum per ignem\.",
                ), (
                    r"R\. Amen\.",
                    r"V\. Domine, exaudi orationem meam\.",
                    r"V\. Dominus vobiscum\.",
                ))
            elif (
                section["titleEn"].startswith("Step 10 ·") and
                has_markers(" ".join(en), (
                    r"this (?:servant|handmaid) of God:",
                    r"Ascension of our Lord Jesus Christ,",
                    r"to judgment,",
                    r"with some sign;",
                    r"in all things;",
                )) and
                has_markers(" ".join(la), (
                    r"obsidentibus:",
                    r"Ascensionis Domini nostri Iesu Christi,",
                    r"ad iudicium,",
                    r"cum aliquo signo:",
                    r"obedias:",
                ))
            ):
                en = semantic_reflow(" ".join(en), 6, (
                    r"this (?:servant|handmaid) of God:",
                    r"Ascension of our Lord Jesus Christ,",
                    r"to judgment,",
                    r"with some sign;",
                    r"in all things;",
                ))
                la = semantic_reflow(" ".join(la), 6, (
                    r"obsidentibus:",
                    r"Ascensionis Domini nostri Iesu Christi,",
                    r"ad iudicium,",
                    r"cum aliquo signo:",
                    r"obedias:",
                ))
            elif section["titleEn"] == "Exorcism Formula I":
                en = semantic_reflow(" ".join(en), len(la), (
                    r"every phantasm,",
                    r"from this creature of God\.",
                ), (
                    r"R\. Amen\.",
                    r"V\. O Lord, hear my prayer\.",
                    r"V\. The Lord be with you\.",
                ))
                la = semantic_reflow(" ".join(la), len(la), (
                    r"omne phantasma,",
                    r"ab hoc plasmate Dei\.",
                ), (
                    r"R\. Amen\.",
                    r"V\. Domine, exaudi orationem meam\.",
                    r"V\. Dominus vobiscum\.",
                ))
            elif section["titleEn"] == "Exorcism Formula II":
                en = semantic_reflow(" ".join(en), len(la), (
                    r"by the Maker of the world,",
                    r"that from this (?:servant|handmaid) of God N\.,",
                    r"to the bosom of the Church,",
                    r"with the host of your fury\.",
                    r"power of the Holy Spirit,",
                    r"made in his own image\.",
                    r"subjected you to his Cross\.",
                    r"led souls into light\.",
                    r"let the image of God \(?on the forehead\)? be a dread to you\.",
                    r"since it has pleased Christ to dwell in man\.",
                    r"God commands you\.",
                    r"God the Holy Spirit commands you\.",
                    r"the sacrament of the cross commands you\.",
                    r"other Saints, commands you\.",
                    r"the continence of the Confessors commands you\.",
                    r"the Christian faith commands you\.",
                    r"persecutor of the innocent\.",
                    r"of your works:",
                    r"your vessels:",
                    r"Why do you rashly refuse\?",
                ), (
                    r"You are guilty before almighty God",
                    r"You are guilty before his Son",
                    r"You are guilty before the human race",
                ))
                la = semantic_reflow(" ".join(la), len(la), (
                    r"per factorem mundi,",
                    r"ut ab h(?:oc|ac) famul(?:o|a) Dei N\.,",
                    r"ad Ecclesiae sinum recurrit,",
                    r"festinus discedas\.",
                    r"virtute Spiritus Sancti,",
                    r"imaginem suam fecit\.",
                    r"Cruci suae subiugavit\.",
                    r"animas ad lucem perduxit\.",
                    r"sit tibi formido imago Dei \(?in fronte\)?\.",
                    r"Christo in homine habitare\.",
                    r"Imperat tibi Deus\.",
                    r"Imperat tibi Deus Spiritus Sanctus\.",
                    r"Imperat tibi sacramentum crucis\.",
                    r"ceterorum Sanctorum\.",
                    r"Imperat tibi continentia Confessorum\.",
                    r"christianae fidei mysteriorum virtus\.",
                    r"innocentium persecutor\.",
                    r"de operibus tuis:",
                    r"vasa tua diripuit:",
                    r"Quid temerarie detrectas\?",
                ), (
                    r"Reus es omnipotenti Deo",
                    r"Reus es Filio eius",
                    r"Reus es humano generi",
                ))
            elif section["titleEn"] == "Prayer I":
                en = semantic_reflow(" ".join(en), 13, (
                    r"image:",
                    r"unclean spirit,",
                    r"horror of dread,",
                    r"confounds with terror,",
                    r"power of the devil,",
                    r"flee far away:",
                    r"safe in soul and body\.",
                    r"the possessed\.",
                    r"strengthen the heart\.",
                    r"power vanish\.",
                    r"flee terrified,",
                    r"sincere in mind,",
                ))
                la = semantic_reflow(" ".join(la), 13, (
                    r"formasti:",
                    r"spiritus appetitur,",
                    r"circumvolat,",
                    r"terrore conturbat,",
                    r"virtutem diaboli,",
                    r"tentator aufugiat:",
                    r"et corpore\.",
                    r"pectore daemoniaci\.",
                    r"Tu cor confirmes\.",
                    r"tentamenta evanescant\.",
                    r"terri(?:tus|ta) aufugiat,",
                    r"mente sincer(?:us|a),",
                ))
            elif section["titleEn"] == "Preparatory Prayer":
                en = semantic_reflow(" ".join(en), 3, (
                    r"Let us pray\.",
                ), (r"R\. Amen\.",))
                la = semantic_reflow(" ".join(la), 3, (
                    r"Oremus\.",
                ), (r"R\. Amen\.",))
            elif section["titleEn"] == "Prayer II":
                en = semantic_reflow(" ".join(en), len(la), suffix_markers=(
                    r"Through Christ our Lord\.",
                    r"R\. Amen\.",
                ))
                la = semantic_reflow(" ".join(la), len(la), suffix_markers=(
                    r"Per Christum Dominum nostrum\.",
                    r"R\. Amen\.",
                ))
            elif section["titleEn"] == "Prayer III":
                en = semantic_reflow(" ".join(en), 3, (
                    r"Let us pray\.",
                ), (r"R\. Amen\.",))
                la = semantic_reflow(" ".join(la), 3, (
                    r"Oremus\.",
                ), (r"R\. Amen\.",))
            elif "Magnificat" in section["titleEn"]:
                en = semantic_reflow(" ".join(en), 11, (
                    r"My Saviour\.",
                    r"call me blessed\.",
                    r"and holy is his name\.",
                    r"to them that fear him\.",
                    r"the conceit of their heart\.",
                    r"the humble\.",
                    r"empty away\.",
                    r"being mindful of his mercy\.",
                    r"to his seed for ever\.",
                ), (
                    r"Glory be to the Father",
                    r"As it was in the beginning",
                ))
                la = semantic_reflow(" ".join(la), 11, (
                    r"Deo salutari meo\.",
                    r"omnes generationes\.",
                    r"sanctum nomen eius\.",
                    r"timentibus eum\.",
                    r"cordis sui\.",
                    r"humiles\.",
                    r"inanes\.",
                    r"misericordiae suae\.",
                    r"in saecula\.",
                ), (
                    r"Gloria Patri",
                    r"Sicut erat in principio",
                ))
            elif re.search(r"(?:John 1:|Alternative [1-5] ·)", section["titleEn"]):
                range_match = re.search(r":(\d+)([a-z]?)–(\d+)", section["titleEn"], re.IGNORECASE)
                if range_match:
                    first = int(range_match.group(1))
                    last = int(range_match.group(3))
                    suffix = range_match.group(2).lower()
                    verse_numbers = [f"{first}{suffix}"] + [
                        str(value) for value in range(first + 1, last + 1)
                    ]
                    en = split_numbered_verses(en, verse_numbers)
                    la = split_numbered_verses(la, verse_numbers)
            elif section["titleEn"] == "Sub tuum praesidium":
                en = split_before_final_amen(" ".join(en))
                la = split_before_final_amen(" ".join(la))
                if len(en) != len(la):
                    raise ValueError("Sub tuum English and Latin final Amen rows differ")
            elif section["titleEn"].startswith("Prayer to Saint Michael"):
                en = split_at_markers(" ".join(en), [
                    r"battle\.", r"devil\.", r"souls\.", r"Amen\.",
                ])
                la = split_at_markers(" ".join(la), [
                    r"proelio;", r"praesidium\.", r"detrude\.", r"Amen\.",
                ])
                if len(en) != len(la):
                    raise ValueError("Saint Michael English and Latin clause rows differ")
            elif la:
                pater_markers_en = [r"name;", r"heaven\.", r"us;"]
                pater_markers_la = [r"tuum;", r"terra\.", r"nostris;"]
                if (
                    section["titleEn"].startswith("Step 8 ·") and
                    all(re.search(marker, " ".join(en), re.IGNORECASE) for marker in pater_markers_en) and
                    all(re.search(marker, " ".join(la), re.IGNORECASE) for marker in pater_markers_la)
                ):
                    en = split_at_markers(" ".join(en), pater_markers_en)
                    la = split_at_markers(" ".join(la), pater_markers_la)
                else:
                    preferred_count = (
                        2 if section["titleEn"].startswith("Step 12 ·") or
                             section["titleEn"] == "Glory Be" else
                        len(la)
                    )
                    if preferred_count != len(la):
                        la = split_rows(" ".join(la), preferred_count)
                    if len(en) != len(la):
                        en = split_rows(" ".join(en), len(la))
            elif en:
                raise ValueError(f"{section['titleEn']} has English without Latin")
            lines["en"], lines["la"] = en, la
        if variants:
            section["lines"] = variants["male"]

def align(la_block, en_block):
    la_p, en_p = paras(la_block), paras(en_block)
    la_l, en_l = lines_of(la_block), lines_of(en_block)
    verse = max(len(la_l), len(en_l)) > 8 and (all(len(x) < 95 for x in la_l + en_l) or abs(len(la_l)-len(en_l)) <= 2)
    if verse or len(la_l) == len(en_l):
        la, en = la_l, en_l
    elif len(la_p) == len(en_p):
        la, en = la_p, en_p
    else:
        la, en = la_p, en_p
    n = max(len(la), len(en))
    la += [""] * (n - len(la)); en += [""] * (n - len(en))
    return ([norm_text(x, "en") for x in en], [norm_text(x, "la") for x in la])

def heading_pair(pre):
    """Return (headingEn, headingLa, rubricEn) from pre/heading lines."""
    if not pre:
        return "", "", ""
    head = norm_space(pre[0]); rest = pre[1:]
    m = re.fullmatch(r"PSALM (\d+)", head)
    if m:
        incipit = rest[0] if rest else ""
        rubric = " ".join(rest[1:]) if len(rest) > 1 else ""
        en = f"Psalm {m.group(1)}" + (f" ({incipit})" if incipit else "")
        return en, f"Psalmus {m.group(1)}", rubric
    m = re.fullmatch(r"ALTERNATIVE (\d+)(?: · (.+))?", head)
    if m and (m.group(2) or rest):
        ref = norm_space(m.group(2) or rest[0]); book, _, nums = ref.partition(" ")
        if m.group(2): rest = [""] + rest
        return (f"Alternative {m.group(1)} · {REF_EN.get(book, book.title())} {nums}",
                f"{book.title()} {nums}", " ".join(rest[1:]))
    simple = {
        "ANTIPHONA": ("Antiphon", "Antiphona"), "SIGNUM CRUCIS": ("Sign of the Cross", "Signum Crucis"), "PRECES": ("Intercessions", "Preces"),
        "ORATIO PRAEPARATORIA": ("Preparatory Prayer", "Oratio praeparatoria"),
        "PRAECIPIO TIBI": ("I Command You", "Praecipio tibi"),
        "GLORIA PATRI": ("Glory Be", "Gloria Patri"), "AVE MARIA": ("Hail Mary", "Ave Maria"),
        "PATER NOSTER": ("Our Father", "Pater noster"), "CREDO": ("Apostles' Creed", "Credo"),
        "SANCTE MICHAEL ARCHANGELE": ("Prayer to Saint Michael", "Sancte Michael Archangele"),
        "SUB TUUM PRAESIDIUM": ("Sub tuum praesidium", "Sub tuum praesidium"),
        "CANTICUM MARIAE": ("Canticle of Mary · Magnificat", "Canticum Mariae · Magnificat"),
        "CANTICUM ZACHARIAE": ("Canticle of Zechariah · Benedictus", "Canticum Zachariae · Benedictus"),
    }
    if head in simple:
        en, la = simple[head]
        rest = [r for r in rest if r.upper() not in ("MAGNIFICAT", "BENEDICTUS")]
        return en, la, " ".join(rest)
    if head.startswith("ASPERSIO"):
        return "Aspersion Antiphon", "Aspersio · Antiphona", " ".join(rest)
    if head.startswith("PSALMUS"):
        return "Psalm 50 · Versicle", "Psalmus 50 · Versus", " ".join(rest)
    m = re.fullmatch(r"EXORCISMUS ([IV]+)", head)
    if m:
        return f"Exorcism Formula {m.group(1)}", f"Exorcismus {m.group(1)}", " ".join(rest)
    m = re.fullmatch(r"ORATIO ([IV]+)", head)
    if m:
        return f"Prayer {m.group(1)}", f"Oratio {m.group(1)}", " ".join(rest)
    m = re.fullmatch(r"(IOANNES|MATTHAEUS|MARCUS|LUCAS) ([0-9:.-–]+)", head)
    if m:
        return f"{REF_EN[m.group(1)]} {m.group(2)}", f"{m.group(1).title()} {m.group(2)}", " ".join(rest)
    # Title-case heading (e.g. step subheading) or unknown caps heading
    return head.title() if head.isupper() else head, head.title() if head.isupper() else head, " ".join(rest)

def is_collapsible(step_n, heading_en, first_in_step):
    if step_n == 4 and heading_en.startswith("Psalm ") and not heading_en.startswith("Psalm 90"):
        return True
    if step_n == 5 and heading_en.startswith("Alternative"):
        return True
    if step_n == 11 and "Benedictus" in heading_en:
        return True
    return False

# Printed masculine forms carry feminine alternatives in parentheses in six
# sections. Expand them into structured male/female variants; the base lines
# are the male variant. Rubric parentheses such as (in fronte) lose only the
# parentheses. Non-inflected wording is left exactly as printed.
GENDER_SECTIONS = ("Intercessions", "Preparatory Prayer", "Step 10",
                   "Prayer I", "Prayer III", "Prayer II", "Exorcism Formula II",
    "Exorcism Formula III")
GENDER_REPLACEMENTS = [
    # Bilingual rows split some printed phrases across lines; these keep the break.
    ("this servant of God\n(this handmaid of God)", "this servant\nof God", "this handmaid\nof God"),
    ("hunc Dei famulum\n(hanc Dei famulam)", "hunc Dei\nfamulum", "hanc Dei\nfamulam"),
    ("this thy\nservant N., who (this thy handmaid N., who)", "this thy\nservant N., who", "this thy\nhandmaid N., who"),
    ("may thy\nservant (may thy handmaid) be fortified by the sign of thy name (on the forehead)", "may thy\nservant be fortified by the sign of thy name on the forehead", "may thy\nhandmaid be fortified by the sign of thy name on the forehead"),
    ("this thy servant (this\nthy handmaid)", "this thy\nservant", "this thy\nhandmaid"),
    ("hunc famulum tuum\nN., qui (hanc famulam tuam N., quae)", "hunc famulum tuum\nN., qui", "hanc famulam tuam\nN., quae"),
    ("signo (in fronte) famulus tuus munitus (famula tua\nmunita) et in animo tutus (-a) et corpore", "signo in fronte\nfamulus tuus munitus et in animo tutus et corpore", "signo in fronte famula tua\nmunita et in animo tuta et corpore"),
    ("hic famulus tuus (haec famula tua) et corde firmatus (-a) et mente\nsincerus (-a)", "hic famulus tuus et corde firmatus et mente\nsincerus", "haec famula tua et corde firmata et mente\nsincera"),
    ("this thy servant N., who (this thy handmaid N., who)", "this thy servant N., who", "this thy handmaid N., who"),
    ("this servant of God N., who (this handmaid of God N., who)", "this servant of God N., who", "this handmaid of God N., who"),
    ("this servant of God N., whom (this handmaid of God N., whom)", "this servant of God N., whom", "this handmaid of God N., whom"),
    ("this servant of God (this handmaid of God)", "this servant of God", "this handmaid of God"),
    ("may thy servant (may thy handmaid)", "may thy servant", "may thy handmaid"),
    ("this thy servant (this thy handmaid)", "this thy servant", "this thy handmaid"),
    ("servant (handmaid)", "servant", "handmaid"),
    ("his (her)", "his", "her"), ("him (her)", "him", "her"),
    ("depart from this man,", "depart from this man,", "depart from this woman,"),
    ("(on the forehead)", "on the forehead", "on the forehead"),
    ("(on the breast)", "on the breast", "on the breast"),
    ("Salvum (-am) fac servum tuum (ancillam tuam)", "Salvum fac servum tuum", "Salvam fac ancillam tuam"),
    ("famulum tuum, quem (hanc famulam tuam, quam)", "famulum tuum, quem", "hanc famulam tuam, quam"),
    ("hunc Dei famulum (hanc Dei famulam)", "hunc Dei famulum", "hanc Dei famulam"),
    ("hunc famulum tuum N., qui (hanc famulam tuam N., quae)", "hunc famulum tuum N., qui", "hanc famulam tuam N., quae"),
    ("famulus tuus munitus (famula tua munita) et in animo tutus (-a) et corpore", "famulus tuus munitus et in animo tutus et corpore", "famula tua munita et in animo tuta et corpore"),
    ("hic famulus tuus (haec famula tua) et corde firmatus (-a) et mente sincerus (-a)", "hic famulus tuus et corde firmatus et mente sincerus", "haec famula tua et corde firmata et mente sincera"),
    ("ab hoc famulo Dei N., qui (ab hac famula Dei N., quae)", "ab hoc famulo Dei N., qui", "ab hac famula Dei N., quae"),
    ("ab hoc famulo Dei N., quem (ab hac famula Dei N., quam)", "ab hoc famulo Dei N., quem", "ab hac famula Dei N., quam"),
    ("hunc famulum tuum (hanc famulam tuam)", "hunc famulum tuum", "hanc famulam tuam"),
    ("in eo (ea)", "in eo", "in ea"), ("eum (eam)", "eum", "eam"),
    ("(in fronte)", "in fronte", "in fronte"), ("(in pectore)", "in pectore", "in pectore"),
    ("depart from this man", "depart from this man", "depart from this woman"),
    ("from the man", "from the man", "from the woman"),
    ("ab hoc famulo Dei N.,", "ab hoc famulo Dei N.,", "ab hac famula Dei N.,"),
    ("ab homine isto", "ab homine isto", "ab muliere ista"),
    ("ab hoc homine", "ab hoc homine", "ab hac muliere"),
    ("ab homine, quem", "ab homine, quem", "ab muliere, quam"),
    ("ab homine", "ab homine", "ab muliere"),
    ("that from this servant of God N.,", "that from this servant of God N.,", "that from this handmaid of God N.,"),
    ("who (from this handmaid of God N., who)", "who", "who"),
    ("from this servant of God N., whom (from this handmaid of God N., whom)", "from this servant of God N., whom", "from this handmaid of God N., whom"),
    ("qui (ab hac famula Dei N., quae)", "qui", "quae"),
]

def gender_variants(title_en, en, la):
    if not any(s in title_en for s in GENDER_SECTIONS):
        return None
    def expand(lines, index):
        text = "\n".join(lines)
        for printed, male, female in GENDER_REPLACEMENTS:
            text = text.replace(printed, (male, female)[index])
        return text.split("\n")
    return {"male": {"en": expand(en, 0), "la": expand(la, 0)},
            "female": {"en": expand(en, 1), "la": expand(la, 1)}}


def build_item(text):
    steps = parse(text)
    assert [s["n"] for s in steps] == list(range(1, 13)), [s["n"] for s in steps]
    sections = []
    for step in steps:
        pre = step["pre"]
        title = pre[0] if pre else f"Step {step['n']}"
        # trailing heading lines in the step pre-block
        head_at = next((i for i, l in enumerate(pre) if i > 0 and HEADING_RE.match(l)), None)
        rubric = " ".join(pre[1:head_at] if head_at else pre[1:])
        first_pre = pre[head_at:] if head_at else []
        if not step["pairs"]:  # Step 6: rubric only
            sections.append({"titleEn": f"Step {step['n']} · {title}",
                             "titleLa": f"Step {step['n']} · {title}",
                             "rubricEn": rubric, "lines": {"en": [], "la": []}})
            continue
        for j, pair in enumerate(step["pairs"]):
            pair_pre = first_pre if j == 0 else pair["pre"]
            h_en, h_la, h_rubric = heading_pair(pair_pre)
            if j == 0:
                h_en = f"Step {step['n']} · {title}" + (f" — {h_en}" if h_en else "")
                h_la = f"Step {step['n']} · {title}" + (f" — {h_la}" if h_la else "")
                sec_rubric = " ".join(x for x in [rubric, h_rubric] if x)
            else:
                sec_rubric = h_rubric
            en, la = align(pair["la"], pair["en"])
            variants = gender_variants(h_en, en, la)
            section = {"titleEn": h_en, "titleLa": h_la,
                       "lines": variants["male"] if variants else {"en": en, "la": la}}
            if variants and "variants" not in section:
                section["variants"] = variants
                section["lines"] = variants["male"]
            if sec_rubric:
                section["rubricEn"] = sec_rubric
            if is_collapsible(step["n"], h_en, j == 0):
                section["collapsible"] = True
                section["optional"] = True
            sections.append(section)
    item = {
        "slug": SLUG, "category": "rite",
        "titleEn": "Rite of Major Exorcism", "titleLa": "De exorcismo maiore",
        "descriptionEn": "The twelve steps of the Rituale Romanum rite of major exorcism, in Latin and English.",
        "tags": ["exorcism", "rituale", "major exorcism"],
        "sections": sections,
    }
    align_item(item)
    return item

def main(argv):
    src = Path(argv[1]) if len(argv) > 1 else Path("rite-major-exorcism.txt")
    pack_path = Path(argv[2]) if len(argv) > 2 else Path("public/data/treasury/treasury-pack.json")
    if src.is_file():
        item = build_item(src.read_text(encoding="utf-8"))
    else:
        pack = json.loads(pack_path.read_text(encoding="utf-8"))
        item = next(i for i in pack["items"] if i["slug"] == SLUG)
        for section in item["sections"]:
            variants = gender_variants(section.get("titleEn", ""), section["lines"]["en"], section["lines"]["la"])
            if variants and "variants" not in section:
                section["variants"] = variants
                section["lines"] = variants["male"]
        align_item(item)
        pack_path.write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        rows = sum(len(s["lines"]["en"]) for s in item["sections"])
        print(f"{SLUG}: {len(item['sections'])} sections, {rows} aligned rows -> {pack_path}")
        return
    pack = json.loads(pack_path.read_text(encoding="utf-8"))
    items = [i for i in pack["items"] if i["slug"] != SLUG]
    # keep rites together: insert after the last existing rite
    at = max((i for i, x in enumerate(items) if x["category"] == "rite"), default=len(items) - 1) + 1
    items.insert(at, item); pack["items"] = items
    pack_path.write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    rows = sum(len(s["lines"]["en"]) for s in item["sections"])
    print(f"{SLUG}: {len(item['sections'])} sections, {rows} bilingual rows -> {pack_path}")

if __name__ == "__main__":
    main(sys.argv)
