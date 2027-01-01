// How many bonus words real level boards hold: `npm run words:boards [levels...]`.
// Uses the game's own generator and the built database.
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const lib = require('./words-lib.cjs');

const at = (...parts) => path.join(__dirname, '..', ...parts);

(async () => {
  const { runnerImport } = await import('vite');
  const load = async (file) => (await runnerImport(at(file), { configFile: false, logLevel: 'error' })).module;
  const { buildLevelPuzzle } = await load('src/game/levelPuzzle.ts');
  const { sqliteWordSource } = await load('src/db/words.ts');
  const { bonusRuns } = await load('src/game/bonus.ts');
  const build = JSON.parse(lib.readText(at('src', 'db', 'wordsBuild.json')));
  const db = new DatabaseSync(at('assets', 'db', build.databaseName), { readOnly: true });
  const source = sqliteWordSource({
    getAllAsync: async (sql, params = []) => db.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => db.prepare(sql).get(...params) ?? null,
  });
  const rules = JSON.parse(lib.readText(at('data', 'languages.json')));
  const levels = process.argv.slice(2).map(Number);

  for (const code of Object.keys(rules)) {
    // "Familiar": among the most frequent accept words (the list web carries).
    const familiar = new Set(lib.readText(at('data', 'accept', `${code}.web.txt`)).split('\n').map((w) => w.toLocaleUpperCase(rules[code].locale)));
    for (const level of levels.length ? levels : [1, 2, 3, 6, 12, 20, 40]) {
      const puzzle = await buildLevelPuzzle(source, code, level);
      const words = [];
      for (const word of bonusRuns(puzzle)) if (await source.isAccepted(code, word)) words.push(word);
      const known = words.filter((w) => familiar.has(w)).sort((a, b) => a.length - b.length || a.localeCompare(b, code));
      const byLength = (list) => {
        const n = {};
        for (const w of list) n[Array.from(w).length] = (n[Array.from(w).length] ?? 0) + 1;
        return Object.entries(n).map(([length, count]) => `${length}:${count}`).join(' ') || 'none';
      };
      console.log(`\n${code} level ${level} (${puzzle.size}x${puzzle.size}; targets ${puzzle.placements.map((p) => p.word).join(' ')})`);
      console.log(`  all ${words.length} [${byLength(words)}]  familiar ${known.length} [${byLength(known)}]`);
      console.log(`  familiar: ${known.join(' ')}`);
    }
  }
})();
