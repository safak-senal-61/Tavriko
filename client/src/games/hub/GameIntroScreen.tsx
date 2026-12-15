import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isPlayable } from '../registry';
import type { GameDefinition } from '../types';
import { GameArtwork } from './GameArtwork';
import { HUB } from './hubTheme';

interface Props {
  game: GameDefinition;
  bestScore?: number;
  onBack: () => void;
  onPlay: () => void;
  /** Arkadaşla eşzamanlı yarış modunu açar; verilmezse düğme görünmez. */
  onPlayFriends?: () => void;
}

/**
 * Tek yeniden kullanılabilir iskelet; her oyun kendi çizimi, rengi ve
 * metinleriyle (registry'deki `theme`, `cover`, `intro`) kendi kimliğini taşır.
 */
export const GameIntroScreen: React.FC<Props> = ({ game, bestScore, onBack, onPlay, onPlayFriends }) => {
  const insets = useSafeAreaInsets();
  const playable = isPlayable(game);
  const { accent, onAccent } = game.theme;
  return (
    <View style={[styles.root, { backgroundColor: game.theme.surface }]} testID={`game-intro-${game.id}`}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.art}>
          <GameArtwork art={game.cover} theme={game.theme} />
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Oyun Merkezi'ne dön"
            testID="game-intro-back"
            style={({ pressed }) => [styles.back, { top: (Platform.OS === 'web' ? 0 : insets.top) + 10 }, pressed && { opacity: 0.8 }]}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path d="M15 5l-7 7 7 7" stroke={HUB.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
        </View>

        <View style={styles.body}>
          <Text style={[styles.category, { color: accent }]}>{game.category.toLocaleUpperCase('tr-TR')}</Text>
          <Text style={styles.title} accessibilityRole="header">{game.title}</Text>
          <Text style={styles.tagline}>{game.intro.tagline}</Text>

          <View style={styles.metaRow}>
            {game.intro.difficulty ? <Meta label="Zorluk" value={game.intro.difficulty} accent={accent} /> : null}
            {game.players ? <Meta label="Oyuncu" value={game.players} accent={accent} /> : null}
            {bestScore ? <Meta label="En iyi" value={String(bestScore)} accent={accent} /> : null}
          </View>

          {playable ? (
            <>
              <Text style={styles.block}>Amaç</Text>
              <Text style={styles.paragraph}>{game.intro.objective}</Text>

              <Text style={styles.block}>Nasıl oynanır</Text>
              {game.intro.howToPlay.map((step, i) => (
                <View key={i} style={styles.stepRow}>
                  <View style={[styles.stepNo, { borderColor: accent }]}><Text style={[styles.stepNoText, { color: accent }]}>{i + 1}</Text></View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}

              <Text style={styles.block}>Kurallar</Text>
              {game.intro.rules.map((rule, i) => (
                <View key={i} style={styles.ruleRow}>
                  <View style={[styles.ruleDash, { backgroundColor: accent }]} />
                  <Text style={styles.ruleText}>{rule}</Text>
                </View>
              ))}
            </>
          ) : (
            <Text style={styles.paragraph}>{game.shortDescription} Bu oyun henüz oynanamıyor; hazır olduğunda burada görünecek.</Text>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4, backgroundColor: game.theme.surface }]}>
        {playable && onPlayFriends ? (
          <Pressable
            onPress={onPlayFriends}
            accessibilityRole="button"
            accessibilityLabel={`${game.title} oyununu arkadaşlarınla oyna`}
            testID="game-intro-play-friends"
            style={({ pressed }) => [styles.friends, { borderColor: accent + '88' }, pressed && { opacity: 0.85 }]}
          >
            <Text style={[styles.friendsText, { color: accent }]}>ARKADAŞLA OYNA</Text>
          </Pressable>
        ) : null}
        <Pressable
          disabled={!playable}
          onPress={onPlay}
          accessibilityRole="button"
          accessibilityState={{ disabled: !playable }}
          accessibilityLabel={playable ? `${game.title} oyununu başlat` : `${game.title} yakında`}
          testID="game-intro-play"
          style={({ pressed }) => [styles.play, playable ? { backgroundColor: accent } : styles.playDisabled, pressed && playable && { opacity: 0.85 }]}
        >
          <Text style={[styles.playText, { color: playable ? onAccent : HUB.faint }]}>{playable ? 'OYNA' : 'YAKINDA'}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const Meta: React.FC<{ label: string; value: string; accent: string }> = ({ label, value, accent }) => (
  <View style={[styles.meta, { borderColor: accent + '55' }]}>
    <Text style={styles.metaLabel}>{label.toLocaleUpperCase('tr-TR')}</Text>
    <Text style={styles.metaValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1 },
  art: { height: 230, width: '100%' },
  back: {
    position: 'absolute', left: 14, width: 44, height: 44, borderRadius: HUB.radius.icon,
    backgroundColor: 'rgba(11,14,19,0.72)', alignItems: 'center', justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth, borderColor: HUB.hairlineStrong,
  },
  body: { padding: 20, width: '100%', maxWidth: 640, alignSelf: 'center' },
  category: { fontFamily: HUB.font.extra, fontSize: 11.5, letterSpacing: 2 },
  title: { color: HUB.text, fontFamily: HUB.font.black, fontSize: 30, lineHeight: 36, marginTop: 4, letterSpacing: -0.4 },
  tagline: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 15, lineHeight: 21, marginTop: 4 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  meta: { borderWidth: 1, borderRadius: HUB.radius.chip, paddingHorizontal: 10, paddingVertical: 6 },
  metaLabel: { color: HUB.faint, fontFamily: HUB.font.extra, fontSize: 9.5, letterSpacing: 1.4 },
  metaValue: { color: HUB.text, fontFamily: HUB.font.bold, fontSize: 14, marginTop: 1 },
  block: { color: HUB.text, fontFamily: HUB.font.black, fontSize: 17, marginTop: 24, marginBottom: 8 },
  paragraph: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 15, lineHeight: 22 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  stepNo: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNoText: { fontFamily: HUB.font.black, fontSize: 13 },
  stepText: { flex: 1, color: HUB.text, fontFamily: HUB.font.semi, fontSize: 15, lineHeight: 22, opacity: 0.92 },
  ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 8 },
  ruleDash: { width: 10, height: 2, marginTop: 11 },
  ruleText: { flex: 1, color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 14.5, lineHeight: 21 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: HUB.hairlineStrong, alignItems: 'center' },
  friends: { width: '100%', maxWidth: 640, minHeight: 46, borderRadius: HUB.radius.button, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  friendsText: { fontFamily: HUB.font.black, fontSize: 14, letterSpacing: 1.2 },
  play: { width: '100%', maxWidth: 640, minHeight: 54, borderRadius: HUB.radius.button, alignItems: 'center', justifyContent: 'center' },
  playDisabled: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: StyleSheet.hairlineWidth, borderColor: HUB.hairlineStrong },
  playText: { fontFamily: HUB.font.black, fontSize: 16, letterSpacing: 1.4 },
});
