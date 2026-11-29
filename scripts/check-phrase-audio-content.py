#!/usr/bin/env python3
"""Compare shipped public phrase audio with local ASR; never certify pronunciation.

This developer-only tool does not generate audio, download models, contact an
inference service or modify the recording catalogue. Install faster-whisper and
NumPy separately, and supply a previously downloaded model directory explicitly.
"""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
from difflib import SequenceMatcher
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unicodedata


ROOT = Path(__file__).resolve().parents[1]
ASSET = re.compile(r"/assets/audio/[a-z]{2,3}(?:-[a-z0-9]{2,8})*/[a-z0-9][a-z0-9-]*\.(?:mp3|wav|ogg)", re.I)
SAMPLE_IDS = ("good_morning", "thank_you", "where_is_the_toilet")
SHORT_IDS = {"yes", "no"}
COMPARISON_VERSION = "unicode-exact-with-inconclusive-diacritics-v2"
SOURCE_FIELDS = ("provider", "model", "modelKey", "modelSha256", "modelHashes",
                 "modelRevision", "voice", "speaker", "locale", "styleSha256")


def sha256(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def canonical_id(value):
    value = str(value or "").replace("-", "_")
    return "where_is_the_toilet" if value == "toilet" else value


def normalize_text(value):
    """Ignore typography/case, preserving meaningful diacritics and letters."""
    normalized = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return " ".join("".join(ch if unicodedata.category(ch)[0] in "LMN" else " "
                            for ch in normalized).split())


def optional_diacritic_skeleton(value):
    """For review classification only, never for a successful text match.

    Latin/Greek accents and Arabic vowel-reading marks are commonly omitted or
    shifted by ASR. Keep other scripts' vowel signs and the actual base letters.
    Even these optional-mark differences can change meaning/pronunciation, so a
    matching skeleton is inconclusive rather than an approval.
    """
    return "".join(ch for ch in unicodedata.normalize("NFD", value)
                   if not (0x0300 <= ord(ch) <= 0x036F
                           or 0x064B <= ord(ch) <= 0x065F or ord(ch) == 0x0670))


def compare_content(expected, recognized, phrase_id):
    expected, recognized = normalize_text(expected), normalize_text(recognized)
    score = round(SequenceMatcher(None, expected, recognized, autojunk=False).ratio(), 4)
    common = {"normalizedExpected": expected, "normalizedRecognized": recognized,
              "characterSimilarity": score}
    if not expected:
        return {**common, "status": "inconclusive", "reason": "missing-expected-text"}
    if canonical_id(phrase_id) in SHORT_IDS or len(expected.replace(" ", "")) <= 3:
        return {**common, "status": "inconclusive", "reason": "short-utterance-needs-independent-review"}
    if not recognized:
        return {**common, "status": "inconclusive", "reason": "empty-transcript"}
    if expected == recognized:
        return {**common, "status": "machine-match", "reason": "normalized-text-match"}
    if optional_diacritic_skeleton(expected) == optional_diacritic_skeleton(recognized):
        return {**common, "status": "inconclusive", "reason": "diacritic-variant-needs-independent-review"}
    if score >= 0.85:
        return {**common, "status": "inconclusive", "reason": "possible-spelling-or-recognition-variant"}
    return {**common, "status": "mismatch", "reason": "recognized-content-differs-review-required"}


def verified_asset(root, entry):
    url = entry.get("url", "")
    if not isinstance(url, str) or not ASSET.fullmatch(url):
        raise ValueError("unsafe-public-audio-path")
    root = Path(root).resolve()
    filename = root / url.lstrip("/")
    # Reject a symlink at any component, including an audio-directory symlink.
    relative = filename.relative_to(root)
    current = root
    for component in relative.parts:
        current /= component
        if current.is_symlink():
            raise ValueError("symlink-audio-path")
    if not filename.is_file():
        raise ValueError("missing-audio-file")
    if filename.stat().st_size != entry.get("byteLength"):
        raise ValueError("registered-byte-length-mismatch")
    actual = sha256(filename)
    if actual != entry.get("sha256"):
        raise ValueError("registered-sha256-mismatch")
    return filename, actual


def source_identity(entry):
    return {key: entry[key] for key in SOURCE_FIELDS if key in entry}


def select_entries(entries, languages, phrase_ids, sample_per_language):
    languages = set(languages or [])
    ids = {canonical_id(value) for value in phrase_ids or []}
    chosen = [entry for entry in entries
              if (not languages or entry.get("languageCode") in languages or entry.get("voiceGroup") in languages)
              and (not ids or canonical_id(entry.get("id")) in ids)]
    chosen.sort(key=lambda entry: (entry.get("voiceGroup", entry.get("languageCode", "")),
                                   canonical_id(entry.get("id")), entry.get("native", ""), entry.get("url", "")))
    if not sample_per_language:
        return chosen
    # Different source models/voices in the same language need separate samples.
    groups = defaultdict(list)
    for entry in chosen:
        group = (entry.get("voiceGroup", entry.get("languageCode")),
                 json.dumps(source_identity(entry), sort_keys=True, ensure_ascii=False))
        groups[group].append(entry)
    selected = []
    for group in sorted(groups):
        candidates = groups[group]
        priority = sorted(candidates, key=lambda entry: (
            SAMPLE_IDS.index(canonical_id(entry.get("id"))) if canonical_id(entry.get("id")) in SAMPLE_IDS else len(SAMPLE_IDS),
            canonical_id(entry.get("id")), entry.get("native", "")))
        seen_ids, unique = set(), []
        for entry in priority:
            identity = canonical_id(entry.get("id"))
            if identity not in seen_ids:
                seen_ids.add(identity)
                unique.append(entry)
        selected.extend(unique[:sample_per_language])
    return selected


def recognizer_language(entry):
    language = entry.get("languageCode", "")
    # Whisper calls the Norwegian/Bokmal recognizer 'no'. No dialect claims follow.
    return {"nb": "no"}.get(language, language)


def decode_audio(filename):
    import numpy as np
    decoded = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(filename),
                              "-f", "f32le", "-ac", "1", "-ar", "16000", "pipe:1"],
                             check=True, capture_output=True, timeout=45)
    audio = np.frombuffer(decoded.stdout, dtype="<f4").copy()
    if not len(audio) or not np.isfinite(audio).all():
        raise ValueError("empty-or-nonfinite-decoded-audio")
    return audio, len(audio) / 16000


