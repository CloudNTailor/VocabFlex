import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { wordDatabaseStep } from './src/db/wordDatabase';
import { loadState, SavedState } from './src/game/storage';
import { createLoader, INITIAL_LOAD_STATE, LoadState } from './src/loading/loadSteps';
import { GameScreen, WinResult } from './src/screens/GameScreen';
import { LoadingScreen } from './src/screens/LoadingScreen';
import { MapScreen } from './src/screens/MapScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { WinScreen } from './src/screens/WinScreen';
import { GameStateProvider } from './src/state/GameState';
import { fontsStep } from './src/theme/fonts';

// Keep the native splash up until the loading screen has drawn the same logo.
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: true, duration: 150 });

type Screen =
  | { name: 'map'; celebrateFrom?: number; openLevel?: number }
  | { name: 'game'; level: number }
  | { name: 'win'; result: WinResult }
  | { name: 'settings' };

function Root() {
  const [screen, setScreen] = useState<Screen>({ name: 'map' });
  const toMap = () => setScreen({ name: 'map' });

  switch (screen.name) {
    case 'game':
      return (
        <GameScreen
          level={screen.level}
          onExit={toMap}
          onWin={(result) => setScreen({ name: 'win', result })}
        />
      );
    case 'win': {
      // The map only animates when the win opened a new level.
      const celebrateFrom = screen.result.advanced ? screen.result.level : undefined;
      return (
        <WinScreen
          result={screen.result}
          onNext={() => setScreen({ name: 'map', celebrateFrom, openLevel: screen.result.level + 1 })}
          onMap={() => setScreen({ name: 'map', celebrateFrom })}
        />
      );
    }
    case 'settings':
      return <SettingsScreen onBack={toMap} />;
    default:
      return (
        <MapScreen
          celebrateFrom={screen.celebrateFrom}
          openLevel={screen.openLevel}
          onPlay={(level) => setScreen({ name: 'game', level })}
          onSettings={() => setScreen({ name: 'settings' })}
        />
      );
  }
}

export default function App() {
  const [load, setLoad] = useState<LoadState>(INITIAL_LOAD_STATE);
  const [appDrawn, setAppDrawn] = useState(false);
  const [loadingGone, setLoadingGone] = useState(false);
  const saved = useRef<SavedState | null>(null);
  const [loader] = useState(() =>
    createLoader(
      [
        fontsStep,
        wordDatabaseStep,
        {
          id: 'progress',
          label: 'Opening your map',
          run: async () => {
            saved.current = await loadState(Date.now());
          },
        },
      ],
      setLoad,
    ),
  );

  useEffect(() => {
    loader.run();
  }, [loader]);

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        {load.status === 'ready' && (
          // Mounted beneath the loading screen, so the map is drawn before it shows.
          <View style={styles.root} onLayout={() => requestAnimationFrame(() => setAppDrawn(true))}>
            <GameStateProvider initial={saved.current!}>
              <Root />
            </GameStateProvider>
          </View>
        )}
        {!loadingGone && (
          <LoadingScreen state={load} appDrawn={appDrawn} onRetry={() => loader.run()} onDone={() => setLoadingGone(true)} />
        )}
      </View>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
