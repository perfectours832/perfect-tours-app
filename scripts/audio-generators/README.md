# Local phrase-audio generation

These developer tools generated the committed MP3 library. They do not run in the app, in Netlify builds or automatically in tests. Customers do not upload recordings or need an inference service.

1. Export the exact current corpus: `node scripts/audit-phrase-audio.js --check --export-corpus /tmp/phrase-corpus.json`.
2. Install the appropriate local tool in a disposable Python environment and obtain the exact permitted model release recorded in `docs/phrase-audio-generated-sources.json`. Verify the listed model hashes. Use CPU-only packages; never install an unreviewed/noncommercial replacement to fill a missing language.
3. Generate with the matching script and its explicit `--corpus`, model-path and output-path arguments. Each manifest binds audio to exact native text and country/language aliases. The scripts retain waveform measurements, hashes and model provenance.
4. Import a completed manifest with `npm run audio:import -- --corpus /tmp/phrase-corpus.json --manifest provider=/path/to/manifest.json`. Explicit `--prefer-model language=model-key` resolves competing models; it is not a licence override.
5. Run the public build and tests. Update the coverage report with `node scripts/audit-phrase-audio.js`.

Used tools: Kokoro-ONNX 0.6.1 (Apache-2.0 source model), Piper-TTS 1.8.0 (each voice's own documented terms), Silero `v5_cis_base_nostress` (the explicit MIT exception / `LICENSE_CIS`, not its noncommercial main model), and Supertonic SDK 1.3.1 / Supertonic 3 at revision `724fb5abbf5502583fb520898d45929e62f02c0b` (OpenRAIL-M model, built-in F1 voice). Supertonic's SDK uses pinned model assets and needs no uploaded voice sample.

Kokoro and Piper require ONNX Runtime, NumPy and SoundFile. Kokoro additionally uses its documented native-language phonemizers for Japanese/Mandarin. Silero requires CPU PyTorch. Supertonic uses the official `supertonic` SDK with ONNX Runtime. All encodings use FFmpeg. Full model/voice identity is retained per output; model licences and generated-output rights are separate.

Technical decoding and signal checks are not a native-speaker pronunciation certificate. Do not change a source's country/voice identity or bypass Arabic/Cantonese/Spanish guards to increase a count. Unknown-language autodetection is not treated as verified support for another language.

Greek uses Supertonic with explicit `--groups el`. The former Piper `el_GR-rapunzelina-medium` release is quarantined after comparative content checks found unrelated speech; do not restore it to the voice list. See `docs/GREEK-AUDIO-QUALITY-2026-11-16.md` for evidence, the model hash and the limits of automated recognition.

Piper now runs directly without shadowing its installed `piper` package. Optional per-voice `lengthScale` and `paddingSeconds` settings are bounded and retained in the manifest; these control model synthesis duration and short silence at the edges, not a post-production pitch change. New output retains the exact config hash and pinned source revision when supplied. Changing settings requires fresh content review; a slower rendering does not itself prove correct words.

Run `scripts/check-phrase-audio-content.py` with an existing local recognizer before accepting new models. The 26 November Bengali/Icelandic/Urdu synthetic candidates, including the slower Urdu rendering, remain **withheld** in a developer-only review bundle; they have not been added to this approved generator voice list or the runtime catalogue. Four separately sourced human recordings were added instead. See `docs/AUDIO-CONTENT-FOLLOWUP-2026-11-26.md`.
