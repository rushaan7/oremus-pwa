#!/usr/bin/env python3
"""Oremus TTS: Kokoro-82M only, pinned and hash-verified.

Run from the repo root after `npx tsx scripts/tts/build-units.ts`. Pick exactly one mode:

  --dry-run         validate inputs and print pins and plan (stdlib only, no network)
  --blind-test      Latin, if_sara vs im_nicola, anonymised A/B files
  --audition-final  Latin (im_nicola, direct IPA) and English (KPipeline a/b)
  --build-pack      every Latin and English unit -> public/audio/tts/ + manifest

Latin goes to KModel as IPA; no eSpeak phonemization. English goes through KPipeline
(misaki), which needs en_core_web_sm already installed.
"""
import argparse
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
from pathlib import Path

KOKORO_REPO = "hexgrad/Kokoro-82M"
KOKORO_REV = "f3ff3571791e39611d31c381e3a41a3af07b4987"
MODEL_FILE = "kokoro-v1_0.pth"
MODEL_SHA256 = "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4"
VOICE_SHA256 = {
    "if_sara": "6c0b253b955fe32f1a1a86006aebe83d050ea95afd0e7be15182f087deedbf55",
    "im_nicola": "234ed06648649f9bd874b37508ea17560b9c993ef85b4ddb3e3a71e062bd2c12",
    "af_heart": "0ab5709b8ffab19bfd849cd11d98f75b60af7733253ad0d67b12382a102cb4ff",
    "am_michael": "9a443b79a4b22489a5b0ab7c651a0bcd1a30bef675c28333f06971abbd47bd37",
    "bf_emma": "d0a423deabf4a52b4f49318c51742c54e21bb89bbbe9a12141e7758ddb5da701",
    "bm_george": "f1bc812213dc59774769e5c80004b13eeb79bd78130b11b2d7f934542dab811b",
}
LA_VOICES = ("if_sara", "im_nicola")
EN_VOICES = ("af_heart", "am_michael", "bf_emma", "bm_george")  # a*: American, b*: British
SPACY_MODEL, SPACY_MODEL_VERSION = "en_core_web_sm", "3.8.0"
PACKAGES = ("torch", "kokoro", "misaki", "transformers", "huggingface_hub", "spacy",
            SPACY_MODEL, "espeakng-loader", "phonemizer-fork", "numpy")

DEFAULT_LA_VOICE, DEFAULT_LA_SPEED = "im_nicola", 0.90
DEFAULT_EN_SPEED, DEFAULT_PACK_EN_VOICE = 0.92, "bm_george"
DEFAULT_BLIND_SPEED = 1.0

PRAYERS = {  # slug -> id in core-prayers.json
    "pater-noster": "our-father",
    "ave-maria": "hail-mary",
    "gloria-patri": "glory-be",
    "credo": "apostles-creed",
    "salve-regina": "hail-holy-queen",
}
AUDITION_LATIN = (("credo", (0.85, 0.90, 0.95)),
                  ("salve-regina", (0.85, 0.90, 0.95)),
                  ("pater-noster", (0.90,)))
AUDITION_ENGLISH = ("pater-noster", "ave-maria")

CORE = Path("public/data/starter/core-prayers.json")
ROSARY = Path("public/data/starter/rosary.json")
UNITS = Path("scripts/tts/.out/units.json")
OUT = Path("scripts/tts/.out")
PACK_AUDIO = Path("public/audio/tts")
MANIFEST = Path("src/lib/tts/manifest.json")
CACHE_NAME = "oremus-tts-v1"

RATE, BITRATE = 24000, 48000
FRAME_BYTES, FRAME_SAMPLES = 144, 576  # MPEG-2 Layer III, 24 kHz, 48 kbps CBR

