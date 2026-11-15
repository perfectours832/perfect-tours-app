'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {phrases, parseArgs, mp3Bytes, generate} = require('../scripts/generate-georgian-audio');

test('manifest includes all 13 Georgian phrases with stable unique filenames', () => {
  const items = phrases();
  assert.equal(items.length, 13);
  assert.equal(new Set(items.map(x => x.filename)).size, 13);
  assert.equal(items[0].native, 'გამარჯობა');
  assert.equal(items[0].filename, 'hello.mp3');
});

test('dry-run does not need an API key, generate audio or contact network', async () => {
  const fakeRequest = () => { throw Error('Network should never be used in dry-run'); };
  const result = await generate(parseArgs(['--all']), {request: fakeRequest});
  assert.equal(result.mode, 'dry-run');
  assert.equal(result.items.length, 13);
  assert.equal((await generate(parseArgs([]), {request: fakeRequest})).items.length, 1);
});

test('explicit paid generation requires a voice ID and secure API key', async () => {
  assert.throws(() => parseArgs(['--run']), /voice ID/);
  assert.throws(() => parseArgs(['--all', '--limit=2']), /Ambiguous/);
  assert.throws(() => parseArgs(['--limit=0']), /Invalid/);
  await assert.rejects(generate(parseArgs(['--run', '--voice=voice-123']), {apiKey: ''}), /API_KEY/);
});

test('mock generation writes only a candidate file, never marks it reviewed or calls paid APIs for the next phrase', async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'speechma-audio-test-'));
  t.after(() => fs.rm(folder, {recursive: true, force: true}));
  const payload = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(512, 0)]);
  const calls = [];
  const request = async (url, opts) => {
    calls.push({url, opts});
    if (url.includes('/voices')) {
      return {ok: true, json: async () => ({voices: [{voice_id: 'voice-123', locale: 'ka-GE'}]})};
    }
    return {ok: true, status: 200, headers: {get: key => key === 'content-type' ? 'audio/mpeg' : null},
      arrayBuffer: async () => payload};
  };
  const options = parseArgs(['--run', '--voice=voice-123']);
  const first = await generate(options, {request, apiKey: 'dummy-test-only', output: folder});
  assert.equal(first.mode, 'generated-unreviewed-candidates');
  assert.deepEqual(first.completed, ['hello']);
  assert.deepEqual(await fs.readFile(path.join(folder, 'hello.mp3')), payload);
  assert.equal(calls.length, 2);
  assert.equal(JSON.parse(calls[1].opts.body).text, 'გამარჯობა');
  const again = await generate(options, {request, apiKey: 'dummy-test-only', output: folder});
  assert.deepEqual(again.skipped, ['hello']);
  assert.equal(calls.length, 3, 'Existing file is not regenerated or billed again');
  assert.equal(mp3Bytes(Buffer.from('<!doctype html>')), false);
});
