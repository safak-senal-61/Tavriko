import React, { Suspense, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GameModuleBoundary } from '../GameModuleBoundary';
import { isPlayable } from '../registry';
import type { GameDefinition, GameModuleProps } from '../types';
import { AchievementToast } from './AchievementToast';
import { HUB } from './hubTheme';

/**
 * Oyun modülünü tembel yükler ve hata sınırı içinde çalıştırır.
 * Kapalı / "yakında" oyunlar bu bileşene ulaşsa bile hiçbir zaman çalıştırılmaz.
 */
export const GamePlayHost: React.FC<{ game: GameDefinition } & GameModuleProps> = ({ game, ...moduleProps }) => {
  const playable = isPlayable(game);
  const load = game.load;
  // Bileşen kimliği oyun kimliğine bağlıdır; kayıt defteri yeniden hesaplansa da oyun yeniden yüklenmez.
  const Game = useMemo(() => (playable && load ? React.lazy(load) : null), [game.id, playable]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!Game) return null;
  return (
    <GameModuleBoundary gameTitle={game.title} onExit={moduleProps.onExit}>
      <Suspense fallback={<View style={styles.loading}><ActivityIndicator color={game.theme.accent} /></View>}>
        <Game {...moduleProps} />
      </Suspense>
      <AchievementToast gameId={game.id} />
    </GameModuleBoundary>
  );
};

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: HUB.bg },
});
