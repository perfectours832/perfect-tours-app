"""Developer-tool regressions; stubs do not verify any real spoken content."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/check-phrase-audio-content.py"
SPEC = importlib.util.spec_from_file_location("phrase_audio_content", SCRIPT)
tool = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(tool)


class ContentCheckTests(unittest.TestCase):
    def test_normalization_preserves_letters_and_diacritics(self):
        self.assertEqual(tool.normalize_text("  Ευχαριστώ！ "), "ευχαριστώ")
        self.assertEqual(tool.normalize_text("ＡＢＣ, １２"), "abc 12")
        self.assertNotEqual(tool.normalize_text("τότε"), tool.normalize_text("ποτε"))
        self.assertEqual(tool.compare_content("Ευχαριστώ", "ευχαριστώ.", "thank-you")["status"], "machine-match")

    def test_wrong_sentence_is_flagged_but_small_variants_are_not_certified(self):
        self.assertEqual(tool.compare_content("Καλημέρα", "Βάζει πάντα", "good_morning")["status"], "mismatch")
        self.assertEqual(tool.compare_content("Ευχαριστώ", "Ευχαριστο", "thank_you")["status"], "inconclusive")
        self.assertEqual(tool.compare_content("Thank you", "", "thank_you")["reason"], "empty-transcript")

    def test_short_yes_no_are_inconclusive_even_with_matching_text(self):
        for text, identity in [("Ναι", "yes"), ("Όχι", "no"), ("Thank you", "yes"), ("你好", "hello")]:
            with self.subTest(text=text):
                self.assertEqual(tool.compare_content(text, text, identity)["status"], "inconclusive")

    def test_diacritic_variants_need_review_without_becoming_machine_matches(self):
        for expected, recognized in [("Καλημέρα", "Καλήμερα"), ("شُكْرًا", "شكرا"),
                                     ("Labrīt", "Labrit")]:
            with self.subTest(expected=expected):
                result = tool.compare_content(expected, recognized, "thank_you")
                self.assertEqual(result["status"], "inconclusive")
                self.assertEqual(result["reason"], "diacritic-variant-needs-independent-review")
        self.assertNotEqual(tool.optional_diacritic_skeleton("কি"), tool.optional_diacritic_skeleton("কু"),
                            "Bengali vowel signs must not be stripped as optional accents")
        self.assertEqual(tool.compare_content("Καλημέρα", "Βάζει πάντα", "good_morning")["status"], "mismatch")

    def fixture(self, root):
        path = root / "assets/audio/el/test.mp3"
        path.parent.mkdir(parents=True)
        data = b"EXPLICIT SYNTHETIC TEST BYTES, NOT ACTUAL AUDIO"
        path.write_bytes(data)
        entry = {"key": "synthetic", "id": "thank_you", "native": "Ευχαριστώ",
                 "languageCode": "el", "voiceGroup": "el", "locale": "el", "provider": "TEST ONLY",
                 "url": "/assets/audio/el/test.mp3", "byteLength": len(data),
                 "sha256": hashlib.sha256(data).hexdigest()}
        return path, entry

    def test_checksum_and_static_path_must_match_before_recognition(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path, entry = self.fixture(root)
            self.assertEqual(tool.verified_asset(root, entry)[1], entry["sha256"])
            for url in ["https://example.test/a.mp3", "/assets/audio/el/../../../private.mp3", "/assets/audio/el/test.mp3?token=TEST"]:
                with self.assertRaisesRegex(ValueError, "unsafe-public-audio-path"):
                    tool.verified_asset(root, {**entry, "url": url})
            path.write_bytes(b"X" * entry["byteLength"])
            with self.assertRaisesRegex(ValueError, "registered-sha256-mismatch"):
                tool.verified_asset(root, entry)

    def test_symlink_directory_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path, entry = self.fixture(root)
            moved = root / "moved"
            path.parent.rename(moved)
            path.parent.symlink_to(moved, target_is_directory=True)
            with self.assertRaisesRegex(ValueError, "symlink-audio-path"):
                tool.verified_asset(root, entry)

    def test_sample_covers_each_source_voice_and_different_phrase_ids(self):
        entries = [{"voiceGroup": "el", "languageCode": "el", "locale": "el", "provider": "TEST ONLY", "voice": voice,
                    "id": identity, "native": native, "url": f"/{voice}/{identity}/{native}"}
                   for voice in ["A", "B"] for identity in ["good_morning", "thank_you", "where_is_the_toilet", "yes"]
                   for native in ["variant 1", "variant 2"]]
        chosen = tool.select_entries(entries, ["el"], [], 3)
        self.assertEqual(len(chosen), 6)
        for voice in ["A", "B"]:
            self.assertEqual({entry["id"] for entry in chosen if entry["voice"] == voice}, set(tool.SAMPLE_IDS))
        self.assertEqual(tool.select_entries(entries, ["fr"], [], 3), [])

    def test_stub_transcriber_records_tested_hash_and_never_native_approval(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path, entry = self.fixture(root)
            called = []
            class Stub:
                supported_languages = ["el"]
                def transcribe(self, audio, **kwargs):
                    called.append(kwargs)
                    segment = SimpleNamespace(text="Ευχαριστώ.", start=0, end=1, avg_logprob=-0.1)
                    return iter([segment]), SimpleNamespace(language="el")
            result = tool.check_entry(root, entry, Stub(), decode=lambda file: ([0], 1.2))
            self.assertEqual(result["status"], "machine-match")
            self.assertEqual(result["audioSha256"], entry["sha256"])
            self.assertFalse(result["nativeSpeakerApproved"])
            self.assertEqual(called[0]["language"], "el")
            self.assertFalse(called[0]["condition_on_previous_text"])
            self.assertEqual(result["source"]["provider"], "TEST ONLY")

    def test_unsupported_language_and_changed_bytes_cannot_be_machine_matches(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path, entry = self.fixture(root)
            no_language = SimpleNamespace(supported_languages=["en"])
            result = tool.check_entry(root, entry, no_language, decode=lambda file: self.fail("must not decode"))
            self.assertEqual(result["reason"], "recognizer-language-unsupported")
            class MutatingStub:
                supported_languages = ["el"]
                def transcribe(self, audio, **kwargs):
                    path.write_bytes(b"CHANGED DURING TEST")
                    segment = SimpleNamespace(text="Ευχαριστώ.", start=0, end=1, avg_logprob=-0.1)
                    return iter([segment]), SimpleNamespace(language="el")
            result = tool.check_entry(root, entry, MutatingStub(), decode=lambda file: ([0], 1))
            self.assertEqual(result["status"], "integrity-error")
            self.assertEqual(result["reason"], "audio-changed-during-recognition")

    def test_partial_report_does_not_claim_completion_or_approval(self):
        result = tool.summarize([{"status": "machine-match"}], 3)
        self.assertFalse(result["complete"])
        self.assertFalse(result["allSelectedMachineMatches"])
        self.assertFalse(result["nativeSpeakerApproved"])
        with tempfile.TemporaryDirectory() as folder:
            report = Path(folder) / "nested/report.json"
            tool.write_report(report, {"summary": result})
            self.assertEqual(json.loads(report.read_text())["summary"], result)
            self.assertFalse(report.with_suffix(".json.tmp").exists())

    def test_report_cannot_overwrite_catalogue_audio_or_recognizer_inputs(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            catalogue = root / "docs/catalogue.json"
            catalogue.parent.mkdir()
            catalogue.write_text("SOURCE CATALOGUE TEST ONLY")
            model = root / "model"
            model.mkdir()
            for report in [catalogue, root / "assets/audio/el/report.json", model / "report.json"]:
                with self.subTest(report=report):
                    with self.assertRaisesRegex(ValueError, "--report cannot"):
                        tool.validate_report_destination(report, catalogue, root, model)
            alias = root / "catalogue-alias.json"
            alias.symlink_to(catalogue)
            with self.assertRaisesRegex(ValueError, "source catalogue"):
                tool.validate_report_destination(alias, catalogue, root, model)
            tool.validate_report_destination(root / "docs/qa/report.json", catalogue, root, model)
            self.assertEqual(catalogue.read_text(), "SOURCE CATALOGUE TEST ONLY")

    def test_unique_report_temporary_file_never_follows_existing_tmp_symlink(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            protected = root / "protected.txt"
            protected.write_text("OWNER FILE TEST ONLY")
            report = root / "report.json"
            collision = root / "report.json.tmp"
            collision.symlink_to(protected)
            tool.write_report(report, {"testOnly": True})
            self.assertEqual(json.loads(report.read_text()), {"testOnly": True})
            self.assertEqual(protected.read_text(), "OWNER FILE TEST ONLY")
            self.assertTrue(collision.is_symlink())
            self.assertEqual(list(root.glob("report.json.*.tmp")), [])


if __name__ == "__main__":
    unittest.main()