# latin-g2p output -> the symbols misaki emits for Italian (ligature affricates, U+0261).
REMAP = (("tʃ", "ʧ"), ("dʒ", "ʤ"), ("ts", "ʦ"), ("dz", "ʣ"), ("g", "\u0261"))
EXPECTED = set("abdefhijklmnoprstuvwzɛɔɲŋʃʒ\u0261ʣʤʦʧˈ ,.;:!?")


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def file_sha256(path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


# ---------------------------------------------------------------- inputs (stdlib)

def kokoro_phonemes(text: str, ipa: str) -> str:
    """Remap symbols for Kokoro's vocab and restore the punctuation latin-g2p strips."""
    for old, new in REMAP:
        ipa = ipa.replace(old, new)
    words = [w for w in text.split() if any(c.isalpha() for c in w)]
    sounds = ipa.split()
    require(len(words) == len(sounds), f"word/IPA count mismatch: {text!r} vs {ipa!r}")
    out = []
    for word, sound in zip(words, sounds):
        mark = re.search(r"[,.;:!?]+$", word)
        out.append(sound + (mark.group() if mark else ""))
    result = " ".join(out)
    require(result, f"empty phonemes for {text!r}")
    require(not set(result) - EXPECTED, f"unexpected phonemes {set(result) - EXPECTED} in {result!r}")
    return result


MAX_PHONEME_TOKENS = 508  # 510-token model cap minus BOS/EOS padding


def phoneme_token_count(phonemes: str) -> int:
    """Kokoro tokens are single characters after REMAP (spaces included)."""
    return len(phonemes)


def split_clauses(text: str) -> list:
    """Deterministic sentence/clause split, punctuation kept with its clause."""
    parts = re.split(r"(?<=[.;:!?])\s+", text.strip())
    clauses = []
    for part in parts:
        if not part:
            continue
        if len(part) > 240:
            clauses.extend(
                piece for piece in re.split(r"(?<=,)\s+", part) if piece
            )
        else:
            clauses.append(part)
    return clauses


def chunk_text(text: str, phonemes_for, cap: int = MAX_PHONEME_TOKENS) -> list:
    """Greedy clause packing under the phoneme-token cap.

    phonemes_for(chunk_text) -> phoneme string. Short inputs stay
    single-pass: one chunk, unchanged.
    """
    if phoneme_token_count(phonemes_for(text)) <= cap:
        return [text]
    chunks, current = [], ""
    for clause in split_clauses(text):
        candidate = f"{current} {clause}".strip()
        if current and phoneme_token_count(phonemes_for(candidate)) > cap:
            chunks.append(current)
            current = clause
        else:
            current = candidate
        while phoneme_token_count(phonemes_for(current)) > cap:
            words = current.split()
            require(len(words) > 1, f"single clause over token cap: {current[:40]!r}")
            head = ""
            for word in words:
                trial = f"{head} {word}".strip()
                if head and phoneme_token_count(phonemes_for(trial)) > cap:
                    break
                head = trial
            chunks.append(head)
            current = current[len(head):].strip()
    if current:
        chunks.append(current)
    for chunk in chunks:
        require(
            phoneme_token_count(phonemes_for(chunk)) <= cap,
            f"chunk over {cap} phoneme tokens: {chunk[:40]!r}",
        )
    return chunks


# Linear speaking-rate fits from the 92 committed clips (sec vs chars).
RATE_FIT = {"en": (1.421, 0.062098), "la": (0.988, 0.064302)}


def check_duration(lang: str, text: str, duration_sec: float) -> None:
    """Fail loudly on silent truncation / runaway synthesis."""
    intercept, slope = RATE_FIT[lang]
    expected = intercept + slope * len(text)
    ratio = duration_sec / expected if expected else 0
    require(
        0.5 <= ratio <= 1.8,
        f"duration outlier {lang}: {duration_sec:.2f}s vs expected "
        f"{expected:.2f}s (ratio {ratio:.2f}) for {text[:40]!r}",
    )


def stitch_mp3_frames(parts: list) -> bytes:
    """Join encoded chunks on exact 144-byte frame boundaries, no ID3."""
    for part in parts:
        require(part and len(part) % FRAME_BYTES == 0, "chunk not whole frames")
        require(part[:3] != b"ID3", "chunk carries an ID3 header")
    return b"".join(parts)


def load_inputs():
    """Return (all units with Latin phonemes attached, prayer lines keyed by slug)."""
    require(UNITS.exists(), f"missing {UNITS}: run build-units first")
    units = json.loads(UNITS.read_text("utf-8"))
    by_key = {}
    for unit in units:
        require(unit.get("lang") in ("en", "la") and unit.get("text"), f"bad unit: {unit.get('id')}")
        require(unit.get("hash") == sha256(unit["text"].encode("utf-8")), f"bad hash: {unit['id']}")
        if unit["lang"] == "la":
            require(unit.get("ipa"), f"missing IPA: {unit['id']}")
            unit["phonemes"] = kokoro_phonemes(unit["text"], unit["ipa"])
        by_key[(unit["lang"], unit["hash"])] = unit
    require(len(by_key) == len(units), "duplicate units")

    def lookup(lang, text, where):
        unit = by_key.get((lang, sha256(text.encode("utf-8"))))
        require(unit, f"units.json is stale: no {lang} unit for {where}")
        return unit

    # Cross-check against the sources so a stale units.json cannot shrink the pack.
    core = json.loads(CORE.read_text("utf-8"))["prayers"]
    for prayer in core.values():
        for index, line in enumerate(prayer.get("lines") or []):
            for lang in ("en", "la"):
                if line.get(lang):
                    lookup(lang, line[lang], f"{prayer['id']}:{index}")
    rosary = json.loads(ROSARY.read_text("utf-8"))
    for group in (rosary.get("sets") or {}).values():
        for mystery in group.get("mysteries") or []:
            for lang in ("en", "la"):
                title = (mystery.get("title") or {}).get(lang) or (mystery.get("name") or {}).get(lang)
                if title:
                    lookup(lang, title, f"mystery {mystery['id']}")

    by_id = {p["id"]: p for p in core.values()}
    prayers = {}
    for slug, pid in PRAYERS.items():
        require(pid in by_id and by_id[pid].get("lines"), f"prayer {pid} missing from {CORE}")
        prayers[slug] = {
            lang: [lookup(lang, line[lang], f"{pid}") for line in by_id[pid]["lines"]]
            for lang in ("en", "la")
        }
    return units, prayers


# ---------------------------------------------------------------- audio

def ffmpeg_command(out: Path):
    return [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
        "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
        "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "48k",
        "-ar", str(RATE), "-ac", "1", "-write_xing", "0",
        "-id3v2_version", "0", "-write_id3v1", "0", "-f", "mp3", str(out),
    ]


def check_pcm(audio, label):
    import numpy as np
    require(audio.size > RATE // 4, f"{label}: too short ({audio.size} samples)")
    require(np.isfinite(audio).all(), f"{label}: non-finite samples")
    peak = float(np.abs(audio).max())
    rms = float(np.sqrt(np.mean(np.square(audio, dtype=np.float64))))
    require(peak > 0.01 and rms > 0.002, f"{label}: silent or near-silent (peak {peak:.4f}, rms {rms:.4f})")


def inspect_mp3(path: Path):
    """Check framing byte by byte, then stream parameters and decoded signal."""
    import numpy as np
    data = path.read_bytes()
    require(data and len(data) % FRAME_BYTES == 0, f"{path}: size {len(data)} is not whole frames")
    require(b"Xing" not in data[:FRAME_BYTES] and b"Info" not in data[:FRAME_BYTES], f"{path}: Xing/Info header")
    require(data[:3] != b"ID3" and data[-128:-125] != b"TAG", f"{path}: ID3 tag")
    for i in range(0, len(data), FRAME_BYTES):
        ok = (data[i] == 0xFF and data[i + 1] == 0xF3
              and data[i + 2] & 0xFE == 0x64 and data[i + 3] >> 6 == 3)
        require(ok, f"{path}: bad frame header at byte {i}: {data[i:i + 4].hex()}")

    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
         "stream=codec_name,sample_rate,channels,bit_rate", "-of", "json", str(path)],
        check=True, capture_output=True, text=True)
    stream = json.loads(probe.stdout)["streams"][0]
    got = (stream["codec_name"], int(stream["sample_rate"]), stream["channels"], int(stream["bit_rate"]))
    require(got == ("mp3", RATE, 1, BITRATE), f"{path}: unexpected stream {got}")

    decoded = subprocess.run(
        ["ffmpeg", "-v", "error", "-nostdin", "-i", str(path), "-f", "f32le", "pipe:1"],
        check=True, capture_output=True).stdout
    check_pcm(np.frombuffer(decoded, dtype="<f4"), str(path))

    frames = len(data) // FRAME_BYTES
    return {"sha256": sha256(data), "bytes": len(data), "frames": frames,
            "duration_s": round(frames * FRAME_SAMPLES / RATE, 3)}


