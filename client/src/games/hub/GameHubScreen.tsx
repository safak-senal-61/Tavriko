import React, { useEffect, useMemo } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cdnImage } from '../../utils/cdn';
import { GradientFill } from '../../components/TavrikoGradient';
import { getRegistry, isPlayable } from '../registry';
import { hydrateGameHub, refreshGameOverrides, useGameHubStore } from '../hubStore';
import type { GameDefinition } from '../types';
import { GameArtwork, hasGameCardImage } from './GameArtwork';
import { HUB } from './hubTheme';
import { PlayerCard } from './PlayerCard';

const LOGO = cdnImage('images/brand/logo_full.png');
const FEATURED_ART = cdnImage('images/duel_arena_banner.jpg');

interface Props {
  onPlayTavriko: () => void;
  onOpenGame: (gameId: string) => void;
  onProfile: () => void;
  onSettings: () => void;
}

const ProfileGlyph = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={8.5} r={3.6} stroke={HUB.text} strokeWidth={1.7} />
    <Path d="M4.8 19.5c.9-3.4 3.5-5 7.2-5s6.3 1.6 7.2 5" stroke={HUB.text} strokeWidth={1.7} strokeLinecap="round" />
  </Svg>
);

const SettingsGlyph = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke={HUB.text} strokeWidth={1.7} strokeLinecap="round" />
    <Circle cx={15} cy={7} r={2.2} stroke={HUB.text} strokeWidth={1.7} />
    <Circle cx={9} cy={17} r={2.2} stroke={HUB.text} strokeWidth={1.7} />
  </Svg>
);

const IconButton: React.FC<{ label: string; onPress: () => void; children: React.ReactNode }> = ({ label, onPress, children }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    hitSlop={4}
    style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
  >
    {children}
  </Pressable>
);

const Chip: React.FC<{ label: string; tone?: 'plain' | 'accent'; color?: string }> = ({ label, tone = 'plain', color }) => (
  <View style={[styles.chip, tone === 'accent' && { backgroundColor: color, borderColor: color }]}>
    <Text style={[styles.chipText, tone === 'accent' && { color: HUB.onAmber }]} numberOfLines={1}>{label}</Text>
  </View>
);

const FeaturedCard: React.FC<{ onPlay: () => void; wide: boolean }> = ({ onPlay, wide }) => (
  <View style={[styles.hero, wide && styles.heroWide]} testID="hub-featured-tavriko">
    <View style={[styles.heroArt, wide && styles.heroArtWide]}>
      <Image source={FEATURED_ART} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
      <GradientFill colors={['rgba(11,14,19,0.15)', 'rgba(11,14,19,0.55)', 'rgba(11,14,19,0.97)']} stops={[0, 0.55, 1]} />
      <View style={styles.heroTopRow}>
        <Chip label="ANA OYUN" tone="accent" color={HUB.amber} />
      </View>
      <Image source={LOGO} style={styles.heroLogo} resizeMode="contain" accessibilityLabel="Tavriko logosu" />
    </View>
    <View style={styles.heroBody}>
      <Text style={styles.heroTitle}>Tavriko</Text>
      <Text style={styles.heroDesc}>Bilgini sına, arkadaşlarına meydan oku ve liderlik tablosunda yüksel.</Text>
      <View style={styles.modeRow}>
        {['Tek oyunculu', 'Herkese açık lobi', 'Özel oda'].map(m => (
          <View key={m} style={styles.modeTag}><Text style={styles.modeTagText}>{m}</Text></View>
        ))}
      </View>
      <Pressable
        onPress={onPlay}
        accessibilityRole="button"
        accessibilityLabel="Tavriko'yu oyna"
        testID="hub-play-tavriko"
        style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
      >
        <Text style={styles.primaryButtonText}>TAVRİKO'YU OYNA</Text>
      </Pressable>
    </View>
  </View>
);

