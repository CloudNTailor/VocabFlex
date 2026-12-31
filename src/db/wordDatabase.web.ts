import type { LoadStep } from '../loading/loadSteps';
import words from './web-words.json';
import { WordSource, listWordSource } from './words';

// expo-sqlite is not usable on web here, so the web build carries the same words
// as JSON, written by `npm run words`.
const webWordSource = listWordSource(words);

/** The words are part of the bundle, so there is nothing to wait for. */
export const wordDatabaseStep: LoadStep = { id: 'words', label: 'Unpacking the word list', weight: 8, run: async () => {} };

export function useWordSource(): WordSource {
  return webWordSource;
}
