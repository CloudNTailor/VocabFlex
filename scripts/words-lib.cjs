// The rules a word list must meet, shared by the build, the fetch script and the tests.
const fs = require('fs');

const TIERS = { common: 1, uncommon: 2, rare: 3 };
const STATUSES = ['draft', 'approved', 'blocked'];
const PARTS_OF_SPEECH = ['', 'noun', 'verb', 'adjective', 'adverb', 'other'];
const LEVELS = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const MIN_LENGTH = 3;
const MAX_LENGTH = 12;
const COLUMNS = ['word', 'frequency_tier', 'status', 'source', 'themes', 'part_of_speech', 'cefr_level', 'definition', 'example'];

/** Minimum number of common words at each length. */
const COVERAGE = { 3: 50, 4: 100, 5: 100, 6: 100, 7: 100, 8: 100, 9: 100 };

/** RFC 4180 subset: quoted fields may hold commas, quotes and line breaks. */
function parseCsv(text) {
  const records = [];
  let record = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (s[i + 1] === '"') field += s[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') (record.push(field), (field = ''));
    else if (c === '\n') (record.push(field), records.push(record), (record = []), (field = ''));
    else if (c !== '\r') field += c;
  }
  if (field || record.length) (record.push(field), records.push(record));
  const [header = [], ...rows] = records.filter((r) => r.length > 1 || r[0]);
  return { header, rows: rows.map((r) => Object.fromEntries(header.map((name, i) => [name, r[i] ?? '']))) };
}

/** One word per line; `#` starts a comment. */
function parseBlocklist(text) {
  return new Set(
    text
      .split('\n')
      .map((line) => line.replace(/#.*/, '').trim().normalize('NFC'))
      .filter(Boolean),
  );
}

const readText = (path) => fs.readFileSync(path, 'utf8');

/** NFC, then the language's letter folding (tr: â -> a). */
function foldWord(word, rules) {
  return Array.from(word.normalize('NFC'), (c) => rules.fold[c] ?? c).join('');
}

/** Why a lower-case word can't be in the list, or null. */
function wordProblem(word, rules) {
  if (foldWord(word, rules) !== word) return `changes under NFC/folding to "${foldWord(word, rules)}"`;
  if (!/^\p{L}+$/u.test(word)) return 'is not letters only';
  if (word.toLocaleLowerCase(rules.locale) !== word) return 'is not lower case';
  const outside = Array.from(word).filter((c) => !rules.alphabet.includes(c));
  if (outside.length) return `has letters outside the alphabet: ${outside.join(' ')}`;
  const length = Array.from(word).length;
  if (length < MIN_LENGTH || length > MAX_LENGTH) return `has length ${length}, not ${MIN_LENGTH}-${MAX_LENGTH}`;
  if (word.toLocaleUpperCase(rules.locale).toLocaleLowerCase(rules.locale) !== word) return 'does not survive casing';
  return null;
}

/**
 * Checks one language's CSV rows. Only approved rows ship; every problem is
 * returned rather than fixed or skipped.
 */
function checkWords({ rows, rules, themes, blocklist }) {
  const words = [];
  const errors = [];
  const seen = new Set();
  rows.forEach((row, index) => {
    const fail = (why) => errors.push(`line ${index + 2}: "${row.word}" ${why}`);
    if (!STATUSES.includes(row.status)) return fail(`has status "${row.status}"`);
    if (!(row.frequency_tier in TIERS)) return fail(`has frequency_tier "${row.frequency_tier}"`);
    if (!row.source) return fail('has no source');
    if (!PARTS_OF_SPEECH.includes(row.part_of_speech ?? '')) return fail(`has part_of_speech "${row.part_of_speech}"`);
    if (!LEVELS.includes(row.cefr_level ?? '')) return fail(`has cefr_level "${row.cefr_level}"`);
    if (row.status !== 'approved') return;

    const problem = wordProblem(row.word, rules);
    if (problem) return fail(problem);
    if (blocklist.has(row.word)) return fail('is on the blocklist');
    const keys = (row.themes ?? '').split(';').filter(Boolean);
    const unknown = keys.filter((key) => !themes.has(key));
    if (unknown.length) return fail(`has unknown theme ${unknown.join(', ')}`);
    if (keys.length > 3 || new Set(keys).size !== keys.length) return fail('needs at most 3 different themes');

    const upper = row.word.toLocaleUpperCase(rules.locale);
    if (seen.has(upper)) return fail('is a duplicate');
    seen.add(upper);
    words.push({ word: upper, length: Array.from(upper).length, tier: TIERS[row.frequency_tier], themes: keys });
  });
  return { words, errors };
}

function checkCoverage(words) {
  return Object.entries(COVERAGE).flatMap(([length, minimum]) => {
    const n = words.filter((w) => w.tier === 1 && w.length === Number(length)).length;
    return n >= minimum ? [] : [`only ${n} common words of length ${length}, need ${minimum}`];
  });
}

/** Writes the app's tables. `languages` maps a code to the words from `checkWords`. */
function writeDatabase(db, languages, contentVersion) {
  db.exec(`
    CREATE TABLE word (language TEXT NOT NULL, length INTEGER NOT NULL, word TEXT NOT NULL, tier INTEGER NOT NULL,
      PRIMARY KEY (language, length, word)) WITHOUT ROWID;
    CREATE TABLE word_theme (language TEXT NOT NULL, theme TEXT NOT NULL, length INTEGER NOT NULL, word TEXT NOT NULL,
      PRIMARY KEY (language, theme, length, word)) WITHOUT ROWID;
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
  `);
  const word = db.prepare('INSERT INTO word VALUES (?, ?, ?, ?)');
  const theme = db.prepare('INSERT INTO word_theme VALUES (?, ?, ?, ?)');
  const meta = db.prepare('INSERT INTO meta VALUES (?, ?)');
  db.exec('BEGIN');
  meta.run('format_version', '1');
  meta.run('content_version', String(contentVersion));
  for (const [code, words] of Object.entries(languages)) {
    for (const w of words) {
      word.run(code, w.length, w.word, w.tier);
      for (const key of w.themes) theme.run(code, key, w.length, w.word);
    }
    meta.run(`count.${code}`, String(words.length));
  }
  db.exec('COMMIT');
}

/** The same words in the shape `listWordSource` reads, for the web build. */
function toWordList(words) {
  const sorted = words.map((w) => w.word).sort();
  const tierOf = new Map(words.map((w) => [w.word, w.tier]));
  const themes = {};
  for (const w of words) for (const key of w.themes) (themes[key] ??= []).push(w.word);
  for (const list of Object.values(themes)) list.sort();
  return { tiers: [1, 2, 3].map((tier) => sorted.filter((w) => tierOf.get(w) === tier)), themes };
}

module.exports = {
  COLUMNS, COVERAGE, MIN_LENGTH, MAX_LENGTH, TIERS,
  parseCsv, parseBlocklist, readText, foldWord, wordProblem, checkWords, checkCoverage, writeDatabase, toWordList,
};
