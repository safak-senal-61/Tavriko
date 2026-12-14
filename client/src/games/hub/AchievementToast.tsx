import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sound } from '../../services/soundService';
import { useProgressStore } from '../progressStore';
import { HUB } from './hubTheme';
import { MEDAL_ON } from './medalImages';


/**
 * Oyun biterken kazanılan puanı, seviye atlamayı ve yeni başarımları kısa süre gösterir.
 * Dokunmaları engellemez; oyunun kendi ekranını bozmaz.
 */
export const AchievementToast: React.FC<{ gameId: string }> = ({ gameId }) => {
  const outcome = useProgressStore(s => s.lastOutcome);
  const insets = useSafeAreaInsets();
  const [shownAt, setShownAt] = useState(0);

  useEffect(() => {
    if (!outcome || outcome.gameId !== gameId || outcome.at === shownAt) return;
    setShownAt(outcome.at);
    try { sound.playSound(outcome.unlocked.length > 0 || outcome.leveledUpTo ? 'reward' : 'streak'); } catch { /* ses yoksa sessiz */ }
    const t = setTimeout(() => setShownAt(-1), 4200);
    return () => clearTimeout(t);
  }, [outcome, gameId, shownAt]);

  if (!outcome || outcome.gameId !== gameId || shownAt !== outcome.at) return null;
  return (
    <Animated.View
      entering={FadeInUp.duration(280)}
      exiting={FadeOutDown.duration(220)}
      pointerEvents="none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 72 }]}
      testID="achievement-toast"
    >
      <View style={styles.card}>
        <Text style={styles.xp}>+{outcome.gainedXp} puan</Text>
        {outcome.leveledUpTo ? <Text style={styles.line}>Seviye {outcome.leveledUpTo}'e yükseldin</Text> : null}
        {outcome.unlocked.map(a => (
          <View key={a.id} style={styles.medalRow}>
            <Image source={MEDAL_ON} style={styles.medal} resizeMode="contain" />
            <Text style={styles.line}>{a.title}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  card: { backgroundColor: HUB.surfaceRaised, borderColor: HUB.hairlineStrong, borderWidth: 1, borderRadius: HUB.radius.card, paddingVertical: 10, paddingHorizontal: 16, gap: 4, minWidth: 180 },
  xp: { color: HUB.amber, fontFamily: HUB.font.black, fontSize: 16 },
  line: { color: HUB.text, fontFamily: HUB.font.bold, fontSize: 13 },
  medalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  medal: { width: 24, height: 24 },
});
