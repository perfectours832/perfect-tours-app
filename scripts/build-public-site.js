'use strict';

// Publish only the browser's runtime dependencies. This is not source encryption:
// JavaScript delivered to a browser remains readable by that browser's user.
const fs = require('node:fs/promises');
const path = require('node:path');

const PUBLIC_ENTRIES = Object.freeze([
  'index.html', 'admin.html', 'client.html', 'index-new.html', 'password.html',
  '404.html', 'offline.html', 'sw.js', 'app.webmanifest', 'release.json',
  '_headers', '_redirects', 'robots.txt',
  'offline-dictionary/index.html', 'offline-dictionary/app.js',
  'offline-dictionary/style.css', 'offline-dictionary/sw.js', 'offline-dictionary/config.js'
]);
// Owner demo pages: published only in Netlify Deploy Previews, never in production.
// The fictional Peru, Sweden and New Zealand acceptance pages are among them.
const PREVIEW_ONLY_ENTRIES = Object.freeze(['peru-demo.html', 'sweden-demo.html', 'new-zealand-demo.html', 'up-next-demo.html']);
const ENTRY_SET = new Set([...PUBLIC_ENTRIES, ...PREVIEW_ONLY_ENTRIES]);
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg']);
const AUDIO_LOCALE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;
const AUDIO_FILE = /^[a-z0-9][a-z0-9-]*\.(?:mp3|ogg|wav)$/i;
const FORBIDDEN_DIRECTORIES = new Set(['docs', 'test', 'tests', 'scripts', 'supabase', 'netlify', 'node_modules', 'artifacts', 'test-results']);
const SENSITIVE_ROOT_FILES = new Set(['secrets.js', 'secret.js', 'credentials.js', 'config.local.js']);
const BUILD_ORIGIN = 'https://public-build.invalid';

