import importlib.util
import json
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "synthesize", Path(__file__).parents[2] / "scripts/tts/synthesize.py"
)
synth = importlib.util.module_from_spec(spec)
spec.loader.exec_module(synth)

TREASURY = json.loads(
    (Path(__file__).parents[2] / "public/data/treasury/treasury-pack.json").read_text()
)
NICENE = next(i for i in TREASURY["items"] if i["slug"] == "nicene-creed")[
    "sections"
][0]["lines"]


class ChunkingTest(unittest.TestCase):
    def test_short_input_single_pass(self):
        text = "Ave Maria, gratia plena, Dominus tecum."
        self.assertEqual(synth.chunk_text(text, lambda t: t), [text])

    def test_nicene_english_lines_fit_under_cap(self):
        # The traditional English Creed is split into three treasury rows and
        # the long middle row still chunks under the phoneme cap.
        self.assertEqual(len(NICENE["en"]), 3)
        all_chunks = []
        for text in NICENE["en"]:
            chunks = synth.chunk_text(text, lambda t: t)
            self.assertTrue(chunks)
            all_chunks.extend(chunks)
        self.assertGreater(len(all_chunks), len(NICENE["en"]))
        self.assertTrue(all(len(c) <= synth.MAX_PHONEME_TOKENS for c in all_chunks))

    def test_nicene_latin_phonemes_split_under_cap(self):
        # 1173 remapped phoneme tokens (latin-g2p) -> 3 chunks.
        phonemes = "a" * 357 + ". " + "b" * 439 + ". " + "c" * 375 + "."
        chunks = synth.chunk_text(phonemes, lambda t: t)
        self.assertEqual(len(chunks), 3)
        self.assertTrue(
            all(synth.phoneme_token_count(c) <= 508 for c in chunks)
        )

    def test_duration_outlier_fails_loudly(self):
        synth.check_duration("en", "x" * 100, 7.6)
        with self.assertRaises(RuntimeError):
            synth.check_duration("en", "x" * 100, 1.0)

    def test_stitch_mp3_frames(self):
        joined = synth.stitch_mp3_frames([b"\xff" * 144, b"\x00" * 288])
        self.assertEqual(len(joined), 432)
        with self.assertRaises(RuntimeError):
            synth.stitch_mp3_frames([b"ID3" + b"\x00" * 141])


if __name__ == "__main__":
    unittest.main()
