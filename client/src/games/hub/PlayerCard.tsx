import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ACHIEVEMENTS, levelProgress, currentStreak, suggestNextGame } from '../progress';
import { calculateLevelFromXp } from '@trivia/shared';
import { useGameStore } from '../../store/gameStore';
import { hydrateProgress, useProgressStore } from '../progressStore';
import { useGameHubStore } from '../hubStore';
import { getRegistry, isPlayable } from '../registry';
import { HUB } from './hubTheme';
import { MEDAL_OFF, MEDAL_ON } from './medalImages';


/** Oyun Merkezi'nde tüm mini oyunların ortak ilerlemesini ve sıradaki oyun önerisini gösterir. */
export const PlayerCard: React.FC<{ onOpenGame: (id: string) => void }> = ({ onOpenGame }) => {
  const progress = useProgressStore(s => s.progress);
  const hydrated = useProgressStore(s => s.hydrated);
  const lastOutcome = useProgressStore(s => s.lastOutcome);
  const overrides = useGameHubStore(s => s.overrides);
  const history = useGameHubStore(s => s.history);
  const [open, setOpen] = useState(false);

  useEffect(() => { void hydrateProgress(); }, []);

  const account = useGameStore(s => s.user);
  const local = levelProgress(progress.xp);
  // Hesap cüzdanı varsa seviye/puan oradan gelir: mini oyunlarda kazanılan XP,
  // bilgi yarışmasıyla aynı hesaba yazıldığı için tek bir ilerleme gösterilir.
  const accountLevel = account ? calculateLevelFromXp(account.xp || 0) : null;
  const level = account && accountLevel ? account.level || accountLevel.level : local.level;
  const into = accountLevel ? accountLevel.currentLevelXp : local.into;
  const span = accountLevel ? accountLevel.nextLevelXpRequired : local.span;
  const ratio = accountLevel ? Math.max(0, Math.min(1, accountLevel.progressPct / 100)) : local.ratio;
  const streak = currentStreak(progress.days, Date.now());
  const unlockedCount = ACHIEVEMENTS.filter(a => progress.unlocked[a.id]).length;

  const games = useMemo(() => getRegistry(overrides).discover().filter(isPlayable), [overrides]);
  const nextId = useMemo(() => suggestNextGame(games.map(g => g.id), history, lastOutcome?.gameId), [games, history, lastOutcome]);
  const next = games.find(g => g.id === nextId);

  const width = useSharedValue(0);
  useEffect(() => { width.value = withTiming(ratio, { duration: 700 }); }, [ratio, width]);
  const barStyle = useAnimatedStyle(() => ({ width: `${Math.round(width.value * 100)}%` }));

  if (!hydrated) return null;

  return (
    <View style={styles.card} testID="hub-player-card">
      <View style={styles.row}>
        <View style={styles.levelBox}>
          <Text style={styles.levelLabel}>SEVİYE</Text>
          <Text style={styles.levelValue}>{level}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.xpText}>
            {account ? `${account.xp} XP · ${account.coins} jeton` : `${progress.xp} puan`} · {into}/{span} sonraki seviyeye
          </Text>
          <View style={styles.track}><Animated.View style={[styles.fill, barStyle]} /></View>
          <Text style={styles.meta}>
            {streak > 0 ? `${streak} günlük seri · ` : ''}{progress.totalPlays} oyun · {unlockedCount}/{ACHIEVEMENTS.length} başarım
          </Text>
        </View>
      </View>

      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.medalRow} testID="hub-medals-toggle">
        {ACHIEVEMENTS.map(a => (
          <Image key={a.id} source={progress.unlocked[a.id] ? MEDAL_ON : MEDAL_OFF} style={styles.medal} resizeMode="contain" accessibilityLabel={`${a.title}: ${progress.unlocked[a.id] ? 'açıldı' : 'kilitli'}`} />
        ))}
      </Pressable>

      {open ? (
        <View style={styles.list}>
          {ACHIEVEMENTS.map(a => (
            <View key={a.id} style={styles.listItem}>
              <Text style={[styles.itemTitle, !progress.unlocked[a.id] && styles.locked]}>{a.title}</Text>
              <Text style={styles.itemDesc}>{a.description}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {next ? (
        <Pressable onPress={() => onOpenGame(next.id)} accessibilityRole="button" accessibilityLabel={`Sıradaki oyun: ${next.title}`} style={({ pressed }) => [styles.next, pressed && { opacity: 0.8 }]} testID="hub-next-game">
          <View style={[styles.dot, { backgroundColor: next.theme.accent }]} />
          <View style={styles.flex}>
            <Text style={styles.nextLabel}>{history[next.id] ? 'SIRADAKİ ÖNERİ' : 'HENÜZ DENEMEDİN'}</Text>
            <Text style={styles.nextTitle} numberOfLines={1}>{next.title}</Text>
          </View>
          <Text style={styles.nextGo}>Oyna</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: HUB.surface, borderColor: HUB.hairline, borderWidth: 1, borderRadius: HUB.radius.card, padding: 14, marginTop: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  levelBox: { width: 58, height: 58, borderRadius: HUB.radius.icon, borderWidth: 1, borderColor: HUB.hairlineStrong, alignItems: 'center', justifyContent: 'center' },
  levelLabel: { color: HUB.muted, fontFamily: HUB.font.bold, fontSize: 9, letterSpacing: 1 },
  levelValue: { color: HUB.amber, fontFamily: HUB.font.black, fontSize: 24, lineHeight: 28 },
  xpText: { color: HUB.text, fontFamily: HUB.font.semi, fontSize: 13 },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', marginVertical: 6, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: HUB.amber },
  meta: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 12 },
  medalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 44, alignItems: 'center' },
  medal: { width: 34, height: 34 },
  list: { gap: 8, borderTopColor: HUB.hairline, borderTopWidth: 1, paddingTop: 10 },
  listItem: { gap: 1 },
  itemTitle: { color: HUB.text, fontFamily: HUB.font.bold, fontSize: 13 },
  locked: { color: HUB.muted },
  itemDesc: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 12 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: HUB.radius.button, borderWidth: 1, borderColor: HUB.hairlineStrong, paddingHorizontal: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  nextLabel: { color: HUB.muted, fontFamily: HUB.font.bold, fontSize: 10, letterSpacing: 1 },
  nextTitle: { color: HUB.text, fontFamily: HUB.font.extra, fontSize: 15 },
  nextGo: { color: HUB.amber, fontFamily: HUB.font.extra, fontSize: 14 },
});
