// Regenerates data/words/<code>.csv from public sources: `npm run words:fetch [codes...]`.
// Downloads are cached in data/cache/ (gitignored). Frequency comes from
// FrequencyWords; part of speech and dictionary forms from Wiktionary (kaikki.org).
// Edits made by hand to a CSV (status, themes, rows with source "manual") survive a re-run.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const zlib = require('zlib');
const lib = require('./words-lib.cjs');

const root = path.join(__dirname, '..');
const at = (...parts) => path.join(root, ...parts);

const TARGET = 10000;
/** Frequency ranks (among accepted words) where the common and uncommon tiers end. */
const COMMON_UNTIL = 3000;
const UNCOMMON_UNTIL = 7000;

const frequency = (code) => [
  `frequency/${code}_full.txt`,
  `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${code}/${code}_full.txt`,
];
const SOURCES = {
  en: {
    frequency: frequency('en'),
    dictionaries: [['enwiktionary', 'kaikki-en/English.jsonl', 'https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl']],
  },
  tr: {
    frequency: frequency('tr'),
    dictionaries: [
      ['enwiktionary', 'kaikki-tr/Turkish.jsonl', 'https://kaikki.org/dictionary/Turkish/kaikki.org-dictionary-Turkish.jsonl'],
      ['trwiktionary', 'trwiktionary/tr-extract.jsonl.gz', 'https://kaikki.org/dictionary/downloads/tr/tr-extract.jsonl.gz'],
    ],
  },
};

/** Grammatical words: a rare noun sense doesn't make them vocabulary. */
const FUNCTION_WORDS = {
  en: `the and you that this what with not but are was for have all she him her his them they who how why when where there here
    then than just very too yes yeah hey now out from your our its been were did does had has would could should shall might
    must into onto upon about because which whom whose these those some any none nor yet also only even ever never own same
    such more most much many few each every other another both either neither whether while until since though although
    unless off per via don haven gonna wanna gotta ain nah huh hmm uhh yep nope let get got`,
  tr: `bir için çok daha ama gibi kadar değil sonra önce evet hayır var yok ben sen biz siz onlar ise bile yani artık sadece
    belki neden nasıl böyle şöyle öyle hem veya diye göre beri çünkü fakat ancak eğer henüz hemen peki lütfen işte şimdi
    bana sana ona bizi sizi onu bunu şunu bize size burada orada şurada nun nin den dan ler lar dir dır tir tır sin sın miş mış lan lük`,
};

const BAD_TAGS = ['vulgar', 'offensive', 'derogatory', 'slur', 'pejorative'];
const NOT_A_LEMMA = ['form-of', 'alt-of', 'misspelling', 'abbreviation', 'initialism', 'acronym', 'no-gloss'];
const WEAK_TAGS = ['obsolete', 'archaic', 'dialectal', 'rare', 'slang'];
const INFLECTIONS = ['plural', 'past', 'participle', 'third-person', 'comparative', 'superlative'];
const PARTS = { noun: 'noun', verb: 'verb', adj: 'adjective' };
/** Inflections that the dictionaries describe in words but don't tag as form-of. */
const FORM_GLOSS = {
  enwiktionary: /\b(nominative|accusative|dative|locative|ablative|genitive|possessive|plural|singular)\b[^.;,]* of \S+$/i,
  trwiktionary: /çekim|kipi|sözcüğünün|fiilinin|eyleminin|mastar/i,
};

function download([file, url]) {
  const target = at('data', 'cache', file);
  if (fs.existsSync(target)) return target;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  console.log(`downloading ${url}`);
  execFileSync('curl', ['-sSfL', '--retry', '10', '--retry-all-errors', '-C', '-', '-o', `${target}.part`, url], { stdio: 'inherit' });
  fs.renameSync(`${target}.part`, target);
  return target;
}

async function* lines(file) {
  let stream = fs.createReadStream(file);
  if (file.endsWith('.gz')) stream = stream.pipe(zlib.createGunzip());
  yield* readline.createInterface({ input: stream, crlfDelay: Infinity });
}

