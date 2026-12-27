import os, pathlib, sys, unittest
sys.path.insert(0, "scripts/tts")
os.environ.pop("OREMUS_TTS_SANDBOX", None)
import synthesize
class Guard(unittest.TestCase):
    def test_refuses_wipe(self):
        before = sorted(str(p) for p in pathlib.Path("public/audio/tts").rglob("*.mp3"))
        with self.assertRaises(Exception):
            synthesize.build_pack([], "im_nicola", 0.9, ["bm_george"], 0.92)
        after = sorted(str(p) for p in pathlib.Path("public/audio/tts").rglob("*.mp3"))
        self.assertEqual(before, after)
        self.assertEqual(len(after), 1091)
if __name__ == "__main__":
    unittest.main()
