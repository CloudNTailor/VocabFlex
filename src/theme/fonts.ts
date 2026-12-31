import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { loadAsync } from 'expo-font';
import type { LoadStep } from '../loading/loadSteps';

/** Family names to use in styles. Don't add fontWeight: each file is one weight. */
export const fonts = {
  display: 'Baloo2_800ExtraBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
};

/** Fonts are cosmetic: if they fail, the system font is used instead of an error. */
export const fontsStep: LoadStep = {
  id: 'fonts',
  label: 'Getting ready',
  run: () => loadAsync({ Baloo2_800ExtraBold, Nunito_700Bold, Nunito_800ExtraBold }).catch(() => {}),
};
