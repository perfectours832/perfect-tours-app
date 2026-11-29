# Local phrase-audio content checks

Codec, nonzero signal, checksums and playback events establish that a recording can play. They do not establish which words it says. The former Greek Piper defect demonstrated the difference; see `GREEK-AUDIO-QUALITY-2026-11-16.md`.

`scripts/check-phrase-audio-content.py` is a developer-only comparison tool. It reads the committed generated-source catalogue, verifies each selected public audio file's exact SHA-256 and size, decodes it through FFmpeg to 16kHz PCM, and runs a previously downloaded local faster-whisper model with an explicit language. It never downloads a model, contacts a paid inference API, generates replacements or modifies app/customer data.

Supply an existing local model and a disposable Python environment with `faster-whisper` and NumPy installed. These are not app/runtime dependencies. The local model directory must contain `model.bin`; the report fingerprints that model and its local configuration/tokenizer files.

```sh
/tmp/pt-audio-qa-venv/bin/python scripts/check-phrase-audio-content.py \
  --model-dir /tmp/pt-audio-models/whisper-tiny \
  --languages el \
  --sample-per-language 3 \
  --report /tmp/greek-content-report.json
```

Omit `--sample-per-language` to check every matching recording. Omit `--languages` to select all generated language groups. `--ids hello thank_you where_is_the_toilet` narrows the phrase selection; hyphenated IDs also work. Sampling prioritizes the morning greeting, thanks and the longer toilet question, selecting different phrase IDs for **each language/source voice**, so a second source voice is not silently skipped. Sampling is not full-pack verification. Unsupported recognizer languages are recorded as inconclusive and never spoken/transcribed using a different language. Norwegian/Bokmål uses Whisper's documented `no` language code; this does not certify regional pronunciation.

Each result retains expected native text, transcript, normalized text, source model/voice identity, exact tested audio hash, decoded duration and recognition segments. A checkpoint report is written atomically after every recording using an exclusively created unique temporary file. The output cannot overwrite the source catalogue or be placed inside source `assets/audio` or the recognizer model directory, including through a symlink. Reports under `docs/qa` are permitted. The catalogue hash binds the run to its source list. Changing bytes during recognition produces an integrity error.

The comparison ignores Unicode typography, punctuation, whitespace and case, while retaining letters and diacritics for successful matches. Version `unicode-exact-with-inconclusive-diacritics-v2` additionally marks Latin/Greek accent-only differences or Arabic vowel-mark-only differences as **inconclusive**. It does not turn them into matches, strip other scripts' vowel signs, transliterate, or use a prompt containing the expected phrase. Existing reports retain their original classifications; the version is written into new reports. It distinguishes:

- **machine-match:** normalized expected and recognized text agree. This is an automated text match only.
- **mismatch:** normalized recognition differs and is below the conservative character-similarity threshold. Even an accent-only difference can fall below this threshold in a short word; investigate the actual transcript with suitable human controls or a stronger recognizer before replacing a pack.
- **inconclusive:** empty transcript, unsupported language, short yes/no, very short text, recognition error, accent/vowel-mark-only variation or a small possible spelling variant. This is not a pass.
- **integrity-error:** unsafe path, symlink, missing/altered file or checksum/size mismatch. Recognition must not validate unregistered bytes.

Exit code `0` means every selected recording produced a machine text match, `1` indicates an integrity/runtime failure, and `2` means the completed report includes mismatches or inconclusive results (or the command's arguments were invalid). None is an independent native-speaker accent certificate, physical-phone speaker test or licence approval. Tiny ASR is particularly unreliable for one-word replies and some languages; do not replace audio merely to satisfy its transcript. Human-control comparisons remain necessary when diagnosing defects.

Run developer-tool regressions with:

```sh
python3 test/phrase_audio_content_test.py
```

Those tests use explicit synthetic bytes and stub transcripts to exercise safeguards and reporting. They do not claim to verify any real spoken words. Actual content-check results must come from running the tool with the real registered recordings and local recognizer.