function fail(message) { throw new Error(message); }
function inside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}
function htmlDecode(value) {
  const entities = {amp: '&', quot: '"', apos: "'", lt: '<', gt: '>'};
  return value.replace(/&(?:#(\d+)|#x([a-f\d]+)|(amp|quot|apos|lt|gt));/gi, (whole, decimal, hex, named) => {
    if (named) return entities[named.toLowerCase()];
    const point = Number.parseInt(decimal || hex, decimal ? 10 : 16);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });
}
function referencePath(from, value) {
  const reference = htmlDecode(value).trim();
  if (!reference || reference.startsWith('#') || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(reference)) return null;
  const rawPath = reference.split(/[?#]/, 1)[0];
  let decoded;
  try { decoded = decodeURIComponent(rawPath); }
  catch (_) { fail(`Malformed local URL in ${from}: ${reference}`); }
  if (/[\\\u0000-\u001f\u007f]/.test(decoded) || decoded.split('/').includes('..')) {
    fail(`Unsafe local path in ${from}: ${reference}`);
  }
  const url = new URL(reference, `${BUILD_ORIGIN}/${from}`);
  let filename;
  try { filename = decodeURIComponent(url.pathname).replace(/^\/+/, ''); }
  catch (_) { fail(`Malformed local URL in ${from}: ${reference}`); }
  if (!filename || filename.endsWith('/')) filename += 'index.html';
  return filename;
}
function allowed(filename) {
  const parts = filename.split('/');
  if (parts.some(part => !part || part.startsWith('.') || FORBIDDEN_DIRECTORIES.has(part))) return false;
  if (ENTRY_SET.has(filename)) return true;
  const extension = path.posix.extname(filename).toLowerCase();
  if (parts.length === 1) {
    return !SENSITIVE_ROOT_FILES.has(filename.toLowerCase()) &&
      (['.js', '.css'].includes(extension) || IMAGE_EXTENSIONS.has(extension));
  }
  return (parts.length >= 3 && parts[0] === 'assets' && parts[1] === 'destinations' && IMAGE_EXTENSIONS.has(extension)) ||
    (parts.length === 4 && parts[0] === 'assets' && parts[1] === 'audio' &&
      AUDIO_LOCALE.test(parts[2]) && AUDIO_FILE.test(parts[3]));
}
async function regularFile(sourceRoot, filename) {
  const absolute = path.resolve(sourceRoot, filename);
  if (!inside(sourceRoot, absolute)) fail(`Public file escapes source directory: ${filename}`);
  let current = sourceRoot;
  const parts = filename.split('/');
  for (let index = 0; index < parts.length; index++) {
    current = path.join(current, parts[index]);
    let status;
    try { status = await fs.lstat(current); }
    catch (_) { fail(`Missing public dependency: ${filename}`); }
    if (status.isSymbolicLink()) fail(`Public dependencies must not be symbolic links: ${filename}`);
    if (index < parts.length - 1 && !status.isDirectory()) fail(`Invalid public dependency path: ${filename}`);
    if (index === parts.length - 1 && !status.isFile()) fail(`Public dependency is not a regular file: ${filename}`);
  }
  return absolute;
}
function cssReferences(content) {
  // Ignore non-executing comments without mistaking comment-like text inside a
  // quoted URL/data URI for a CSS comment.
  let css = '', quote = '';
  for (let index = 0; index < content.length; index++) {
    const character = content[index];
    if (quote) {
      css += character;
      if (character === '\\' && index + 1 < content.length) css += content[++index];
      else if (character === quote) quote = '';
    } else if (character === '"' || character === "'") { quote = character; css += character; }
    else if (character === '/' && content[index + 1] === '*') {
      const end = content.indexOf('*/', index + 2);
      index = end < 0 ? content.length : end + 1; css += ' ';
    } else css += character;
  }
  content = css;
  const references = [];
  for (const match of content.matchAll(/\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi)) references.push(match[1] ?? match[2] ?? match[3]);
  for (const match of content.matchAll(/@import\s+(?:"([^"]+)"|'([^']+)')/gi)) references.push(match[1] ?? match[2]);
  return references;
}
function htmlReferences(content) {
  content = content.replace(/<!--[\s\S]*?-->/g, '');
  const references = [];
  const attributesByTag = {
    script: ['src'], link: ['href'], img: ['src'], source: ['src'], video: ['src', 'poster'],
    audio: ['src'], track: ['src'], input: ['src'], iframe: ['src'], a: ['href'], object: ['data'], embed: ['src']
  };
  for (const tag of content.matchAll(/<([a-z][a-z\d:-]*)\b([^<>]*)>/gi)) {
    const name = tag[1].toLowerCase();
    const attributes = new Map();
    for (const attribute of tag[2].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      attributes.set(attribute[1].toLowerCase(), attribute[2] ?? attribute[3] ?? attribute[4]);
    }
    for (const key of attributesByTag[name] || []) if (attributes.has(key)) references.push(attributes.get(key));
    if (attributes.has('style')) references.push(...cssReferences(htmlDecode(attributes.get('style'))));
    if (['img', 'source'].includes(name) && attributes.has('srcset')) {
      const value = htmlDecode(attributes.get('srcset')).trim();
      if (value.startsWith('data:')) {
        if (/\s+\d+[wx]\s*,/.test(value)) fail('Mixed inline srcset URLs need an explicit public asset instead.');
      } else {
        if (/data:/i.test(value)) fail('Mixed inline srcset URLs need an explicit public asset instead.');
        references.push(...value.split(',').map(candidate => candidate.trim().split(/\s+/, 1)[0]).filter(Boolean));
      }
    }
  }
  for (const style of content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) references.push(...cssReferences(style[1]));
  return references;
}
async function destinationImages(sourceRoot) {
  const images = [];
  async function visit(relative) {
    let entries;
    try { entries = await fs.readdir(path.join(sourceRoot, relative), {withFileTypes: true}); }
    catch (error) { if (error.code === 'ENOENT') return; throw error; }
    for (const entry of entries) {
      const filename = `${relative}/${entry.name}`;
      if (entry.isSymbolicLink()) fail(`Public destination assets must not be symbolic links: ${filename}`);
      if (entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) await visit(filename);
      else if (entry.isFile() && IMAGE_EXTENSIONS.has(path.posix.extname(filename).toLowerCase())) images.push(filename);
    }
  }
  // Images are referenced by editorial guide data at runtime, rather than by
  // HTML tags. Only this explicitly public image directory is collected.
  const assets = path.join(sourceRoot, 'assets');
  const destinations = path.join(assets, 'destinations');
  for (const directory of [assets, destinations]) {
    try { if ((await fs.lstat(directory)).isSymbolicLink()) fail(`Public asset directories must not be symbolic links: ${path.relative(sourceRoot, directory)}`); }
    catch (error) { if (error.code === 'ENOENT') return images; throw error; }
  }
  await visit('assets/destinations');
  return images;
}

async function resolveFuturePath(filename) {
  const suffix = [];
  let ancestor = filename;
  while (true) {
    try { return path.join(await fs.realpath(ancestor), ...suffix.reverse()); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = path.dirname(ancestor);
      if (parent === ancestor) throw error;
      suffix.push(path.basename(ancestor)); ancestor = parent;
    }
  }
}

// Recordings are intentionally public, shared language assets. Never traverse
// arbitrary customer-upload folders or include notes, archives or symlinks.
async function publicPhraseRecordings(sourceRoot) {
  const result = [];
  for (const directory of ['assets', 'assets/audio']) {
    let stat;
    try { stat = await fs.lstat(path.join(sourceRoot, directory)); }
    catch (error) { if (error.code === 'ENOENT') return result; throw error; }
    if (stat.isSymbolicLink() || !stat.isDirectory()) fail('Invalid public audio directory');
  }
  for (const entry of await fs.readdir(path.join(sourceRoot, 'assets/audio'), {withFileTypes: true})) {
    if (entry.isSymbolicLink()) fail('Public audio directories must not be symbolic links');
    if (!entry.isDirectory() || !AUDIO_LOCALE.test(entry.name)) continue;
    const directory = `assets/audio/${entry.name}`;
    for (const file of await fs.readdir(path.join(sourceRoot, directory), {withFileTypes: true})) {
      if (file.isSymbolicLink()) fail('Public audio files must not be symbolic links');
      if (file.isFile() && AUDIO_FILE.test(file.name)) result.push(`${directory}/${file.name}`);
    }
  }
  return result;
}

async function buildPublicSite({sourceRoot = path.resolve(__dirname, '..'), outputRoot} = {}) {
  sourceRoot = await fs.realpath(path.resolve(sourceRoot));
  outputRoot = path.resolve(outputRoot || path.join(sourceRoot, 'dist'));
  try {
    const existing = await fs.lstat(outputRoot);
    if (existing.isSymbolicLink() || !existing.isDirectory()) fail('The public output must be a regular directory, not a file or symbolic link.');
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  outputRoot = await resolveFuturePath(outputRoot);
  if (inside(outputRoot, sourceRoot)) fail('The public output must not replace the source directory or one of its parents.');
  const pending = [...PUBLIC_ENTRIES, ...(process.env.CONTEXT === 'deploy-preview' ? PREVIEW_ONLY_ENTRIES : []), ...await destinationImages(sourceRoot), ...await publicPhraseRecordings(sourceRoot)];
  const files = new Set();
  for (let index = 0; index < pending.length; index++) {
    const filename = pending[index];
    if (files.has(filename)) continue;
    if (!allowed(filename)) fail(`Refusing non-public dependency: ${filename}`);
    const absolute = await regularFile(sourceRoot, filename);
    files.add(filename);
    const extension = path.posix.extname(filename).toLowerCase();
    let references = [];
    if (extension === '.html' || extension === '.css' || extension === '.webmanifest') {
      const content = await fs.readFile(absolute, 'utf8');
      if (extension === '.html') references = htmlReferences(content);
      else if (extension === '.css') references = cssReferences(content);
      else {
        let manifest;
        try { manifest = JSON.parse(content); } catch (_) { fail(`Invalid public manifest JSON: ${filename}`); }
        references = [...(Array.isArray(manifest.icons) ? manifest.icons : []).map(icon => icon?.src), manifest.start_url]
          .filter(value => typeof value === 'string');
      }
    }
    for (const reference of references) {
      const dependency = referencePath(filename, reference);
      if (dependency) pending.push(dependency);
    }
  }

  // Validate the complete graph before touching the previous build. Copy to a
  // sibling staging directory so a missing file/copy failure cannot publish a
  // partial output or accidentally turn the repository itself into the output.
  const inventory = [...files].sort();
  await fs.mkdir(path.dirname(outputRoot), {recursive: true});
  const staging = await fs.mkdtemp(path.join(path.dirname(outputRoot), '.perfect-tours-public-'));
  let backup = null;
  try {
    for (const filename of inventory) {
      const destination = path.join(staging, filename);
      await fs.mkdir(path.dirname(destination), {recursive: true});
      await fs.copyFile(await regularFile(sourceRoot, filename), destination);
    }
    try {
      await fs.lstat(outputRoot);
      backup = await fs.mkdtemp(path.join(path.dirname(outputRoot), '.perfect-tours-previous-'));
      await fs.rmdir(backup);
      await fs.rename(outputRoot, backup);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    try { await fs.rename(staging, outputRoot); }
    catch (error) {
      if (backup) { await fs.rename(backup, outputRoot); backup = null; }
      throw error;
    }
    if (backup) await fs.rm(backup, {recursive: true, force: true});
  } catch (error) {
    await fs.rm(staging, {recursive: true, force: true});
    throw error;
  }
  return {outputRoot, files: inventory};
}

module.exports = {buildPublicSite, PUBLIC_ENTRIES};
if (require.main === module) {
  buildPublicSite().then(result => process.stdout.write(`Built ${result.files.length} public runtime files in ${result.outputRoot}\n`))
    .catch(error => {process.stderr.write(`Public build failed: ${error.message}\n`); process.exitCode = 1;});
}
