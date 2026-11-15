'use strict';

// OFFLINE by default. One explicit --run starts paid Speechma API requests.
// This tool never approves recordings or writes credentials to the repository.
const fs = require('node:fs/promises');
const path = require('node:path');
const catalog = require('../destination-guides-data');

const API = 'https://speechma.com/api/v1';
const OUTPUT = path.resolve(__dirname, '../artifacts/speechma-candidates/ka-GE');
const RATE_DELAY_MS = 40_000; // Starter: up to 100 API calls/hour, plus voice lookup.

function phrases() {
  const georgia = catalog.guides.find(item => item.code === 'GE');
  if (!georgia || !Array.isArray(georgia.phrases)) throw new Error('Georgian phrasebook missing');
  return georgia.phrases.map(item => {
    if (!/^[a-z][a-z0-9-]*$/.test(item.id) || !item.native || typeof item.native !== 'string') {
      throw new Error('Invalid Georgian phrase or filename');
    }
    return Object.freeze({id: item.id, native: item.native, filename: item.id + '.mp3'});
  });
}

function parseArgs(argv) {
  const run = argv.includes('--run');
  const all = argv.includes('--all');
  const voices = argv.filter(x => x.startsWith('--voice='));
  const limits = argv.filter(x => x.startsWith('--limit='));
  if (voices.length > 1 || limits.length > 1 || (all && limits.length)) throw new Error('Ambiguous options');
  const voice = voices[0]?.slice(8) || '';
  const limit = all ? Number.MAX_SAFE_INTEGER : limits.length ? Number(limits[0].slice(8)) : 1;
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('Invalid --limit');
  if (run && !/^[a-z0-9][a-z0-9-]{2,80}$/i.test(voice)) {
    throw new Error('To generate audio, specify the official voice ID using --voice=<id>');
  }
  if (argv.some(x => !/^(--run|--all|--voice=[^\s]+|--limit=\d+)$/.test(x))) {
    throw new Error('Unknown option');
  }
  return {run, voice, limit};
}

function mp3Bytes(bytes) {
  // MP3 files can start with ID3 tags or MPEG frame sync. Reject JSON/HTML error pages.
  return bytes.length >= 256 &&
    (bytes.subarray(0, 3).toString('ascii') === 'ID3' ||
      (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));
}

async function generate(options, dependencies = {}) {
  const selected = phrases().slice(0, options.limit);
  if (!options.run) return {mode: 'dry-run', items: selected, note: 'No network requests or billing'};
  const key = dependencies.apiKey ?? process.env.SPEECHMA_API_KEY;
  if (!key || !String(key).trim()) throw new Error('SPEECHMA_API_KEY must be configured securely before --run');
  const request = dependencies.request || fetch;
  const sleep = dependencies.sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const output = dependencies.output || OUTPUT;
  const headers = {'X-API-Key': key};
  const voicesResponse = await request(API + '/voices?language=Georgian', {headers});
  if (!voicesResponse.ok) throw new Error('Could not read Georgian voices from Speechma API');
  const available = await voicesResponse.json();
  const chosen = Array.isArray(available.voices) && available.voices.find(item =>
    item.voice_id === options.voice && item.locale?.toLowerCase() === 'ka-ge');
  if (!chosen) throw new Error('Selected Speechma voice is not verified as Georgian ka-GE');
  await fs.mkdir(output, {recursive: true});
  const completed = [], skipped = [];
  for (const [index, phrase] of selected.entries()) {
    const filepath = path.join(output, phrase.filename);
    try { await fs.stat(filepath); skipped.push(phrase.id); continue; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    // Never generate all phrases until the sample voice has been reviewed.
    if (index > 0) await sleep(RATE_DELAY_MS);
    const response = await request(API + '/tts', {
      method: 'POST',
      headers: {...headers, 'Content-Type': 'application/json'},
      body: JSON.stringify({text: phrase.native, voice: options.voice})
    });
    if (!response.ok || !/^audio\/(mpeg|mp3)$/i.test(response.headers.get('content-type')?.split(';')[0]?.trim() || '')) {
      throw new Error('Speechma failed to generate ' + phrase.id + ' (status ' + response.status + ')');
    }
    const sizeHeader = Number(response.headers.get('content-length'));
    if (sizeHeader > 2_000_000) throw new Error('Audio too large: ' + phrase.id);
    const audio = Buffer.from(await response.arrayBuffer());
    if (!mp3Bytes(audio) || audio.length > 2_000_000) throw new Error('Unexpected audio data: ' + phrase.id);
    await fs.writeFile(filepath, audio, {flag: 'wx'});
    completed.push(phrase.id);
  }
  return {mode: 'generated-unreviewed-candidates', voice: chosen.voice_id, completed, skipped, output};
}

if (require.main === module) {
  (async () => {
    const result = await generate(parseArgs(process.argv.slice(2)));
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  })().catch(error => {
    process.stderr.write('Audio generation failed: ' + error.message + '\n');
    process.exitCode = 1;
  });
}

module.exports = {phrases, parseArgs, mp3Bytes, generate};