def check_entry(root, entry, model, decode=decode_audio):
    record = {"key": entry.get("key"), "id": canonical_id(entry.get("id")),
              "languageCode": entry.get("languageCode"), "voiceGroup": entry.get("voiceGroup"),
              "url": entry.get("url"), "expected": entry.get("native", ""),
              "registeredSha256": entry.get("sha256"), "source": source_identity(entry),
              "nativeSpeakerApproved": False}
    try:
        filename, actual_hash = verified_asset(root, entry)
        record.update({"audioSha256": actual_hash, "byteLength": filename.stat().st_size})
    except (OSError, ValueError) as error:
        return {**record, "status": "integrity-error", "reason": str(error)}
    language = recognizer_language(entry)
    record["recognizerLanguage"] = language
    if language not in model.supported_languages:
        return {**record, "status": "inconclusive", "reason": "recognizer-language-unsupported"}
    try:
        audio, duration = decode(filename)
        record["decodedDurationSeconds"] = round(duration, 4)
        segments, info = model.transcribe(audio, language=language, task="transcribe",
                                          beam_size=5, temperature=0, vad_filter=False,
                                          condition_on_previous_text=False)
        segments = list(segments)
        transcript = " ".join(segment.text.strip() for segment in segments).strip()
        record["recognized"] = transcript
        record["segments"] = [{"start": round(segment.start, 3), "end": round(segment.end, 3),
                                "text": segment.text, "avgLogprob": round(segment.avg_logprob, 4)}
                               for segment in segments]
        record["reportedRecognizerLanguage"] = info.language
        if sha256(filename) != actual_hash:
            return {**record, "status": "integrity-error", "reason": "audio-changed-during-recognition"}
        return {**record, **compare_content(entry.get("native"), transcript, entry.get("id"))}
    except Exception as error:
        return {**record, "status": "inconclusive", "reason": "recognition-or-decode-error",
                "errorType": type(error).__name__}


