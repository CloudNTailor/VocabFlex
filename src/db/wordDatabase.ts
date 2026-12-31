import { Directory } from 'expo-file-system';
import {
  defaultDatabaseDirectory,
  deleteDatabaseAsync,
  importDatabaseFromAssetAsync,
  openDatabaseAsync,
  SQLiteDatabase,
} from 'expo-sqlite';
import { useMemo } from 'react';
import type { LoadStep } from '../loading/loadSteps';
import { WORDS_ASSET } from './wordsAsset';
import build from './wordsBuild.json';
import { verifyWordDatabase } from './verify';
import { WordSource, sqliteWordSource } from './words';

let database: SQLiteDatabase | null = null;
let failedBefore = false;

/** Copies the bundled database into place (first launch of this version) and checks it reads. */
async function open(overwrite: boolean): Promise<SQLiteDatabase> {
  await importDatabaseFromAssetAsync(build.databaseName, { assetId: WORDS_ASSET, forceOverwrite: overwrite });
  const db = await openDatabaseAsync(build.databaseName);
  try {
    await verifyWordDatabase(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

/** Removes the copies left by earlier versions. Failing only wastes some space. */
async function deleteOldDatabases(): Promise<void> {
  try {
    const directory: string = defaultDatabaseDirectory;
    const uri = directory.startsWith('file:') ? directory : `file://${directory}`;
    const old = new Directory(uri)
      .list()
      .map((entry) => entry.name)
      .filter((name) => /^(wordsearch|words-v\d+)\.db$/.test(name) && name !== build.databaseName);
    for (const name of old) await deleteDatabaseAsync(name);
  } catch {
    // ignore
  }
}

export const wordDatabaseStep: LoadStep = {
  id: 'words',
  label: 'Unpacking the word list',
  weight: 8,
  async run() {
    try {
      // A bad copy is replaced once straight away, and on every retry.
      database = await open(failedBefore).catch(() => open(true));
    } catch (error) {
      failedBefore = true;
      throw error;
    }
    await deleteOldDatabases();
  },
};

/** Only usable once `wordDatabaseStep` has finished. */
export function useWordSource(): WordSource {
  return useMemo(() => {
    if (!database) throw new Error('The word database is not open yet');
    return sqliteWordSource(database);
  }, []);
}
