#!/usr/bin/env python3
"""Latin TTS blind test: Kokoro-82M (direct IPA, no eSpeak phonemization) vs Pocket TTS Italian.

Modes: --dry-run (stdlib only, no network) | --blind-test
Run from the repo root after `npx tsx scripts/tts/build-units.ts`.
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

KOKORO_REPO = "hexgrad/Kokoro-82M"
KOKORO_REV = "f3ff3571791e39611d31c381e3a41a3af07b4987"
KOKORO_VOICES = {"if_sara": "6c0b253b", "im_nicola": "234ed066"}  # SHA256 prefixes, VOICES.md

# pocket-tts pins its own HF revisions; these are asserted against the installed package.
POCKET_VERSION = "4.0.1"
POCKET_PINS = {
    "kyutai/pocket-tts (gated weights)": "3e82814a68665eec246ff649b14c71331f955c06",
    "kyutai/pocket-tts-without-voice-cloning (weights)": "1e08e6a23401048648a9fdcfde2f89348215c2a7",
    "kyutai/pocket-tts-without-voice-cloning (tokenizer)": "4e1e0a3e611c51c0b4ed8174fc10f32a54644303",
    "kyutai/pocket-tts-without-voice-cloning (giovanni)": "a7056f505a4a8ca72d8b5fb1440071d6f1a35739",
}

PRAYERS = {  # blind-test slug -> id in core-prayers.json
    "pater-noster": "our-father",
    "ave-maria": "hail-mary",
    "gloria-patri": "glory-be",
    "credo": "apostles-creed",
    "salve-regina": "hail-holy-queen",
}
VOICES = [*KOKORO_VOICES, "giovanni"]

CORE = Path("public/data/starter/core-prayers.json")
UNITS = Path("scripts/tts/.out/units.json")
OUT = Path("scripts/tts/.out/blind-test")
RATE, FRAME_BYTES, FRAME_SAMPLES = 24000, 144, 576  # MPEG-2 Layer III, 48 kbps CBR

# G2P output -> the symbols misaki emits for Italian (ligature affricates, U+0261).
REMAP = (("tʃ", "ʧ"), ("dʒ", "ʤ"), ("ts", "ʦ"), ("dz", "ʣ"), ("g", "\u0261"))
EXPECTED = set("abdefhijklmnoprstuvwzɛɔɲŋʃʒ\u0261ʣʤʦʧˈ ,.;:!?")


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def kokoro_phonemes(text: str, ipa: str) -> str:
    """Remap symbols and restore the punctuation latin-g2p strips."""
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
    require(not set(result) - EXPECTED, f"unexpected phonemes {set(result) - EXPECTED} in {result!r}")
    require(len(result) <= 510, f"phoneme string over 510: {len(result)}")
    return result


def italianate(text: str) -> str:
    """Respell ecclesiastical Latin so an Italian text front end reads it correctly."""
    s = unicodedata.normalize("NFD", text)
    s = unicodedata.normalize("NFC", "".join(c for c in s if not unicodedata.combining(c)))
    for pattern, repl in (
        (r"ae|oe|æ|œ", "e"), (r"ph", "f"), (r"th", "t"), (r"y", "i"),
        (r"\bmihi\b", "miki"), (r"\bnihil\b", "nikil"),
        (r"xc(?=[ei])", "csc"), (r"(?<![stx])ti(?=[aeiou])", "zi"),
    ):
        s = re.sub(
            pattern,
            lambda m, r=repl: r[0].upper() + r[1:] if m.group()[0].isupper() else r,
            s,
            flags=re.IGNORECASE,
        )
    return s


def load_lines():
    """Prayer order comes from core-prayers.json; units.json is deduped, so join on text hash."""
    require(UNITS.exists(), f"missing {UNITS}: run build-units first")
    units = {u["hash"]: u for u in json.loads(UNITS.read_text("utf-8")) if u["lang"] == "la"}
    core = json.loads(CORE.read_text("utf-8"))["prayers"]
    by_id = {p["id"]: p for p in core.values()}
    result = {}
    for slug, pid in PRAYERS.items():
        require(pid in by_id, f"prayer {pid} not in {CORE}")
        lines = []
        for line in by_id[pid]["lines"]:
            unit = units.get(sha256(line["la"].encode("utf-8")))
            require(unit and unit.get("ipa"), f"stale or missing unit for {pid}: {line['la'][:40]!r}")
            lines.append({
                "text": line["la"],
                "ipa": kokoro_phonemes(line["la"], unit["ipa"]),
                "respelled": italianate(line["la"]),
            })
        require(lines, f"no lines for {pid}")
        result[slug] = lines
    return result


def ffmpeg_command(out: Path):
    return [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
        "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
        "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "48k",
        "-ar", str(RATE), "-ac", "1", "-write_xing", "0",
        "-id3v2_version", "0", "-write_id3v1", "0", "-f", "mp3", str(out),
    ]


def inspect_mp3(path: Path):
    data = path.read_bytes()
    require(data and len(data) % FRAME_BYTES == 0, f"{path}: size {len(data)} not whole frames")
    require(b"Xing" not in data[:FRAME_BYTES] and b"Info" not in data[:FRAME_BYTES], f"{path}: Xing/Info")
    require(data[:3] != b"ID3" and data[-128:-125] != b"TAG", f"{path}: ID3 tag")
    for i in range(0, len(data), FRAME_BYTES):
        ok = data[i] == 0xFF and data[i + 1] == 0xF3 and data[i + 2] & 0xFE == 0x64 and data[i + 3] >> 6 == 3
        require(ok, f"{path}: bad frame header at byte {i}: {data[i:i + 4].hex()}")
    frames = len(data) // FRAME_BYTES
    return {"sha256": sha256(data), "bytes": len(data), "frames": frames,
            "duration_s": round(frames * FRAME_SAMPLES / RATE, 3)}


def kokoro_engine():
    """KModel only: KPipeline(lang_code='i') would construct eSpeak G2P."""
    import torch
    from huggingface_hub import hf_hub_download
    from kokoro import KModel

    def get(name):
        return hf_hub_download(repo_id=KOKORO_REPO, filename=name, revision=KOKORO_REV)

    model = KModel(repo_id=KOKORO_REPO, config=get("config.json"), model=get("kokoro-v1_0.pth")).eval()
    require(EXPECTED <= set(model.vocab), f"not in model vocab: {EXPECTED - set(model.vocab)}")
    packs = {}
    for voice, prefix in KOKORO_VOICES.items():
        path = Path(get(f"voices/{voice}.pt"))
        require(sha256(path.read_bytes()).startswith(prefix), f"{voice}.pt hash mismatch")
        packs[voice] = torch.load(path, map_location="cpu", weights_only=True)

    def speak(voice, line):
        ps = line["ipa"]
        # KModel.forward silently drops unknown symbols, so check first.
        require(not set(ps) - set(model.vocab), f"OOV in {ps!r}")
        return model(ps, packs[voice][len(ps) - 1], speed=1.0)

    return speak


def pocket_engine():
    from importlib.metadata import version
    from importlib.resources import files
    import torch
    from pocket_tts import TTSModel
    from pocket_tts.utils.utils import get_predefined_voice

    require(version("pocket-tts") == POCKET_VERSION, f"pocket-tts {version('pocket-tts')} != {POCKET_VERSION}")
    declared = files("pocket_tts").joinpath("config/italian.yaml").read_text("utf-8")
    declared += get_predefined_voice("italian", "giovanni")
    for name, rev in POCKET_PINS.items():
        require(rev in declared, f"pin drift: {name} {rev}")

    model = TTSModel.load_model(language="italian")
    require(model.sample_rate == RATE, f"pocket sample rate {model.sample_rate}")
    state = model.get_state_for_audio_prompt("giovanni")

    def speak(_voice, line):
        torch.manual_seed(0)
        # Large max_tokens: each prayer line goes through as one chunk, no sentence splitting.
        return model.generate_audio(state, line["respelled"], max_tokens=10_000)

    return speak, model.has_voice_cloning


def blind_test(lines_by_prayer):
    from importlib.metadata import version
    import numpy as np

    require(shutil.which("ffmpeg"), "ffmpeg not on PATH")
    kokoro = kokoro_engine()
    pocket, cloning = pocket_engine()
    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir(parents=True)
    silence = np.zeros(RATE, dtype="<f4")
    files_meta = []
    for slug, lines in lines_by_prayer.items():
        order = sorted(VOICES, key=lambda v: sha256(f"oremus-blind:{slug}:{v}".encode()))
        for label, voice in zip("ABC", order):
            speak = pocket if voice == "giovanni" else kokoro
            parts = []
            for index, line in enumerate(lines):
                audio = np.asarray(speak(voice, line).detach().cpu().numpy(), dtype="<f4").reshape(-1)
                ok = audio.size > RATE // 4 and np.isfinite(audio).all() and np.abs(audio).max() > 0.01
                require(ok, f"bad audio: {slug} {voice} line {index}")
                if parts:
                    parts.append(silence)
                parts.append(np.clip(audio, -1.0, 1.0))
            out = OUT / f"{slug}__{label}.mp3"
            subprocess.run(ffmpeg_command(out), input=np.concatenate(parts).tobytes(), check=True)
            files_meta.append({"file": out.name, "prayer": slug, "label": label, "voice": voice,
                               "engine": "pocket-tts" if voice == "giovanni" else "kokoro",
                               **inspect_mp3(out)})
            print(f"wrote {out} ({files_meta[-1]['duration_s']} s)", flush=True)

    require(len(files_meta) == len(PRAYERS) * len(VOICES), "incomplete output")
    meta = {
        "kokoro": {"repo": KOKORO_REPO, "revision": KOKORO_REV, "license": "Apache-2.0"},
        "pocket_tts": {"revisions": POCKET_PINS, "weights_license": "CC-BY-4.0",
                       "loaded_voice_cloning_weights": cloning},
        "versions": {p: version(p) for p in ("kokoro", "misaki", "pocket-tts", "torch", "numpy")},
        "inputs": lines_by_prayer,
        "files": files_meta,
    }
    (OUT / "blind-test-meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", "utf-8")


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--blind-test", action="store_true"); mode.add_argument("--audition-final", action="store_true"); mode.add_argument("--build-pack", action="store_true"); parser.add_argument("--speed", type=float, default=0.90); parser.add_argument("--en-voices", default=""); parser.add_argument("--la-voice", default="im_nicola"); parser.add_argument("--la-speed", type=float, default=0.90); parser.add_argument("--en-voice", default=""); parser.add_argument("--en-speed", type=float, default=0.92)
    args = parser.parse_args()
    lines = load_lines()
    if args.dry_run:
        print(f"kokoro {KOKORO_REPO}@{KOKORO_REV}")
        print(f"pocket-tts=={POCKET_VERSION}")
        for name, rev in POCKET_PINS.items():
            print(f"  {name}@{rev}")
        for slug, rows in lines.items():
            print(f"{slug}: {len(rows)} lines x {len(VOICES)} voices")
        print(" ".join(ffmpeg_command(OUT / "example.mp3")))
        return
    blind_test(lines)


if __name__ == "__main__":
    sys.exit(main())