def write_mp3(segments, out: Path):
    """segments: list of float audio arrays, joined with 1 s of silence."""
    import numpy as np
    parts = []
    for index, segment in enumerate(segments):
        check_pcm(segment, f"{out.name} segment {index}")
        if parts:
            parts.append(np.zeros(RATE, dtype="<f4"))
        parts.append(np.clip(segment, -1.0, 1.0).astype("<f4"))
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(ffmpeg_command(out), input=np.concatenate(parts).tobytes(), check=True)
    return inspect_mp3(out)


# ---------------------------------------------------------------- Kokoro

class Kokoro:
    def __init__(self):
        from kokoro import KModel
        require(shutil.which("ffmpeg") and shutil.which("ffprobe"), "ffmpeg/ffprobe not on PATH")
        # config.json is a plain git file: pinned by the commit revision.
        config = self._download("config.json")
        weights = self._download(MODEL_FILE, MODEL_SHA256)
        self.model = KModel(repo_id=KOKORO_REPO, config=config, model=weights).eval()
        require(EXPECTED <= set(self.model.vocab), f"not in model vocab: {EXPECTED - set(self.model.vocab)}")
        self._voices = {}
        self._pipelines = {}

    @staticmethod
    def _download(name, expected=None):
        from huggingface_hub import hf_hub_download
        path = hf_hub_download(repo_id=KOKORO_REPO, filename=name, revision=KOKORO_REV)
        if expected:
            actual = file_sha256(path)
            require(actual == expected, f"{name}: SHA-256 {actual} != pinned {expected}")
        return path

    def voice(self, name):
        """(verified local path, tensor). Nothing is loaded before its hash matches."""
        if name not in self._voices:
            import torch
            path = self._download(f"voices/{name}.pt", VOICE_SHA256[name])
            self._voices[name] = (path, torch.load(path, map_location="cpu", weights_only=True))
        return self._voices[name]

    def latin(self, unit, voice, speed):
        phonemes = unit["phonemes"]
        # KModel.forward silently drops unknown symbols, so check first.
        require(not set(phonemes) - set(self.model.vocab), f"OOV in {phonemes!r}")
        _, pack = self.voice(voice)
        chunks = chunk_text(
            phonemes, lambda chunk: chunk, cap=MAX_PHONEME_TOKENS
        ) if phoneme_token_count(phonemes) > MAX_PHONEME_TOKENS else [phonemes]
        import numpy as np
        parts = []
        for chunk in chunks:
            require(
                phoneme_token_count(chunk) <= MAX_PHONEME_TOKENS,
                f"Latin chunk over token cap ({len(chunk)})",
            )
            audio = self.model(chunk, pack[len(chunk) - 1], speed=speed)
            parts.append(audio.detach().cpu().numpy().reshape(-1))
        joined = np.concatenate(parts) if len(parts) > 1 else parts[0]
        check_duration("la", unit["text"], joined.size / RATE)
        return joined

    def _pipeline(self, lang):
        if lang not in self._pipelines:
            from importlib.metadata import version
            import spacy
            from kokoro import KPipeline
            # misaki would otherwise download the model itself, unpinned.
            require(spacy.util.is_package(SPACY_MODEL), f"{SPACY_MODEL} is not installed")
            require(version(SPACY_MODEL) == SPACY_MODEL_VERSION,
                    f"{SPACY_MODEL} {version(SPACY_MODEL)} != {SPACY_MODEL_VERSION}")
            pipeline = KPipeline(lang_code=lang, repo_id=KOKORO_REPO, model=self.model)
            require(pipeline.g2p.fallback is not None, "EspeakFallback unavailable: words would be skipped")
            self._pipelines[lang] = pipeline
        return self._pipelines[lang]

    def english(self, unit, voice, speed):
        path, _ = self.voice(voice)  # verified .pt path: KPipeline loads it, no download
        pipeline = self._pipeline(voice[0])

        def phonemes_for(text):
            phonemes, _tokens = pipeline.g2p(text)
            return phonemes or ""

        chunks = chunk_text(unit["text"], phonemes_for)
        import numpy as np
        parts = []
        for chunk in chunks:
            require(
                phoneme_token_count(phonemes_for(chunk)) <= MAX_PHONEME_TOKENS,
                f"{unit['id']}: English chunk over token cap",
            )
            results = list(pipeline(chunk, voice=path, speed=speed, split_pattern=None))
            require(len(results) == 1, f"{unit['id']}: KPipeline split the text into {len(results)} chunks")
            dropped = [t.text for t in results[0].tokens if any(c.isalnum() for c in t.text) and not t.phonemes]
            require(not dropped, f"{unit['id']}: no phonemes for {dropped}")
            parts.append(results[0].audio.detach().cpu().numpy().reshape(-1))
        joined = np.concatenate(parts) if len(parts) > 1 else parts[0]
        check_duration("en", unit["text"], joined.size / RATE)
        return joined


