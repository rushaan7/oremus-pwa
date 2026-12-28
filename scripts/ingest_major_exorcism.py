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
    else:  # English normalised to Jesus
        s = re.sub(r"\bJesu\b", "Jesus", s)
        s = re.sub(r"\bIesus\b", "Jesus", s)
        s = re.sub(r"\bIesu\b", "Jesus", s)
    # Domnum, adiutorio, eius and Reppelle are kept exactly as sourced.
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

def align_item(item):
    for section in item["sections"]:
        variants = section.get("variants")
        line_sets = variants.values() if variants else (section["lines"],)
        for lines in line_sets:
            en = [norm_space(line) for line in lines["en"] if line and line.strip()]
            la = [norm_space(line) for line in lines["la"] if line and line.strip()]
            if section["titleEn"].startswith("Step 3 · The Litany"):
                en_groups = combine_litany_rows(en)
                la_groups = combine_litany_rows(la)
                if len(la_groups) != len(en_groups):
                    raise ValueError(
                        f"litany groups differ unexpectedly: EN {len(en_groups)}, LA {len(la_groups)}"
                    )
                en = en_groups
                la = la_groups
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
                   "Prayer I", "Prayer III", "Prayer II")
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
            if variants:
                section["variants"] = variants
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
