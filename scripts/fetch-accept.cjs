// Writes data/accept/<code>.txt, the words a swipe may earn gems for:
// `npm run words:accept [codes...]`. Every part of speech and inflected form in
// the dictionary dumps that also appears in the subtitle frequency list, minus
// offensive words, names and the blocklist. The puzzle words (data/words) are
// always part of it, so run this again after adding any.
const fs = require('fs');
const path = require('path');
const lib = require('./words-lib.cjs');
const { SOURCES, BAD_TAGS, FORM_GLOSS, download, lines, readFrequencies } = require('./fetch-words.cjs');

/** The web preview carries only this many of the most frequent accept words. */
const WEB_WORDS = 30000;

const at = (...parts) => path.join(__dirname, '..', ...parts);

/** Not words a player can be paid for: nobody would know them as one. */
const DEAD_TAGS = ['obsolete', 'archaic', 'misspelling', 'abbreviation', 'initialism', 'acronym', 'no-gloss'];
/** Entries that are not words at all, plus names. */
const NOT_WORDS = ['name', 'prefix', 'suffix', 'infix', 'interfix', 'circumfix', 'symbol', 'character', 'punct'];
/** Rows of a `forms` table that are not forms of the word. */
const NOT_FORMS = ['romanization', 'table-tags', 'inflection-template', 'class', 'alternative', 'synonym', ...DEAD_TAGS];

async function build(code) {
  const rules = JSON.parse(lib.readText(at('data', 'languages.json')))[code];
  const blocklist = lib.parseBlocklist(lib.readText(at('data', 'blocklist', `${code}.txt`)));
  const stems = lib.parseStems(lib.readText(at('data', 'blocklist', `${code}-stems.txt`)));
  /** Words with their own entry. */
  const entries = new Map();
  /** Forms given in an entry's `forms` table. */
  const listed = new Set();
  /** Form -> the words it is a form or variant of. */
  const parents = new Map();
  const names = new Set();
  const badForms = new Set();

  const link = (form, lemma) => {
    if (form === lemma) return;
    let set = parents.get(form);
    if (!set) parents.set(form, (set = new Set()));
    set.add(lemma);
  };
  const lower = (text) => lib.foldWord(text, rules);

  for (const [name, file, url] of SOURCES[code].dictionaries) {
    const seen = new Set();
    for await (const line of lines(download([file, url]))) {
      if (!line) continue;
      const entry = JSON.parse(line);
      if (entry.lang_code !== code || typeof entry.word !== 'string') continue;
      // Capitalised entries are names, places and abbreviations.
      if (entry.word !== entry.word.toLocaleLowerCase(rules.locale)) {
        if (entry.pos === 'name') {
          const gloss = JSON.stringify(entry.senses ?? []);
          if ((code === 'tr' ? /given name|surname|diminutive|erkek adı|kadın adı|kız adı|soyad/i : /given name|diminutive/i).test(gloss)) {
            names.add(entry.word.toLocaleLowerCase(rules.locale));
          }
        }
        continue;
      }
      if (NOT_WORDS.includes(entry.pos)) continue;
      const word = lower(entry.word);
      let info = entries.get(word);
      if (!info) entries.set(word, (info = { live: false, senses: 0, bad: 0, badFirst: false, english: false }));
      const first = !seen.has(word);
      seen.add(word);

      let live = false;
      (entry.senses ?? []).forEach((sense, index) => {
        const tags = sense.tags ?? [];
        const has = (list) => list.some((tag) => tags.includes(tag));
        const lemmas = [...(sense.form_of ?? []), ...(sense.alt_of ?? [])];
        const isForm = lemmas.length > 0 || has(['form-of', 'alt-of']) || FORM_GLOSS[name].test(sense.glosses?.at(-1) ?? '');
        // Links are kept from dead senses too, so an offensive word's variants are caught.
        for (const l of lemmas) if (typeof l.word === 'string') link(word, lower(l.word));
        if (isForm && has(BAD_TAGS)) badForms.add(word);
        if (!isForm) {
          info.senses++;
          if (has(BAD_TAGS)) {
            info.bad++;
            if (index === 0 && first) info.badFirst = true;
          }
        }
        if (has(DEAD_TAGS)) return;
        live = true;
        if (!isForm && name === 'enwiktionary') info.english = true;
      });
      if (!live) continue;
      info.live = true;
      for (const { form, tags = [] } of entry.forms ?? []) {
        if (typeof form !== 'string' || tags.some((t) => NOT_FORMS.includes(t))) continue;
        if (form !== form.toLocaleLowerCase(rules.locale)) continue;
        const folded = lower(form);
        if (lib.wordProblem(folded, rules)) continue;
        link(folded, word);
        listed.add(folded);
        if (tags.some((t) => BAD_TAGS.includes(t))) badForms.add(folded);
      }
    }
  }

  const offensive = (word) => {
    const info = entries.get(word);
    return blocklist.has(word) || !!(info && info.bad && (info.badFirst || info.bad * 2 >= info.senses));
  };
  const rejected = { offensive: 0, name: 0 };
  const accepted = [];
  // A link alone is not enough: abbreviations and misspellings have those too.
  const candidates = new Set(listed);
  for (const [word, info] of entries) if (info.live) candidates.add(word);
  for (const word of candidates) {
    const info = entries.get(word);
    if (lib.wordProblem(word, rules)) continue;
    const ownLemma = !!info && info.live && info.senses > 0;
    if (stems.some((stem) => stem.test(word)) || offensive(word) || (!ownLemma && (badForms.has(word) || [...(parents.get(word) ?? [])].some(offensive)))) {
      rejected.offensive++;
      continue;
    }
    // The same name rules as the puzzle words; an inflection (ran) stays.
    if (names.has(word) && ownLemma && !parents.has(word) && (code === 'tr' ? !info.english : info.senses < 2)) {
      rejected.name++;
      continue;
    }
    accepted.push(word);
  }
  // Words nobody says in any film are left out: they would triple the database.
  const counts = await readFrequencies(download(SOURCES[code].frequency), rules);
  const used = new Set(accepted.filter((w) => counts.has(w)));
  const added = [];
  for (const row of lib.parseCsv(lib.readText(at('data', 'words', `${code}.csv`))).rows) {
    if (row.status === 'blocked' || used.has(row.word)) continue;
    used.add(row.word);
    added.push(row.word);
  }
  const kept = [...used].sort();
  fs.mkdirSync(at('data', 'accept'), { recursive: true });
  fs.writeFileSync(at('data', 'accept', `${code}.txt`), kept.join('\n') + '\n');

  const common = kept.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || (a < b ? -1 : 1));
  fs.writeFileSync(at('data', 'accept', `${code}.web.txt`), common.slice(0, WEB_WORDS).sort().join('\n') + '\n');
  console.log(code, JSON.stringify({ accepted: kept.length, puzzleWordsAdded: added, rejected }));
}

(async () => {
  const codes = process.argv.slice(2);
  for (const code of codes.length ? codes : Object.keys(SOURCES)) await build(code);
})();