# ---------------------------------------------------------------- metadata

def command_line(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True).stdout.splitlines()[0]


def provenance(voices):
    from importlib.metadata import version
    return {
        "git_commit": command_line("git", "rev-parse", "HEAD"),
        "python": platform.python_version(),
        "ffmpeg": command_line("ffmpeg", "-version"),
        "packages": {name: version(name) for name in PACKAGES},
        "kokoro": {"repo": KOKORO_REPO, "revision": KOKORO_REV, "license": "Apache-2.0",
                   "model_file": MODEL_FILE, "model_sha256": MODEL_SHA256},
        "voice_sha256": {name: VOICE_SHA256[name] for name in sorted(voices)},
    }


def write_json(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", "utf-8")


def clean_files(directory: Path, pattern: str):
    for old in directory.glob(pattern):
        old.unlink()


# ---------------------------------------------------------------- modes

def blind_test(prayers, speed):
    kokoro = Kokoro()
    outdir = OUT / "blind-test"
    clean_files(outdir, "*.mp3")
    files = []
    for slug, lines in prayers.items():
        order = sorted(LA_VOICES, key=lambda v: sha256(f"oremus-blind:{slug}:{v}".encode()))
        for label, voice in zip("AB", order):
            info = write_mp3([kokoro.latin(u, voice, speed) for u in lines["la"]],
                             outdir / f"{slug}__{label}.mp3")
            files.append({"file": f"{slug}__{label}.mp3", "voice": voice, "speed": speed, **info})
    require(len(files) == len(prayers) * len(LA_VOICES), "incomplete blind test")
    write_json(outdir / "blind-test-meta.json", {**provenance(LA_VOICES), "files": files})
    print(f"blind test: {len(files)} files in {outdir}")


def audition_final(prayers, en_voices, en_speed):
    kokoro = Kokoro()
    outdir = OUT / "audition-final"
    clean_files(outdir, "*.mp3")  # leaves RESOLVED.txt in place
    files = []

    def emit(name, segments, **info):
        files.append({"file": name, **info, **write_mp3(segments, outdir / name)})
        print(f"wrote {name} ({files[-1]['duration_s']} s)", flush=True)

    for slug, speeds in AUDITION_LATIN:
        for speed in speeds:
            emit(f"la__{slug}__im_nicola__{speed:.2f}.mp3",
                 [kokoro.latin(u, "im_nicola", speed) for u in prayers[slug]["la"]],
                 lang="la", prayer=slug, voice="im_nicola", speed=speed,
                 phonemes=[u["phonemes"] for u in prayers[slug]["la"]])
    for voice in en_voices:
        for slug in AUDITION_ENGLISH:
            emit(f"en__{slug}__{voice}__{en_speed:.2f}.mp3",
                 [kokoro.english(u, voice, en_speed) for u in prayers[slug]["en"]],
                 lang="en", prayer=slug, voice=voice, speed=en_speed)

    expected = sum(len(s) for _, s in AUDITION_LATIN) + len(en_voices) * len(AUDITION_ENGLISH)
    require(len(files) == expected, f"incomplete audition: {len(files)} of {expected}")
    write_json(outdir / "audition-meta.json", {**provenance({"im_nicola", *en_voices}), "files": files})
    print(f"audition: {len(files)} files in {outdir}")


def audition_list():
    """Non-committing audition of latin-audition-list.md (artifact only)."""
    path = OUT / "audition-units.json"
    require(path.exists(), f"missing {path}: run build-audition-units first")
    units = json.loads(path.read_text("utf-8"))
    kokoro = Kokoro()
    outdir = OUT / "audition-list"
    clean_files(outdir, "*.mp3")
    files = []
    for unit in units:
        if unit["lang"] == "la":
            unit = {**unit, "phonemes": kokoro_phonemes(unit["text"], unit["ipa"])}
            audio = kokoro.latin(unit, DEFAULT_LA_VOICE, DEFAULT_LA_SPEED)
            voice, speed = DEFAULT_LA_VOICE, DEFAULT_LA_SPEED
        else:
            audio = kokoro.english(unit, DEFAULT_PACK_EN_VOICE, DEFAULT_EN_SPEED)
            voice, speed = DEFAULT_PACK_EN_VOICE, DEFAULT_EN_SPEED
        name = f"{unit['id']}__{voice}__{speed:.2f}.mp3"
        info = write_mp3([audio], outdir / name)
        files.append({"file": name, "lang": unit["lang"], "text": unit["text"],
                      "voice": voice, "speed": speed, **info})
        print(f"wrote {name} ({info['duration_s']} s, {info['bytes']} bytes)", flush=True)
    require(len(files) == len(units), "incomplete audition list")
    write_json(outdir / "audition-list-meta.json",
               {**provenance({DEFAULT_LA_VOICE, DEFAULT_PACK_EN_VOICE}), "files": files})
    print(f"audition list: {len(files)} files in {outdir}")


def build_new_packs():
    """Synthesize rosary-extras + prayers-essential new clips only.

    Writes MP3s under public/audio/tts/<pack>-<lang>/ and a meta JSON with
    per-clip SHA-256/bytes/frames/duration for manifest emission. Existing
    rosary-core files are never touched.
    """
    path = OUT / "new-pack-units.json"
    require(path.exists(), f"missing {path}: run build-new-pack-units first")
    units = json.loads(path.read_text("utf-8"))
    kokoro = Kokoro()
    clips = []
    for unit in units:
        unit = {**unit, "id": f"{unit['pack']}-{unit['lang']}:{unit['hash'][:16]}"}
        pack_id = f"{unit['pack']}-{unit['lang']}"
        if unit["lang"] == "la":
            unit = {**unit, "phonemes": kokoro_phonemes(unit["text"], unit["ipa"])}
            audio = kokoro.latin(unit, DEFAULT_LA_VOICE, DEFAULT_LA_SPEED)
            voice, speed = DEFAULT_LA_VOICE, DEFAULT_LA_SPEED
        else:
            audio = kokoro.english(unit, DEFAULT_PACK_EN_VOICE, DEFAULT_EN_SPEED)
            voice, speed = DEFAULT_PACK_EN_VOICE, DEFAULT_EN_SPEED
        outdir = PACK_AUDIO / pack_id
        temp = outdir / f"{unit['hash'][:16]}.mp3"
        info = write_mp3([audio], temp)
        name = f"{unit['hash'][:16]}-{info['sha256'][:12]}.mp3"
        temp.rename(temp.with_name(name))
        clips.append({
            "pack": pack_id, "lang": unit["lang"], "voice": voice, "speed": speed,
            "text": unit["text"], "textHash": unit["hash"],
            "file": f"{pack_id}/{name}", "sha256": info["sha256"],
            "bytes": info["bytes"], "byteLength": info["bytes"],
            "frameCount": info["frames"], "durationSec": info["duration_s"],
        })
        print(f"wrote {pack_id}/{name} ({info['duration_s']} s, {info['bytes']} bytes)", flush=True)
    require(len(clips) == len(units), "incomplete new packs")
    write_json(OUT / "new-packs-meta.json",
               {**provenance({DEFAULT_LA_VOICE, DEFAULT_PACK_EN_VOICE}), "clips": clips})
    print(f"new packs: {len(clips)} clips")


def build_pack(units, la_voice, la_speed, en_voices, en_speed):
    if MANIFEST.exists():
        require(json.loads(MANIFEST.read_text("utf-8")).get("status") != "approved",
                f"{MANIFEST} is approved: refusing to overwrite it")
    require(os.environ.get("OREMUS_TTS_SANDBOX") == "1",
            "legacy build_pack refuses to wipe public/audio/tts; "
            "set OREMUS_TTS_SANDBOX=1 only in a throwaway sandbox")
    kokoro = Kokoro()
    shutil.rmtree(PACK_AUDIO, ignore_errors=True)
    plan = [("la", la_voice, la_speed, kokoro.latin)]
    plan += [("en", voice, en_speed, kokoro.english) for voice in en_voices]
    packs, settings = {}, {}
    for lang, voice, speed, speak in plan:
        pack_id = f"{lang}-{voice}"
        selected = [u for u in units if u["lang"] == lang]
        require(selected, f"no {lang} units")
        clips = []
        for unit in selected:
            temp = PACK_AUDIO / pack_id / f"{unit['hash'][:16]}.mp3"
            info = write_mp3([speak(unit, voice, speed)], temp)
            # Content hash in the name: the app serves /audio/tts/ as immutable.
            name = f"{unit['hash'][:16]}-{info['sha256'][:12]}.mp3"
            temp.rename(temp.with_name(name))
            clips.append({
                "id": unit["id"], "textHash": unit["hash"], "file": f"{pack_id}/{name}",
                "sha256": info["sha256"], "bytes": info["bytes"], "byteLength": info["bytes"],
                "frameCount": info["frames"], "durationSec": info["duration_s"],
            })
        require(len(clips) == len(selected), f"{pack_id}: incomplete")
        packs[pack_id] = {"clips": clips}
        settings[pack_id] = {"voice": voice, "speed": speed, "clips": len(clips)}
        print(f"pack {pack_id}: {len(clips)} clips", flush=True)

    write_json(OUT / "pack" / "pack-meta.json",
               {**provenance({la_voice, *en_voices}), "packs": settings})
    # Manifest last, so a failed run never leaves one pointing at missing audio.
    write_json(MANIFEST, {"schemaVersion": 1, "status": "pending_review",
                          "cacheName": CACHE_NAME, "packs": packs})


def speed_value(raw):
    value = float(raw)
    if not 0.5 <= value <= 2.0:
        raise argparse.ArgumentTypeError("speed must be between 0.5 and 2.0")
    return value


def voice_list(raw):
    voices = [v.strip() for v in raw.split(",") if v.strip()]
    if not voices or len(set(voices)) != len(voices) or set(voices) - set(EN_VOICES):
        raise argparse.ArgumentTypeError(f"choose distinct voices from {', '.join(EN_VOICES)}")
    return voices


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group(required=True)
    for flag in ("--dry-run", "--blind-test", "--audition-final", "--audition-list", "--build-new-packs", "--build-pack"):
        mode.add_argument(flag, action="store_true")
    english = parser.add_mutually_exclusive_group()
    english.add_argument("--en-voice", choices=EN_VOICES, help="one English voice")
    english.add_argument("--en-voices", type=voice_list, help="comma-separated English voices")
    parser.add_argument("--en-speed", type=speed_value, help=f"default {DEFAULT_EN_SPEED}")
    parser.add_argument("--la-voice", choices=LA_VOICES, help=f"build-pack only, default {DEFAULT_LA_VOICE}")
    parser.add_argument("--la-speed", type=speed_value, help=f"build-pack only, default {DEFAULT_LA_SPEED}")
    parser.add_argument("--speed", type=speed_value, help=f"blind-test only, default {DEFAULT_BLIND_SPEED}")
    args = parser.parse_args()

    # Reject options a mode would ignore.
    if (args.la_voice or args.la_speed) and not (args.build_pack or args.dry_run):
        parser.error("--la-voice/--la-speed apply to --build-pack (the audition settings are fixed)")
    if args.speed and not (args.blind_test or args.dry_run):
        parser.error("--speed applies to --blind-test")
    if args.blind_test and (args.en_voice or args.en_voices or args.en_speed):
        parser.error("--blind-test is Latin only")

    chosen = [args.en_voice] if args.en_voice else args.en_voices
    audition_voices = chosen or list(EN_VOICES)
    pack_voices = chosen or [DEFAULT_PACK_EN_VOICE]
    en_speed = args.en_speed or DEFAULT_EN_SPEED
    la_voice = args.la_voice or DEFAULT_LA_VOICE
    la_speed = args.la_speed or DEFAULT_LA_SPEED

    units, prayers = load_inputs()
    if args.blind_test:
        blind_test(prayers, args.speed or DEFAULT_BLIND_SPEED)
    elif args.audition_final:
        audition_final(prayers, audition_voices, en_speed)
    elif args.audition_list:
        audition_list()
    elif args.build_new_packs:
        build_new_packs()
    elif args.build_pack:
        build_pack(units, la_voice, la_speed, pack_voices, en_speed)
    else:
        counts = {lang: sum(u["lang"] == lang for u in units) for lang in ("la", "en")}
        latin_files = sum(len(s) for _, s in AUDITION_LATIN)
        print(f"kokoro {KOKORO_REPO}@{KOKORO_REV}")
        print(f"model {MODEL_FILE} sha256:{MODEL_SHA256}")
        for name, digest in VOICE_SHA256.items():
            print(f"voice {name} sha256:{digest}")
        print(f"units: la={counts['la']} en={counts['en']}")
        print(f"audition: {latin_files} Latin + {len(audition_voices) * len(AUDITION_ENGLISH)} English files "
              f"({', '.join(audition_voices)} at {en_speed:.2f})")
        print(f"pack: la-{la_voice} at {la_speed:.2f}; "
              f"{', '.join('en-' + v for v in pack_voices)} at {en_speed:.2f}")


if __name__ == "__main__":
    main()