/** Frequency of each folded word. */
async function readFrequencies(file, rules) {
  const counts = new Map();
  for await (const line of lines(file)) {
    const [raw, count] = line.split(' ');
    // Generic lower-casing turns İ into i plus a combining dot.
    const word = lib.foldWord(raw.replace(/i\u0307/g, 'i'), rules);
    counts.set(word, (counts.get(word) ?? 0) + Number(count));
  }
  return counts;
}

/** What the dictionaries say about each word that is in the frequency list and fits a grid. */
async function readDictionaries(code, rules, counts) {
  const entries = new Map();
  const names = new Set();
  const folded = new Map();
  for (const [name, file, url] of SOURCES[code].dictionaries) {
    for await (const line of lines(download([file, url]))) {
      if (!line) continue;
      const entry = JSON.parse(line);
      if (entry.lang_code !== code || typeof entry.word !== 'string') continue;
      const lower = entry.word.toLocaleLowerCase(rules.locale);
      // Capitalised entries are names, places and abbreviations.
      if (entry.word !== lower) {
        const gloss = JSON.stringify(entry.senses ?? []);
        if (entry.pos === 'name' && (code === 'tr' ? /given name|surname|diminutive|erkek adı|kadın adı|kız adı|soyad/i : /given name|diminutive/i).test(gloss)) names.add(lower);
        continue;
      }
      const word = lib.foldWord(entry.word, rules);
      if (!counts.has(word) || lib.wordProblem(word, rules)) continue;
      if (word !== entry.word) folded.set(entry.word, word);

      let info = entries.get(word);
      if (!info) {
        info = { real: {}, other: {}, senses: 0, bad: 0, badFirst: false, inflected: false, sources: new Set(), seen: new Set() };
        entries.set(word, info);
      }
      const firstEntry = !info.seen.has(name);
      info.seen.add(name);
      (entry.senses ?? []).forEach((sense, index) => {
        const tags = sense.tags ?? [];
        const has = (list) => list.some((tag) => tags.includes(tag));
        const describesForm = FORM_GLOSS[name].test(sense.glosses?.at(-1) ?? '');
        if (sense.form_of || sense.alt_of || has(NOT_A_LEMMA) || describesForm) {
          // Turkish: any kind of form counts. English: a real inflection, not a variant spelling.
          if (code === 'tr' ? sense.form_of || has(['form-of']) || describesForm : has(INFLECTIONS)) info.inflected = true;
          return;
        }
        info.senses++;
        if (has(BAD_TAGS)) {
          info.bad++;
          if (index === 0 && firstEntry) info.badFirst = true;
          return;
        }
        if (has(WEAK_TAGS)) return;
        if (!(entry.pos in PARTS)) {
          info.other[entry.pos] = (info.other[entry.pos] ?? 0) + 1;
          return;
        }
        info.real[PARTS[entry.pos]] = (info.real[PARTS[entry.pos]] ?? 0) + 1;
        info.sources.add(name);
      });
    }
  }
  return { entries, names, folded };
}

/** Why the word is left out, or the part of speech it goes in as. */
function judge(word, info, names, rules, code, blocklist) {
  const parts = rules.partsOfSpeech.filter((p) => info.real[p]);
  const senses = parts.reduce((sum, p) => sum + info.real[p], 0);
  if (info.badFirst || (info.bad && info.bad * 2 >= info.senses)) return { out: 'offensive' };
  if (!senses) return { out: 'no lemma with an allowed part of speech' };
  if (blocklist.has(word)) return { out: 'blocklist' };
  if (FUNCTION_WORDS[code].split(/\s+/).includes(word)) return { out: 'function word' };
  if (code === 'tr') {
    // First names with an obscure noun sense.
    if (names.has(word) && !info.sources.has('enwiktionary')) return { out: 'mainly a name' };
    // Verb and case forms that happen to have an obscure noun sense.
    if (info.inflected && !info.sources.has('enwiktionary')) return { out: 'inflected form' };
    // Mainly an adjective, adverb and so on: the user asked for nouns.
    const rest = { ...info.other, adj: info.real.adjective ?? 0 };
    if (Math.max(0, ...Object.entries(rest).filter(([p]) => p !== 'name' && p !== 'verb').map(([, n]) => n)) > info.real.noun) {
      return { out: 'mainly not a noun' };
    }
  } else {
    // Mainly an interjection, pronoun and the like (whoa, bye).
    const grammatical = ['intj', 'pron', 'det', 'prep', 'conj', 'article', 'particle'];
    if (grammatical.reduce((sum, p) => sum + (info.other[p] ?? 0), 0) > senses) return { out: 'mainly grammatical' };
    // ran, dogs, bigger: kept only when the word has a solid life of its own (left, meeting).
    if (info.inflected && senses < 5 && !(word.endsWith('ing') && info.real.noun >= 2)) return { out: 'inflected form' };
    // First names inflate subtitle counts (joe, veronica).
    if (names.has(word) && senses < 2) return { out: 'mainly a name' };
  }
  return { part: parts.sort((a, b) => info.real[b] - info.real[a])[0] };
}

