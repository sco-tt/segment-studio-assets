// Checks tour/sample-videos.json before it's published. No dependencies.
// Usage: node scripts/check-tour-videos.mjs [path] [--offline]
//
// It checks the file's shape, then asks YouTube's oEmbed endpoint about each video: 200 means it can be embedded,
// 401 means embedding is off, 404 means it's private or deleted. It can't see region blocks or ads, so try a new
// video in the app before adding it.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const offline = args.includes('--offline');
const file = args.find(arg => !arg.startsWith('--')) ?? path.join(here, '..', 'tour', 'sample-videos.json');

const SCHEMA_VERSION = 1;
const MIN_VIDEOS = 3;
const errors = [];
const warnings = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);

let data;
try {
  data = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`Couldn't read ${file}: ${error.message}`);
  process.exit(1);
}

if (data.schemaVersion !== SCHEMA_VERSION) fail('file', `schemaVersion should be ${SCHEMA_VERSION}, not ${data.schemaVersion}`);
const videos = Array.isArray(data.videos) ? data.videos : [];
if (videos.length < MIN_VIDEOS) fail('file', `list at least ${MIN_VIDEOS} videos, so one going away doesn't end the tour`);

const seen = new Set();
videos.forEach((video, index) => {
  const where = `videos[${index}]${typeof video?.id === 'string' ? ` ${video.id}` : ''}`;
  if (typeof video?.id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(video.id)) fail(where, 'id should be an 11-character YouTube video ID');
  else if (seen.has(video.id)) fail(where, 'listed twice');
  else seen.add(video.id);
  if (typeof video?.title !== 'string' || !video.title) fail(where, 'title is missing');
  if (video?.loop !== undefined) {
    const { start, end } = video.loop ?? {};
    if (!(Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < end)) {
      fail(where, 'loop needs a start and end in seconds, with start before end');
    }
  }
  if (video?.speed !== undefined && !(typeof video.speed === 'number' && video.speed >= 0.25 && video.speed <= 2)) {
    fail(where, 'speed should be between 0.25 and 2');
  }
});

async function oEmbed(id) {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    return { status: response.status, json: response.ok ? await response.json() : null };
  } catch (error) {
    return { status: null, error: error.message };
  }
}

const channels = new Set();
if (!offline && errors.length === 0) {
  for (const video of videos) {
    const { status, json, error } = await oEmbed(video.id);
    const where = `${video.id} (${video.title})`;
    if (status === 200) {
      channels.add(json?.author_name);
      console.log(`✓ ${where}: embeddable, ${json?.author_name ?? 'unknown channel'}`);
    } else if (status === 401 || status === 403) fail(where, 'embedding is off');
    else if (status === 404) fail(where, 'private or deleted');
    else warnings.push(`${where}: couldn't check (${status ?? error})`);
  }
  if (channels.size === 1) warnings.push('every video is from one channel, so one channel going away ends the tour');
}

if (warnings.length) console.warn(warnings.map(w => `! ${w}`).join('\n'));
if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} in ${file}`);
  process.exit(1);
}
console.log(`✓ ${file}: ${videos.length} video(s)${offline ? ', not checked with YouTube (--offline)' : ''}`);
