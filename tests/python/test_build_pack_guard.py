import os, pathlib, sys, unittest
sys.path.insert(0, "scripts/tts")
os.environ.pop("OREMUS_TTS_SANDBOX", None)
import synthesize
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Guard(unittest.TestCase):
    def test_refuses_wipe(self):
        before = sorted(str(p) for p in pathlib.Path("public/audio/tts").rglob("*.mp3"))
        with self.assertRaises(Exception):
            synthesize.build_pack([], "im_nicola", 0.9, ["bm_george"], 0.92)
        after = sorted(str(p) for p in pathlib.Path("public/audio/tts").rglob("*.mp3"))
        self.assertEqual(before, after)
        self.assertEqual(len(after), 2198)

class ExorcismPrepGuardTest(unittest.TestCase):
    def test_exorcism_prep_guards(self):
        manifests = list((ROOT / "src/lib/tts").glob("manifest*.json"))
        self.assertEqual(len(manifests), 9)
        synth = (ROOT / ".github/workflows/tts-synthesize-packs.yml").read_text()
        importer = (ROOT / ".github/workflows/tts-import-artifacts.yml").read_text()
        builder = (ROOT / "scripts/tts/build-new-pack-units.ts").read_text()
        for text in (synth, importer, builder):
            self.assertIn("manifest-rites.json", text) if text is not importer else None
        self.assertIn("manifest-exorcism.json", synth)
        self.assertIn("- exorcism", synth)
        self.assertIn("EXPECTED_TOTAL_NEW_UNITS = 809", synth)
        self.assertIn("exorcism: 809", synth)
        self.assertIn("rite-major-exorcism", synth)
        self.assertIn("latinIpaWithFallback", synth)
        self.assertIn("2198", importer)
        self.assertIn("2240", importer)
        self.assertIn("exorcism", importer)
        self.assertNotIn("1091", synth + importer)
        self.assertNotIn("1133", synth + importer)

if __name__ == "__main__":
    unittest.main()
