import type { SQLiteDatabase } from 'expo-sqlite';
import { LANGUAGES } from './languages';
import build from './wordsBuild.json';

/**
 * A copy cut short (app killed, disk full) can still open, so the words are
 * counted and compared with what the build recorded in `meta`.
 */
export async function verifyWordDatabase(db: SQLiteDatabase): Promise<void> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM meta');
  const meta = new Map(rows.map((r) => [r.key, r.value]));
  if (Number(meta.get('content_version')) !== build.contentVersion) throw new Error('Wrong word database version');
  for (const { code } of LANGUAGES) {
    const row = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM word WHERE language = ?', [code]);
    if (!row || !row.c || row.c !== Number(meta.get(`count.${code}`))) throw new Error(`Incomplete word list: ${code}`);
  }
  // The accept list ends the file; reading its last word is far cheaper than counting it.
  const [language, word] = (meta.get('accept_last') ?? ':').split(':');
  const last = await db.getFirstAsync('SELECT 1 FROM accept_word WHERE language = ? AND word = ?', [language, word]);
  if (!last) throw new Error('Incomplete accept list');
}
