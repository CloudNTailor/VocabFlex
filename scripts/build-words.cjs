// Builds the app's word database and the web word list from data/. Run with `npm run words`.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const lib = require('./words-lib.cjs');

const root = path.join(__dirname, '..');
const at = (...parts) => path.join(root, ...parts);

const rules = JSON.parse(lib.readText(at('data', 'languages.json')));
const themes = new Set(lib.parseCsv(lib.readText(at('data', 'themes.csv'))).rows.map((r) => r.key));

const languages = {};
const problems = [];
for (const code of Object.keys(rules)) {
  const { header, rows } = lib.parseCsv(lib.readText(at('data', 'words', `${code}.csv`)));
  const missing = lib.COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) problems.push(`${code}: missing columns ${missing.join(', ')}`);
  const blocklist = lib.parseBlocklist(lib.readText(at('data', 'blocklist', `${code}.txt`)));
  const { words, errors } = lib.checkWords({ rows, rules: rules[code], themes, blocklist });
  languages[code] = words;
  problems.push(...[...errors, ...lib.checkCoverage(words)].map((e) => `${code}: ${e}`));
}
if (problems.length) {
  console.error(problems.slice(0, 50).join('\n'));
  console.error(`${problems.length} problem(s); nothing was written.`);
  process.exit(1);
}

// The file name carries the content version, so an app update installs the new words.
const lists = Object.fromEntries(Object.entries(languages).map(([code, words]) => [code, lib.toWordList(words)]));
const json = JSON.stringify(lists);
const hash = crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
const buildFile = at('src', 'db', 'wordsBuild.json');
const previous = fs.existsSync(buildFile) ? JSON.parse(lib.readText(buildFile)) : null;
const contentVersion = !previous ? 1 : previous.hash === hash ? previous.contentVersion : previous.contentVersion + 1;
const databaseName = `words-v${contentVersion}.db`;

const dbDir = at('assets', 'db');
fs.mkdirSync(dbDir, { recursive: true });
for (const file of fs.readdirSync(dbDir)) if (/^words-v\d+\.db$/.test(file)) fs.rmSync(path.join(dbDir, file));
const db = new DatabaseSync(path.join(dbDir, databaseName));
lib.writeDatabase(db, languages, contentVersion);
db.exec('VACUUM');
db.close();

fs.writeFileSync(at('src', 'db', 'web-words.json'), json + '\n');
const counts = Object.fromEntries(Object.entries(languages).map(([code, words]) => [code, words.length]));
fs.writeFileSync(buildFile, JSON.stringify({ databaseName, contentVersion, hash, counts }, null, 2) + '\n');
fs.writeFileSync(
  at('src', 'db', 'wordsAsset.ts'),
  `// Written by \`npm run words\`.\nexport const WORDS_ASSET: number = require('../../assets/db/${databaseName}');\n`,
);

const size = (file) => `${(fs.statSync(file).size / 1024).toFixed(0)} KB`;
console.log(counts);
console.log(`${databaseName} ${size(path.join(dbDir, databaseName))}, web-words.json ${size(at('src', 'db', 'web-words.json'))}`);
