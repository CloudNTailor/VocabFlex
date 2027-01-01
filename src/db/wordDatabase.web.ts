import type { LoadStep } from '../loading/loadSteps';
import accept from './web-accept.json';
import words from './web-words.json';
import { WordSource, listWordSource } from './words';

// expo-sqlite is not usable on web here, so the web build carries the same words
// as JSON, written by `npm run words`. Of the accept list it gets only the most
// frequent words, to keep the bundle small.
const webWordSource = listWordSource(words, accept);

/** The words are part of the bundle, so there is nothing to wait for. */
export const wordDatabaseStep: LoadStep = { id: 'words', label: 'Unpacking the word list', weight: 8, run: async () => {} };

export function useWordSource(): WordSource {
  return webWordSource;
}
