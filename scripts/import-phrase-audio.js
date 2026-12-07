#!/usr/bin/env node
'use strict';

// Import completed, locally generated recordings. This script performs no
// synthesis, network requests, deployment, or changes to customer information.
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const runFile = promisify(execFile);
const LOCALE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;
const LANGUAGE = /^[a-z]{2,3}$/i;
const SHA256 = /^[a-f0-9]{64}$/;
const ASSET = /^\/assets\/audio\/([a-z]{2,3}(?:-[a-z0-9]{2,8})*)\/([a-z0-9][a-z0-9-]{0,160})\.(mp3|wav|ogg)$/i;
const PROVIDERS = new Set(['kokoro', 'silero', 'piper', 'supertonic']);
const SILERO_LANGUAGES = new Set(['ka', 'hy', 'az', 'ky', 'tg', 'uz', 'kk']);
const KOKORO_LANGUAGES = new Set(['en', 'es', 'fr', 'it', 'pt', 'hi', 'ja', 'zh']);
// This Greek release produced unrelated speech despite valid files and correct
// text/locale metadata. See docs/GREEK-AUDIO-QUALITY-2026-11-16.md.
const QUARANTINED_MODEL_HASHES = new Set(['3ca9fb3092215ee92edfc019b43feb0115ff4dfe638eb34474833ab1de840952']);
const CATALOG = 'destination-recordings-generated.js';
const PROVENANCE = 'docs/phrase-audio-generated-sources.json';
const normalizeId = value => value === 'toilet' ? 'where_is_the_toilet' : String(value || '').replace(/-/g, '_');
const languageKey = value => value === 'no' ? 'nb' : value;
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const fail = message => { throw new Error(message); };

