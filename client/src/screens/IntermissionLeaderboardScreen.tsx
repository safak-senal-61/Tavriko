import React from 'react';

import { PlayerAvatar, PlayerName } from '../components/PlayerCosmetics';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { PlayerScoreSummary } from '@trivia/shared';
import { THEME } from '../theme/tokens';
import { sound } from '../services/soundService';
import {
  TavrikoScreen,
  TavrikoProgressBar,
  CharacterAvatar,
  XpStarIcon,
} from '../components/TavrikoIcons';
interface IntermissionLeaderboardScreenProps {
  currentRound: number;
  totalRounds: number;
  leaderboard: PlayerScoreSummary[];
  currentUserId: string;
  onExit?: () => void;
}
export const IntermissionLeaderboardScreen: React.FC<
  IntermissionLeaderboardScreenProps
> = ({ currentRound, leaderboard, currentUserId, onExit }) => {
  return (
    <TavrikoScreen safeBottom>
      <View style={styles.topRow}>
        {onExit && (
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => {
              sound.playSound('tap');
              onExit();
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.title}>SORU {currentRound} SONUÇLARI</Text>
          <Text style={styles.subtitle}>Canlı sıralama</Text>
        </View>
        {onExit && <View style={styles.closeBtnPlaceholder} />}
      </View>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.listCard}>
          {leaderboard.map((item, idx) => {
            const isMe = item.playerId === currentUserId;
            return (
              <View
                key={item.playerId}
                style={[styles.playerRow, isMe && styles.playerRowMe]}
              >
                <Text style={styles.rankText}>{item.rank || idx + 1}</Text>
                <PlayerAvatar userId={item.playerId} seed={item.avatarUrl || item.displayName} size={34} />
                <PlayerName userId={item.playerId} name={item.displayName} style={styles.nameText} numberOfLines={1} />
                <Text
                  style={[
                    styles.deltaText,
                    { color: item.score > 0 ? '#7CFC8A' : '#CBBFE8' },
                  ]}
                >
                  {item.score > 0 ? `+120` : '0'}
                </Text>
                <XpStarIcon size={18} />
                <Text style={styles.scoreText}>{item.score}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.bottomTimerWrap}>
          <Text style={styles.nextQuestionText}>Sıradaki soru 3s</Text>
          <TavrikoProgressBar progress={60} height={12} />
        </View>
      </ScrollView>
    </TavrikoScreen>
  );
};
const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: THEME.radius.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.lines.strong,
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: THEME.fonts.extraBold,
  },
  closeBtnPlaceholder: {
    width: 36,
    height: 36,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 32,
  },
  title: {
    fontFamily: THEME.fonts.display,
    fontSize: 36,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 14,
    marginBottom: 4,
  },
  subtitle: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
    textAlign: 'center',
    marginBottom: 14,
  },
  listCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    borderRadius: THEME.radius.lg,
    padding: 8,
    gap: 4,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    paddingHorizontal: 12,
    gap: 10,
    borderRadius: THEME.radius.md,
  },
  playerRowMe: {
    backgroundColor: THEME.surfaces.elevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.7)',
  },
  rankText: {
    width: 18,
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: THEME.fonts.extraBold,
  },
  nameText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: THEME.fonts.extraBold,
  },
  deltaText: {
    width: 44,
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
  },
  scoreText: {
    minWidth: 42,
    textAlign: 'right',
    color: '#FFC43D',
    fontSize: 14,
    fontFamily: THEME.fonts.extraBold,
  },
  bottomTimerWrap: {
    marginTop: 30,
  },
  nextQuestionText: {
    fontFamily: THEME.fonts.display,
    fontSize: 20,
    color: '#FFA54A',
    textAlign: 'center',
    marginBottom: 10,
  },
});