def write_report(filename, report):
    filename = Path(filename)
    filename.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    temporary = None
    try:
        # Never reuse report+'.tmp': it might already belong to another task or
        # be a symlink. NamedTemporaryFile creates a unique, exclusive file.
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=filename.parent,
                                         prefix=filename.name + ".", suffix=".tmp", delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(payload)
        temporary.replace(filename)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def validate_report_destination(report, catalogue, source_root, model_dir):
    destination = Path(report).resolve()
    if destination == Path(catalogue).resolve():
        raise ValueError("--report cannot overwrite the source catalogue")
    if destination.is_relative_to((Path(source_root).resolve() / "assets/audio").resolve()):
        raise ValueError("--report cannot be inside source assets/audio")
    if destination.is_relative_to(Path(model_dir).resolve()):
        raise ValueError("--report cannot be inside the recognizer model directory")
    if destination.is_dir():
        raise ValueError("--report must name a file, not a directory")


def summarize(records, selected_count):
    counts = Counter(record["status"] for record in records)
    return {"selected": selected_count, "checked": len(records), "statusCounts": dict(sorted(counts.items())),
            "complete": len(records) == selected_count,
            "allSelectedMachineMatches": bool(records) and len(records) == selected_count
                and counts.get("machine-match") == selected_count,
            "nativeSpeakerApproved": False}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, default=ROOT)
    parser.add_argument("--catalogue", type=Path, help="Defaults to generated source provenance JSON")
    parser.add_argument("--model-dir", type=Path, required=True, help="Existing local faster-whisper model; never downloaded")
    parser.add_argument("--languages", nargs="+", help="Exact language codes or corpus voice groups")
    parser.add_argument("--ids", nargs="+", help="Exact phrase IDs (hyphens/underscores accepted)")
    parser.add_argument("--sample-per-language", type=int, default=0,
                        help="Check N different phrase IDs per language/source voice; prioritize greeting, thanks, longer question")
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args(argv)
    if args.sample_per_language < 0:
        parser.error("--sample-per-language must be nonnegative")
    model_dir = args.model_dir.resolve()
    if not model_dir.is_dir() or not (model_dir / "model.bin").is_file():
        parser.error("--model-dir must contain an existing local faster-whisper model.bin")
    catalogue = args.catalogue or args.source_root / "docs/phrase-audio-generated-sources.json"
    try:
        validate_report_destination(args.report, catalogue, args.source_root, model_dir)
    except ValueError as error:
        parser.error(str(error))
    entries = json.loads(catalogue.read_text(encoding="utf-8"))["entries"]
    selected = select_entries(entries, args.languages, args.ids, args.sample_per_language)
    if not selected:
        parser.error("No registered audio matches the requested selection")
    from faster_whisper import WhisperModel
    model = WhisperModel(str(model_dir), device="cpu", compute_type="int8", cpu_threads=2,
                         num_workers=1, local_files_only=True)
    model_files = [file for file in sorted(model_dir.iterdir())
                   if file.is_file() and file.name in {"model.bin", "config.json", "tokenizer.json", "vocabulary.txt", "vocabulary.json"}]
    report = {"schema": 1, "comparisonVersion": COMPARISON_VERSION,
              "generatedAt": datetime.now(timezone.utc).isoformat(),
              "method": "Local faster-whisper CPU int8, explicit language, 16kHz PCM; automated text comparison only",
              "limitation": "Neither machine matches nor successful playback certify native pronunciation; review mismatches with controls before replacement.",
              "recognizer": {"name": model_dir.name, "filesSha256": {file.name: sha256(file) for file in model_files}},
              "catalogueSha256": sha256(catalogue),
              "selection": {"languages": args.languages, "ids": args.ids, "samplePerLanguageSourceVoice": args.sample_per_language},
              "records": []}
    report["summary"] = summarize([], len(selected))
    write_report(args.report, report)
    for entry in selected:
        record = check_entry(args.source_root, entry, model)
        report["records"].append(record)
        report["summary"] = summarize(report["records"], len(selected))
        write_report(args.report, report)
        print(json.dumps({"language": record["languageCode"], "id": record["id"], "status": record["status"]}, ensure_ascii=False), flush=True)
    print(json.dumps(report["summary"], ensure_ascii=False), flush=True)
    if any(record["status"] == "integrity-error" for record in report["records"]):
        return 1
    return 0 if report["summary"]["allSelectedMachineMatches"] else 2


if __name__ == "__main__":
    sys.exit(main())