function sourceScore(provider, language) {
  if (provider === 'silero' && SILERO_LANGUAGES.has(language)) return 400;
  if (provider === 'kokoro' && KOKORO_LANGUAGES.has(language)) return 400;
  if (provider === 'supertonic') return 350;
  if (provider === 'piper') return 300;
  return 100;
}
function https(value, field) {
  if (typeof value !== 'string') fail(`Missing ${field}`);
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) fail(`Unsafe ${field}`);
  return url.href;
}
function inferProvider(entry, filename) {
  const text = [entry.provider, entry.modelKey, entry.model, entry.sourceUrl, filename].filter(Boolean).join(' ').toLowerCase();
  return [...PROVIDERS].find(provider => text.includes(provider)) || fail(`Cannot identify provider in ${filename}`);
}
async function readJson(filename, fallback) {
  try { return JSON.parse(await fs.readFile(filename, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT' && fallback !== undefined) return fallback; throw error; }
}
async function noSymlink(filename) {
  const absolute = path.resolve(filename);
  const actual = await fs.realpath(absolute);
  if (actual !== absolute || !(await fs.lstat(absolute)).isFile()) fail(`Media must be a regular file, without symbolic links: ${filename}`);
  return absolute;
}
async function safeDestination(sourceRoot, relative) {
  const parts = relative.split('/');
  let current = sourceRoot;
  for (let index = 0; index < parts.length - 1; index++) {
    current = path.join(current, parts[index]);
    try {
      const stat = await fs.lstat(current);
      if (stat.isSymbolicLink() || !stat.isDirectory()) fail(`Unsafe output directory: ${current}`);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const filename = path.join(sourceRoot, relative);
  try { if ((await fs.lstat(filename)).isSymbolicLink()) fail(`Unsafe output file: ${filename}`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return filename;
}
function assetUrl(entry) {
  const match = ASSET.exec(entry.url || '');
  if (!match || match[1].toLowerCase() !== entry.locale.toLowerCase()) fail(`Invalid recording asset URL: ${entry.url}`);
  // A changed provider/model must get a different URL, even for identical text.
  const stem = match[2].replace(/-[a-f0-9]{8}$/, '');
  return `/assets/audio/${entry.locale}/${stem}-${entry.sha256.slice(0, 8)}.${match[3].toLowerCase()}`;
}
function validHeader(bytes, url) {
  if (url.endsWith('.wav')) return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WAVE';
  if (url.endsWith('.ogg')) return bytes.subarray(0, 4).toString() === 'OggS';
  return bytes.subarray(0, 3).toString() === 'ID3' || (bytes[0] === 255 && (bytes[1] & 224) === 224);
}
function validateFields(entry, corpus) {
  if (!entry || !SHA256.test(entry.key || '') || !SHA256.test(entry.sha256 || '')) fail('Missing recording identity or checksum');
  if (entry.contentReviewStatus !== undefined && entry.contentReviewStatus !== 'accepted') fail(`Unaccepted audio content review status: ${entry.contentReviewStatus}`);
  if (!LANGUAGE.test(entry.languageCode || '') || !LOCALE.test(entry.locale || '') ||
      languageKey(entry.languageCode) !== languageKey(entry.locale.split('-')[0])) fail(`Contradictory recording language: ${entry.key}`);
  if (!entry.native || typeof entry.native !== 'string' || entry.native.length > 6000 || !/^[a-z][a-z0-9_]*$/.test(normalizeId(entry.id))) fail(`Invalid phrase text/ID: ${entry.key}`);
  if (entry.generated !== true || entry.sourceVerified !== true || typeof entry.nativeReview !== 'boolean') fail(`Unverified source metadata: ${entry.key}`);
  if (!Number.isSafeInteger(entry.byteLength) || entry.byteLength < 64 || entry.byteLength > 5000000 ||
      !Number.isFinite(entry.durationSeconds) || entry.durationSeconds < 0.15 || entry.durationSeconds > 20 ||
      !Number.isFinite(entry.rms) || entry.rms <= 0.00001) fail(`Invalid media measurements: ${entry.key}`);
  if (typeof entry.license !== 'string' || !entry.license || /\bNC\b|\bND\b|non.?commercial|personal.?only|unknown/i.test(entry.license)) fail(`Unsupported model licence: ${entry.key}`);
  https(entry.licenseUrl, 'model licence URL'); https(entry.sourceUrl, 'model source URL');
  if (entry.datasetSourceUrl || entry.datasetLicenseUrl) {
    https(entry.datasetSourceUrl, 'voice dataset URL');
    https(entry.datasetLicenseUrl, 'voice dataset licence URL');
  }
  if (!entry.attribution || typeof entry.attribution !== 'string') fail(`Missing source attribution: ${entry.key}`);
  if (!Array.isArray(entry.appliesToLocales) || entry.appliesToLocales.some(value => !LOCALE.test(value) || languageKey(value.split('-')[0]) !== languageKey(entry.languageCode))) fail(`Invalid locale binding: ${entry.key}`);
  const original = corpus.get(entry.key);
  if (!original || original.native !== entry.native || normalizeId(original.id) !== normalizeId(entry.id) ||
      languageKey(original.languageCode) !== languageKey(entry.languageCode) ||
      entry.appliesToLocales.some(value => !original.locales.includes(value))) fail(`Recording does not match the approved current phrase corpus: ${entry.key}`);
}
function runtimeEntry(entry) {
  return {
    key: entry.key, id: normalizeId(entry.id), native: entry.native,
    languageCode: entry.languageCode, locale: entry.locale, url: entry.url,
    sha256: entry.sha256, byteLength: entry.byteLength,
    attribution: entry.attribution, license: entry.license, licenseUrl: entry.licenseUrl,
    modelLicense: entry.license, licenseScope: 'model', sourceUrl: entry.sourceUrl,
    ...(entry.datasetSourceUrl && {datasetSourceUrl: entry.datasetSourceUrl, datasetLicenseUrl: entry.datasetLicenseUrl}),
    sourceVerified: true, generated: true, preferred: true, nativeReview: entry.nativeReview,
    appliesToLocales: [...new Set(entry.appliesToLocales)].sort(),
    provider: entry.provider, voice: entry.voice || entry.speaker || entry.modelKey || entry.provider,
    modelLabel: entry.model || entry.modelKey || (entry.provider === 'silero' ? 'v5_cis_base_nostress' : entry.provider)
  };
}
function catalogSource(entries) {
  const json = JSON.stringify(entries).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `/* Generated by scripts/import-phrase-audio.js. Source/model licences are retained per entry. */\n(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.DestinationGeneratedRecordings=api;})(typeof globalThis==='object'?globalThis:this,function(){'use strict';return Object.freeze({entries:Object.freeze(${json}.map(entry=>Object.freeze(entry)))});});\n`;
}

async function importRecordings({sourceRoot = path.resolve(__dirname, '..'), manifests = [], corpusFile, dryRun = false, verifyMedia = true, preferModels = {}} = {}) {
  sourceRoot = await fs.realpath(sourceRoot);
  if (!manifests.length || !corpusFile) fail('Provide --manifest files and --corpus with the exact approved native phrase bindings');
  const corpusDocument = await readJson(corpusFile), corpus = new Map(corpusDocument.unique.map(entry => [entry.key, entry]));
  const previous = await readJson(path.join(sourceRoot, PROVENANCE), {entries: []});
  const scoreFor = entry => sourceScore(entry.provider, entry.languageCode) +
    (preferModels[entry.languageCode] && preferModels[entry.languageCode] === (entry.modelKey || entry.model || entry.speaker || entry.voice) ? 10 : 0);
  const selected = new Map();
  for (const entry of previous.entries || []) {
    validateFields(entry, corpus);
    selected.set(entry.key, {...entry, localPath: path.join(sourceRoot, entry.url.slice(1)), retained: true});
  }
  for (const declaration of manifests) {
    const separator = declaration.indexOf('=');
    const provider = separator > 0 && PROVIDERS.has(declaration.slice(0, separator)) ? declaration.slice(0, separator) : null;
    const filename = provider ? declaration.slice(separator + 1) : declaration;
    const input = await readJson(filename), entries = Array.isArray(input) ? input : input.entries;
    if (!Array.isArray(entries)) fail(`Invalid manifest array: ${filename}`);
    for (const inputEntry of entries) {
      const entry = {...inputEntry, licenseUrl: inputEntry.licenseUrl || inputEntry.proofUrl || inputEntry.sourceUrl,
        provider: provider || inferProvider(inputEntry, filename), sourceManifest: path.basename(filename)};
      validateFields(entry, corpus);
      const old = selected.get(entry.key);
      if (old) {
        const oldScore = scoreFor(old), score = scoreFor(entry);
        if (score < oldScore) continue;
        if (score === oldScore && old.provider !== entry.provider) fail(`Ambiguous equally-ranked providers for ${entry.key}`);
        if (score === oldScore && old.sha256 !== entry.sha256) fail(`Ambiguous changed recording from ${entry.provider} for ${entry.key}; use a new corpus identity or remove the explicitly superseded provenance entry first`);
      }
      selected.set(entry.key, entry);
    }
  }
  const prepared = [];
  for (const entry of selected.values()) {
    if (QUARANTINED_MODEL_HASHES.has(entry.modelSha256) || entry.modelKey === 'el_GR-rapunzelina-medium') fail(`Quarantined speech model failed content validation: ${entry.modelKey || entry.key}`);
    if (preferModels[entry.languageCode] === (entry.modelKey || entry.model || entry.speaker || entry.voice)) {
      // An explicit preferred voice also serves the other country bindings of
      // this identical phrase. Its actual voice locale remains unchanged, and
      // runtime dialect guards still apply (no inferred accent identity).
      entry.appliesToLocales = [...corpus.get(entry.key).locales];
      entry.localeBindingNote = 'Explicit preferred voice for identical native text; actual source voice locale retained.';
    }
    const localPath = await noSymlink(entry.localPath), bytes = await fs.readFile(localPath);
    const url = entry.retained ? entry.url : assetUrl(entry);
    if (bytes.length !== entry.byteLength || hash(bytes) !== entry.sha256 || !validHeader(bytes, url)) fail(`Recording bytes/checksum/format mismatch: ${entry.key}`);
    if (verifyMedia) await runFile('ffmpeg', ['-nostdin', '-v', 'error', '-i', localPath, '-f', 'null', '-'], {maxBuffer: 16384});
    const destination = await safeDestination(sourceRoot, url.slice(1));
    try { if (hash(await fs.readFile(destination)) !== entry.sha256) fail(`Refusing to overwrite a different existing asset: ${url}`); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const {localPath: omitted, retained: omittedRetained, ...proof} = entry;
    prepared.push({bytes, destination, proof: {...proof, sourceAssetUrl: proof.sourceAssetUrl || entry.url, url}, runtime: runtimeEntry({...entry, url})});
  }
  prepared.sort((a, b) => `${a.runtime.languageCode}:${a.runtime.id}:${a.runtime.native}:${a.runtime.key}`.localeCompare(`${b.runtime.languageCode}:${b.runtime.id}:${b.runtime.native}:${b.runtime.key}`));
  const runtime = prepared.map(entry => entry.runtime), entries = prepared.map(entry => entry.proof);
  const result = {recordings: prepared.length, bytes: prepared.reduce((total, entry) => total + entry.bytes.length, 0),
    languages: [...new Set(runtime.map(entry => entry.languageCode))].sort(), dryRun};
  if (dryRun) return result;
  const lock = path.join(sourceRoot, '.phrase-audio-import.lock');
  const handle = await fs.open(lock, 'wx');
  let temporary = null;
  const created = [], adjacentFiles = [], oldDocuments = new Map(), retiredAssets = new Map();
  try {
    // Validation can take time. Never discard a concurrent completed import.
    const latest = await readJson(path.join(sourceRoot, PROVENANCE), {entries: []});
    if (JSON.stringify(latest) !== JSON.stringify(previous)) fail('Generated recording provenance changed during validation; rerun the import');
    temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'pt-phrase-audio-import-'));
    for (const entry of prepared) {
      try { await fs.access(entry.destination); }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
        await fs.mkdir(path.dirname(entry.destination), {recursive: true});
        await fs.writeFile(entry.destination, entry.bytes, {flag: 'wx'});
        created.push(entry.destination);
      }
    }
    const oldEntries = previous.entries || [];
    const proofDocument = {schema: 1, generatedAt: JSON.stringify(entries) === JSON.stringify(oldEntries) ? previous.generatedAt : new Date().toISOString(),
      corpusBase: corpusDocument.base, modelLicenceNote: 'The listed licences describe the source models and datasets. Model licences are not represented as an independently verified licence of generated speech output.',
      priorities: 'Silero CIS and Kokoro supported languages; Supertonic; Piper; other permitted sources. Completed generated packs use a consistent preferred voice; original recordings remain fallback.',
      preferredModels: preferModels,
      ...result, entries};
    delete proofDocument.dryRun;
    const documents = [[PROVENANCE, JSON.stringify(proofDocument, null, 2) + '\n'], [CATALOG, catalogSource(runtime)]];
    for (const [relative, content] of documents) {
      const destination = await safeDestination(sourceRoot, relative);
      oldDocuments.set(destination, await fs.readFile(destination).catch(error => error.code === 'ENOENT' ? null : Promise.reject(error)));
      const staged = path.join(temporary, path.basename(relative));
      await fs.writeFile(staged, content);
      await fs.mkdir(path.dirname(destination), {recursive: true});
      // Rename within the destination filesystem to avoid partial JS output.
      const adjacent = destination + '.importing-' + crypto.randomBytes(6).toString('hex');
      adjacentFiles.push(adjacent);
      await fs.copyFile(staged, adjacent);
      await fs.rename(adjacent, destination);
    }
    // Retire only unchanged files owned by our preceding generated catalogue.
    // Manual source recordings and any unknown/user-modified file are preserved.
    const currentUrls = new Set(runtime.map(entry => entry.url));
    for (const old of previous.entries || []) {
      if (currentUrls.has(old.url) || !ASSET.test(old.url)) continue;
      const filename = await safeDestination(sourceRoot, old.url.slice(1));
      const bytes = await fs.readFile(filename).catch(error => error.code === 'ENOENT' ? null : Promise.reject(error));
      if (!bytes || hash(bytes) !== old.sha256) continue;
      retiredAssets.set(filename, bytes);
      await fs.rm(filename);
    }
    return result;
  } catch (error) {
    for (const [filename, bytes] of retiredAssets) await fs.writeFile(filename, bytes);
    for (const [filename, old] of oldDocuments) old === null ? await fs.rm(filename, {force: true}) : await fs.writeFile(filename, old);
    for (const filename of created) await fs.rm(filename, {force: true});
    throw error;
  } finally {
    for (const filename of adjacentFiles) await fs.rm(filename, {force: true});
    await handle.close(); await fs.rm(lock, {force: true});
    if (temporary) await fs.rm(temporary, {recursive: true, force: true});
  }
}

function argumentsFor(argv) {
  const options = {manifests: [], preferModels: {}};
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (argument === '--manifest') options.manifests.push(argv[++index] || fail('Missing manifest path'));
    else if (argument === '--corpus') options.corpusFile = argv[++index] || fail('Missing corpus path');
    else if (argument === '--source-root') options.sourceRoot = argv[++index] || fail('Missing source root');
    else if (argument === '--prefer-model') {
      const value = argv[++index] || fail('Missing language=model preference');
      const match = /^([a-z]{2,3})=([a-z0-9_-]+)$/i.exec(value);
      if (!match) fail('Invalid language=model preference');
      options.preferModels[match[1]] = match[2];
    }
    else if (argument === '--dry-run') options.dryRun = true;
    else fail(`Unknown argument: ${argument}`);
  }
  return options;
}
module.exports = {importRecordings, sourceScore, validateFields, catalogSource, argumentsFor};
if (require.main === module) importRecordings(argumentsFor(process.argv.slice(2))).then(result => process.stdout.write(JSON.stringify(result, null, 2) + '\n'))
  .catch(error => { process.stderr.write(`Phrase audio import failed: ${error.message}\n`); process.exitCode = 1; });
