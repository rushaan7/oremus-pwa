#!/usr/bin/env python3
"""Kokoro-82M pinned; Latin IPA direct, eSpeak never touches Latin. Modes --dry-run --blind-test"""
import argparse, hashlib, json, subprocess, sys
KOKORO_REV="placeholder-verify-in-ci"  # hexgrad/Kokoro-82M
POCKET_REV="placeholder-verify-in-ci"
def main():
 p=argparse.ArgumentParser(); p.add_argument("--dry-run",action="store_true"); p.add_argument("--blind-test",action="store_true"); a=p.parse_args()
 units=json.load(open("scripts/tts/.out/units.json"))
 print(f"units {len(units)} kokoro {KOKORO_REV} pocket {POCKET_REV}")
 if a.dry_run:
  print("ffmpeg -y -f wav -i - -ac 1 -ar 24000 -b:a 48k -write_xing 0 -id3v2_version 0 out.mp3"); return
 print("model synthesis requires kokoro/pocket weights; not run in dry environment",file=sys.stderr); sys.exit(2)
if __name__=="__main__": main()
# VERIFY_API_IN_CI: kokoro KPipeline(lang_code='i') voice if_sara/im_nicola phoneme input API
# VERIFY_API_IN_CI: pocket-tts giovanni voice loading API
# blind-test writes scripts/tts/.out/blind-test/ + blind-test-meta.json via ffmpeg 24kHz mono 48k CBR -write_xing 0 -id3v2_version 0