const quote = (value) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

async function build(code) {
  const rules = JSON.parse(lib.readText(at('data', 'languages.json')))[code];
  const counts = await readFrequencies(download(SOURCES[code].frequency), rules);
  const { entries, names, folded } = await readDictionaries(code, rules, counts);

  const blocklistFile = at('data', 'blocklist', `${code}.txt`);
  const blocklist = lib.parseBlocklist(fs.existsSync(blocklistFile) ? lib.readText(blocklistFile) : '');
  const stemsFile = at('data', 'blocklist', `${code}-stems.txt`);
  const stems = lib.parseStems(fs.existsSync(stemsFile) ? lib.readText(stemsFile) : '');
  const accepted = [];
  const rejected = {};
  const offensive = [];
  for (const [word, info] of entries) {
    let { out, part } = judge(word, info, names, rules, code, blocklist);
    if (!out && stems.some((stem) => stem.test(word))) out = 'offensive stem';
    if (out) {
      (rejected[out] ??= []).push(word);
      if (out === 'offensive') offensive.push(word);
    } else accepted.push({ word, part, count: counts.get(word), sources: [...info.sources].sort(), flagged: info.bad > 0 });
  }
  accepted.sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1));

  // Words the tags flag are added to the blocklist, so they can't be slipped back in.
  const added = offensive.filter((w) => !blocklist.has(w)).sort();
  if (added.length) fs.appendFileSync(blocklistFile, `# tagged vulgar or derogatory in Wiktionary\n${added.join('\n')}\n`);

  const csvFile = at('data', 'words', `${code}.csv`);
  const old = new Map(fs.existsSync(csvFile) ? lib.parseCsv(lib.readText(csvFile)).rows.map((r) => [r.word, r]) : []);
  const rows = accepted.slice(0, TARGET).map((w, rank) => ({
    themes: '', cefr_level: '', definition: '', example: '', status: 'approved',
    ...old.get(w.word),
    word: w.word,
    frequency_tier: rank < COMMON_UNTIL ? 'common' : rank < UNCOMMON_UNTIL ? 'uncommon' : 'rare',
    source: `frequencywords+${w.sources.join('+')}`,
    part_of_speech: w.part,
  }));
  const chosen = new Set(rows.map((r) => r.word));
  for (const r of old.values()) if (!chosen.has(r.word) && (r.source === 'manual' || r.status === 'blocked')) rows.push(r);
  const csv = [lib.COLUMNS.join(','), ...rows.map((r) => lib.COLUMNS.map((c) => quote(r[c] ?? '')).join(','))];
  fs.writeFileSync(csvFile, csv.join('\n') + '\n');

  const stats = {
    usable: accepted.length,
    written: rows.length,
    rejected: Object.fromEntries(Object.entries(rejected).map(([why, words]) => [why, words.length])),
    folded: Object.fromEntries(folded),
  };
  fs.writeFileSync(at('data', 'cache', `report-${code}.json`), JSON.stringify({ ...stats, accepted, rejectedWords: rejected }, null, 1));
  console.log(code, JSON.stringify({ ...stats, folded: folded.size }));
}

// fetch-accept.cjs reads the same sources with the same rules.
module.exports = { SOURCES, BAD_TAGS, FORM_GLOSS, download, lines, readFrequencies };

if (require.main === module) {
  (async () => {
    const codes = process.argv.slice(2);
    for (const code of codes.length ? codes : Object.keys(SOURCES)) await build(code);
  })();
}
