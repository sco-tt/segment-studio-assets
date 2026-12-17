// Checks technical-warm-up/warm-ups.json before it's published. No dependencies.
// Usage: node scripts/check-warm-ups.mjs [path]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, '..', 'technical-warm-up', 'warm-ups.json');

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);

function pitchClass(note) {
  const base = LETTER_PITCH[note?.[0]];
  if (base === undefined || !/^[A-G][#b]*$/.test(note)) throw new Error(`"${note}" isn't a note name`);
  const offset = [...note.slice(1)].reduce((sum, a) => sum + (a === '#' ? 1 : -1), 0);
  return (base + offset + 12) % 12;
}

/** Semitones above the first note, each note placed above the one before */
function intervals(notes) {
  const pitches = [];
  for (const note of notes) {
    const pc = pitchClass(note);
    if (pitches.length === 0) { pitches.push(pc); continue; }
    const previous = pitches[pitches.length - 1];
    let pitch = previous - (previous % 12) + pc;
    while (pitch <= previous) pitch += 12;
    pitches.push(pitch);
  }
  return pitches.map(p => p - pitches[0]);
}

const isFingers = list => Array.isArray(list) && list.every(f => Number.isInteger(f) && f >= 1 && f <= 5);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function checkTwelveKeys(where, items) {
  const roots = items.map(item => { try { return pitchClass(item.key); } catch { return null; } });
  const unique = new Set(roots.filter(r => r !== null));
  if (items.length !== 12 || unique.size !== 12) fail(where, `expected the 12 keys once each, got ${items.map(i => i.key).join(' ')}`);
}

function checkScale(where, exercise) {
  if (typeof exercise.scaleName !== 'string') fail(where, 'scaleName is missing');
  const formula = exercise.formula;
  const majorLike = formula?.length === 8;
  exercise.items.forEach(item => {
    const at = `${where} ${item.key}`;
    try {
      if (!Array.isArray(item.notes) || item.notes.length < 2) return fail(at, 'notes are missing');
      if (item.notes[0] !== item.key || item.notes[item.notes.length - 1] !== item.key) fail(at, 'the first and last notes should be the key');
      if (formula && !same(intervals(item.notes), formula)) fail(at, `notes ${item.notes.join(' ')} don't match the formula ${formula.join(' ')}`);
      if (item.altKey !== undefined && pitchClass(item.altKey) !== pitchClass(item.key)) fail(at, `altKey ${item.altKey} isn't the same pitch`);
      // A seven-note scale uses each letter once, in order
      if (majorLike) {
        const start = LETTERS.indexOf(item.notes[0][0]);
        item.notes.forEach((note, i) => {
          if (note[0] !== LETTERS[(start + i) % 7]) fail(at, `note ${i + 1} (${note}) should be a ${LETTERS[(start + i) % 7]}`);
        });
      }
    } catch (error) {
      fail(at, error.message);
    }
    if (item.fingering) {
      const { lh, rh } = item.fingering;
      if (!isFingers(rh) || rh.length !== item.notes.length) fail(at, 'right-hand fingering needs one finger (1-5) per note');
      if (lh !== undefined && (!isFingers(lh) || lh.length !== item.notes.length)) fail(at, 'left-hand fingering needs one finger (1-5) per note');
    }
  });
}

function checkChords(where, exercise) {
  exercise.items.forEach(item => {
    const at = `${where} ${item.key}`;
    if (!Array.isArray(item.chords) || item.chords.length === 0) return fail(at, 'chords are missing');
    item.chords.forEach(chord => {
      if (typeof chord !== 'string' || !chord.startsWith(item.key)) fail(at, `chord ${chord} should start with the key`);
    });
  });
}

let catalog;
try {
  catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`Couldn't read ${file}: ${error.message}`);
  process.exit(1);
}

if (catalog.schemaVersion !== 1) fail('file', `schemaVersion should be 1, got ${catalog.schemaVersion}`);
if (!Array.isArray(catalog.instruments) || catalog.instruments.length === 0) fail('file', 'no instruments');

const instrumentIds = new Set();
for (const instrument of catalog.instruments ?? []) {
  const where = instrument.id ?? '(instrument without an id)';
  if (typeof instrument.id !== 'string' || typeof instrument.name !== 'string') fail(where, 'id and name are required');
  if (instrumentIds.has(instrument.id)) fail(where, 'duplicate instrument id');
  instrumentIds.add(instrument.id);

  const exerciseIds = new Set();
  for (const exercise of instrument.exercises ?? []) {
    const at = `${where}/${exercise.id ?? '(exercise without an id)'}`;
    if (typeof exercise.id !== 'string' || typeof exercise.name !== 'string') fail(at, 'id and name are required');
    if (exerciseIds.has(exercise.id)) fail(at, 'duplicate exercise id');
    exerciseIds.add(exercise.id);
    if (!Number.isInteger(exercise.durationSec) || exercise.durationSec <= 0) fail(at, 'durationSec should be a positive whole number');
    if (!Array.isArray(exercise.items) || exercise.items.length === 0) { fail(at, 'no items'); continue; }
    if (new Set(exercise.items.map(i => i.key)).size !== exercise.items.length) fail(at, 'two items share a key');
    checkTwelveKeys(at, exercise.items);
    if (exercise.type === 'scale') checkScale(at, exercise);
    else if (exercise.type === 'chords') checkChords(at, exercise);
    else fail(at, `unknown type "${exercise.type}" (older apps skip it)`);
  }
}

if (errors.length > 0) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} in ${file}`);
  process.exit(1);
}

const count = catalog.instruments.reduce((sum, i) => sum + i.exercises.length, 0);
console.log(`✓ ${file}: ${catalog.instruments.length} instrument(s), ${count} exercise(s)`);