const GameCard: React.FC<{ game: GameDefinition; compact: boolean; best?: number; onOpen: (id: string) => void }> = ({ game, compact, best, onOpen }) => {
  const playable = isPlayable(game);
  const soon = !playable;
  const poster = hasGameCardImage(game.cover);
  return (
    <View style={[styles.card, poster && styles.cardPoster, compact ? styles.cardCompact : styles.cardFull, { borderColor: playable ? game.theme.accent + '55' : HUB.hairline }]} testID={`hub-card-${game.id}`}>
      <View style={poster ? styles.cardArtPoster : [styles.cardArt, compact && styles.cardArtCompact]}>
        <GameArtwork art={game.cover} theme={game.theme} muted={soon} />
        <View style={styles.cardBadges}>
          {playable && game.isNew ? <Chip label="YENİ" tone="accent" color={game.theme.accent} /> : null}
          {soon ? <Chip label="YAKINDA" /> : null}
        </View>
      </View>
      <View style={[styles.cardBody, poster && styles.cardBodyPoster]}>
        <Text style={[styles.cardCategory, { color: soon ? HUB.faint : game.theme.accent }]} numberOfLines={1}>
          {game.category.toLocaleUpperCase('tr-TR')}{!poster && game.players && playable ? `  ·  ${game.players}` : ''}
        </Text>
        <Text style={[styles.cardTitle, poster && styles.cardTitlePoster, soon && { color: HUB.muted }]} numberOfLines={poster ? 1 : 2}>{game.title}</Text>
        <Text style={[styles.cardDesc, poster && styles.cardDescPoster]} numberOfLines={poster ? 2 : compact ? 3 : 2}>{game.shortDescription}</Text>
        {playable && best ? <Text style={styles.cardBest}>En iyi: {best}</Text> : null}
        <Pressable
          disabled={soon}
          onPress={() => onOpen(game.id)}
          accessibilityRole="button"
          accessibilityState={{ disabled: soon }}
          accessibilityLabel={soon ? `${game.title}, yakında` : `${game.title} oyununu aç`}
          testID={`hub-open-${game.id}`}
          style={({ pressed }) => [
            styles.cardButton,
            poster && styles.cardButtonPoster,
            soon ? styles.cardButtonDisabled : { backgroundColor: game.theme.accent },
            pressed && !soon && styles.pressed,
          ]}
        >
          <Text style={[styles.cardButtonText, { color: soon ? HUB.faint : game.theme.onAccent }]}>{soon ? 'YAKINDA' : 'OYNA'}</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const GameHubScreen: React.FC<Props> = ({ onPlayTavriko, onOpenGame, onProfile, onSettings }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const overrides = useGameHubStore(s => s.overrides);
  const history = useGameHubStore(s => s.history);
  const games = useMemo(() => getRegistry(overrides).discover(), [overrides]);
  const wide = width >= 720;
  const playableGames = games.filter(isPlayable);
  const upcoming = games.filter(g => !isPlayable(g));

  useEffect(() => {
    void hydrateGameHub();
    void refreshGameOverrides();
  }, []);

  return (
    <View style={styles.root} testID="game-hub-screen">
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: (Platform.OS === 'web' ? 0 : insets.top) + 12, paddingBottom: Math.max(insets.bottom, 12) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.eyebrow}>TAVRİKO</Text>
              <Text style={styles.headerTitle} accessibilityRole="header">Oyun Merkezi</Text>
            </View>
            <View style={styles.headerActions}>
              <IconButton label="Profil" onPress={onProfile}><ProfileGlyph /></IconButton>
              <IconButton label="Ayarlar" onPress={onSettings}><SettingsGlyph /></IconButton>
            </View>
          </View>

          <FeaturedCard onPlay={onPlayTavriko} wide={wide} />

          <PlayerCard onOpenGame={onOpenGame} />

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle} accessibilityRole="header">Keşfet &amp; Oyna</Text>
            <Text style={styles.sectionDesc}>Yeni oyunları keşfet, farklı meydan okumaları dene ve eğlen.</Text>
          </View>

          {playableGames.map(game => (
            <GameCard key={game.id} game={game} compact={false} best={history[game.id]?.bestScore} onOpen={onOpenGame} />
          ))}
          <View style={styles.grid}>
            {upcoming.map(game => (
              <GameCard key={game.id} game={game} compact best={undefined} onOpen={onOpenGame} />
            ))}
          </View>
          {games.length === 0 ? <Text style={styles.empty}>Şu an gösterilecek oyun yok.</Text> : null}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: HUB.bg },
  scroll: { alignItems: 'center', paddingHorizontal: 16 },
  column: { width: '100%', maxWidth: 720 },
  pressed: { opacity: 0.82 },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 16 },
  headerTitleWrap: { flexShrink: 1 },
  eyebrow: { color: HUB.amber, fontFamily: HUB.font.extra, fontSize: 11, letterSpacing: 2.2 },
  headerTitle: { color: HUB.text, fontFamily: HUB.font.black, fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconButton: {
    width: 44, height: 44, borderRadius: HUB.radius.icon, alignItems: 'center', justifyContent: 'center',
    backgroundColor: HUB.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: HUB.hairlineStrong,
  },
  hero: { backgroundColor: HUB.surface, borderRadius: HUB.radius.hero, overflow: 'hidden', borderWidth: 1, borderColor: HUB.hairlineStrong },
  heroWide: { flexDirection: 'row' },
  heroArt: { height: 190, overflow: 'hidden', justifyContent: 'space-between', padding: 12 },
  heroArtWide: { width: '48%', height: undefined, minHeight: 280 },
  heroTopRow: { flexDirection: 'row' },
  heroLogo: { position: 'absolute', right: 14, bottom: 8, width: 92, height: 82 },
  heroBody: { padding: 16, flex: 1 },
  heroTitle: { color: HUB.text, fontFamily: HUB.font.black, fontSize: 26, letterSpacing: -0.2 },
  heroDesc: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 14, lineHeight: 20, marginTop: 4 },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  modeTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: HUB.radius.chip, borderWidth: StyleSheet.hairlineWidth, borderColor: HUB.hairlineStrong },
  modeTagText: { color: HUB.muted, fontFamily: HUB.font.bold, fontSize: 11.5 },
  primaryButton: {
    marginTop: 16, minHeight: 52, borderRadius: HUB.radius.button, backgroundColor: HUB.amber,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  primaryButtonText: { color: HUB.onAmber, fontFamily: HUB.font.black, fontSize: 16, letterSpacing: 1.1 },
  chip: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: HUB.radius.chip, borderWidth: 1, borderColor: HUB.hairlineStrong, backgroundColor: 'rgba(11,14,19,0.7)' },
  chipText: { color: HUB.text, fontFamily: HUB.font.extra, fontSize: 10.5, letterSpacing: 1.2 },
  sectionHead: { marginTop: 28, marginBottom: 12 },
  sectionTitle: { color: HUB.text, fontFamily: HUB.font.black, fontSize: 21, letterSpacing: -0.2 },
  sectionDesc: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 13.5, lineHeight: 19, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { backgroundColor: HUB.surface, borderRadius: HUB.radius.card, overflow: 'hidden', borderWidth: 1, marginBottom: 12 },
  cardFull: { width: '100%' },
  cardCompact: { flexGrow: 1, flexBasis: 150, minWidth: 150, maxWidth: '100%', marginBottom: 0 },
  cardPoster: { flexDirection: 'row', alignItems: 'stretch', minHeight: 168 },
  cardArt: { height: 150 },
  cardArtCompact: { height: 100 },
  cardArtPoster: { width: 140, height: 168 },
  cardBadges: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  cardBody: { padding: 12 },
  cardBodyPoster: { flex: 1, justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 12 },
  cardCategory: { fontFamily: HUB.font.extra, fontSize: 10.5, letterSpacing: 1.4 },
  cardTitle: { color: HUB.text, fontFamily: HUB.font.black, fontSize: 18, marginTop: 3 },
  cardTitlePoster: { fontSize: 16, marginTop: 2 },
  cardDesc: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 13, lineHeight: 18, marginTop: 3 },
  cardDescPoster: { fontSize: 12.5, lineHeight: 16, marginTop: 2 },
  cardBest: { color: HUB.faint, fontFamily: HUB.font.bold, fontSize: 12, marginTop: 6 },
  cardButton: { marginTop: 12, minHeight: 46, borderRadius: HUB.radius.button, alignItems: 'center', justifyContent: 'center' },
  cardButtonPoster: { marginTop: 8, minHeight: 40 },
  cardButtonDisabled: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: StyleSheet.hairlineWidth, borderColor: HUB.hairlineStrong },
  cardButtonText: { fontFamily: HUB.font.black, fontSize: 14, letterSpacing: 1.2 },
  empty: { color: HUB.muted, fontFamily: HUB.font.semi, fontSize: 14, textAlign: 'center', paddingVertical: 24 },
});
