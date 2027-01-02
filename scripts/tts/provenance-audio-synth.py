import json
import os
import sys
from pathlib import Path

sys.path.insert(0, "scripts/tts")
import synthesize as synth  # noqa: E402

plan = json.loads(Path("/tmp/provenance-plan.json").read_text())
units = plan["units"]
out_root = Path("/tmp/newclips")
out_root.mkdir(parents=True, exist_ok=True)
if not units:
    Path("/tmp/newclips.json").write_text("[]\n")
    print("no new units")
    raise SystemExit(0)

voices = {"en": ("bm_george", 0.92), "la": ("im_nicola", 0.90)}
kokoro = synth.Kokoro()
clips = []
for index, unit in enumerate(units, 1):
    lang = unit["lang"]
    voice, speed = voices[lang]
    if lang == "la":
        audio = kokoro.latin(
            {**unit, "phonemes": synth.kokoro_phonemes(unit["text"], unit["ipa"])},
            voice,
            speed,
        )
    else:
        audio = kokoro.english(unit, voice, speed)
    synth.check_pcm(audio, f"{lang} {unit['hash']}")
    tmp = out_root / f"{unit['hash'][:16]}.tmp.mp3"
    synth.write_mp3([audio], tmp)
    info = synth.inspect_mp3(tmp)
    file_name = f"{unit['hash'][:16]}-{info['sha256'][:12]}.mp3"
    folder = f"{lang}-{voice}"
    (out_root / folder).mkdir(parents=True, exist_ok=True)
    tmp.replace(out_root / folder / file_name)
    clips.append(
        {
            "lang": lang,
            "text": unit["text"],
            "hash": unit["hash"],
            "voice": voice,
            "speed": speed,
            "file": f"{folder}/{file_name}",
            "bytes": info["bytes"],
            "duration_s": info["duration_s"],
            "frames": info["frames"],
            "sha256": info["sha256"],
        }
    )
    if index % 10 == 0 or index == len(units):
        print(f"synthesized {index}/{len(units)}", flush=True)
Path("/tmp/newclips.json").write_text(json.dumps(clips, indent=1) + "\n")
print(f"wrote {len(clips)} clips")
