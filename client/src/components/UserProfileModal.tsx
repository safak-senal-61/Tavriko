import React from 'react';
import { PlayerAvatar, PlayerName } from './PlayerCosmetics';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { PageShimmer } from './LoadingShimmer';
import { UserProfile } from '@trivia/shared';
import { THEME } from '../theme/tokens';
import { DEFAULT_API_BASE } from '../config';
import { CharacterAvatar } from './TavrikoIcons';
import { sound } from '../services/soundService';
import { useGameStore } from '../store/gameStore';
import { InfoHint } from './InfoHint';
import { PROFILE_IMG } from './DiscoveryArtwork';
import { PageLoadError } from './PageLoadError';
import { PAGE_TTL } from '../utils/pageDataCache';
import { profileUrl } from '../utils/pageResources';
import { usePageData } from '../utils/usePageData';

interface UserProfileModalProps {
  visible: boolean;
  userId: string | null;
  currentUserId?: string;
  onClose: () => void;
  apiBaseUrl?: string;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  visible,
  userId,
  currentUserId,
  onClose,
  apiBaseUrl,
}) => {
  const me = useGameStore(state => state.user);
  const viewer = me?.id;
  const token = useGameStore(state => state.token);
  const { data, loading, read } = usePageData<UserProfile>(
    visible && userId && viewer && userId !== viewer ? profileUrl(apiBaseUrl || DEFAULT_API_BASE, userId) : null,
    PAGE_TTL.profile, viewer, token);
  const profile = userId === viewer ? me : data;

  if (!visible) return null;

  const isMe = userId === currentUserId;
  const stats = profile?.stats;
  const matches = (stats as any)?.totalMatches || (stats as any)?.matchesPlayed || 0;
  const wins = stats?.wins || 0;
  const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0;
  const correct = stats?.correctAnswers || 0;
  const wrong = (stats as any)?.wrongAnswers ?? (stats?.totalAnswers ? Math.max(0, stats.totalAnswers - stats.correctAnswers) : 0);
  const totalAnswers = stats?.totalAnswers || (correct + wrong);
  const accuracy = totalAnswers > 0 ? Math.round((correct / totalAnswers) * 100) : 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.headerTitle}>
                {isMe ? 'SENİN PROFİLİN' : 'OYUNCU PROFİLİ'}
              </Text>
              {isMe && <View style={styles.meTag}><Text style={styles.meTagText}>SEN</Text></View>}
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => {
                sound.playSound('tap');
                onClose();
              }}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <PageShimmer label="Profil yükleniyor" shape="profile" />
          ) : !profile ? (
            <PageLoadError onRetry={() => void read(true).catch(() => {})} />
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Avatar & Identifiers */}
              <View style={styles.avatarWrap}>
                <View style={styles.avatarGlow}>
                  <PlayerAvatar
                    userId={profile.id}
                    seed={profile.avatarUrl || profile.displayName}
                    size={80}
                    cosmetics={profile.equippedFrame !== undefined || profile.equippedNameEffect !== undefined ? profile : undefined}
                  />
                </View>
                {profile.equippedBadge && (
                  <View style={styles.badgePill}>
                    <Text style={styles.badgeText}> {profile.equippedBadge}</Text>
                  </View>
                )}
                <PlayerName userId={profile.id} name={profile.displayName} style={styles.displayName} variant="hero" cosmetics={profile.equippedFrame !== undefined || profile.equippedNameEffect !== undefined ? profile : undefined} />
                {profile.username && (
                  <Text style={styles.username}>@{profile.username}</Text>
                )}
                <View style={styles.titlePill}>
                  <Text style={styles.titlePillText}>{profile.rankTitle || 'Acemi Kaşif'}</Text>
                </View>
              </View>

              {(profile as any).isPrivate ? (
                <View style={styles.errorWrap}>
                  <Text style={styles.errorText}>Bu profil gizli. İstatistikler yalnızca arkadaşlara açık.</Text>
                </View>
              ) : (
              <>
              {/* Rank & Level Bar */}
              <View style={styles.rankLevelRow}>
                <View style={styles.rankLevelItem}>
                  <Text style={styles.rankLevelLabel}>SEVİYE</Text>
                  <Text style={styles.rankLevelVal}>Lv. {profile.level || 1}</Text>
                </View>
                <View style={styles.rankLevelDivider} />
                <View style={styles.rankLevelItem}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={styles.rankLevelLabel}>LİG PUANI</Text>
                    <InfoHint topic="lp" size={14} label="Lig Puanı (LP) nedir?" />
                  </View>
                  <View style={styles.trophyRow}>
                    <Image source={PROFILE_IMG.lpEmblem} style={{ width: 22, height: 22 }} resizeMode="contain" />
                    <Text style={[styles.rankLevelVal, { color: '#FFC43D' }]}>
                      {profile.rankPoints || 1000}
                    </Text>
                  </View>
                </View>
                <View style={styles.rankLevelDivider} />
                <View style={styles.rankLevelItem}>
                  <Text style={styles.rankLevelLabel}>TOPLAM XP</Text>
                  <Text style={styles.rankLevelVal}>{profile.xp || 0}</Text>
                </View>
              </View>

              {/* 4 Key Stat Cards */}
              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statVal}>{matches}</Text>
                  <Text style={styles.statLabel}>Toplam Maç</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statVal, { color: '#6FE3C1' }]}>{wins}</Text>
                  <Text style={styles.statLabel}>Galibiyet</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statVal, { color: '#FFC43D' }]}>%{winRate}</Text>
                  <Text style={styles.statLabel}>Kazanma Oranı</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statVal, { color: '#FF708F' }]}>{stats?.bestStreak || 0}</Text>
                  <Text style={styles.statLabel}>En İyi Seri</Text>
                </View>
              </View>

              {/* Accuracy Bar */}
              <View style={styles.accuracyCard}>
                <View style={styles.accuracyHeader}>
                  <Text style={styles.accuracyTitle}>Cevap İsabeti</Text>
                  <Text style={styles.accuracyPercent}>%{accuracy}</Text>
                </View>
                <View style={styles.accuracyTrack}>
                  <View
                    style={[
                      styles.accuracyFill,
                      { width: `${Math.min(100, Math.max(0, accuracy))}%` },
                    ]}
                  />
                </View>
                <View style={styles.accuracyFooter}>
                  <Text style={styles.accuracyDetail}>✓ {correct} Doğru</Text>
                  <Text style={styles.accuracyDetail}>✕ {wrong} Yanlış</Text>
                </View>
              </View>
              </>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 2, 16, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    backgroundColor: '#1E0E3E',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.35)',
    borderRadius: THEME.radius.xl,
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontFamily: THEME.fonts.display,
    fontSize: 18,
    color: '#FFC43D',
    letterSpacing: 1,
  },
  meTag: {
    backgroundColor: '#6B3CFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radius.sm,
  },
  meTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: THEME.fonts.bold,
  },
  errorWrap: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  errorText: {
    color: '#FF5C77',
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  avatarWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarGlow: {
    padding: 4,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 196, 61, 0.15)',
    borderWidth: 2,
    borderColor: '#FFC43D',
    marginBottom: 8,
  },
  badgePill: {
    backgroundColor: 'rgba(255, 196, 61, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: THEME.radius.md,
    marginBottom: 6,
  },
  badgeText: {
    color: '#FFC43D',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },
  displayName: {
    fontFamily: THEME.fonts.display,
    fontSize: 22,
    color: '#FFFFFF',
  },
  username: {
    fontFamily: THEME.fonts.medium,
    fontSize: 12,
    color: '#D9CDF5',
    marginTop: 2,
  },
  titlePill: {
    backgroundColor: 'rgba(107, 60, 255, 0.3)',
    borderWidth: 1,
    borderColor: '#6B3CFF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: THEME.radius.md,
    marginTop: 8,
  },
  titlePillText: {
    color: '#D9CDF5',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },
  rankLevelRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(10, 4, 24, 0.6)',
    borderRadius: THEME.radius.md,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    marginBottom: 14,
  },
  rankLevelItem: {
    flex: 1,
    alignItems: 'center',
  },
  rankLevelLabel: {
    color: '#D9CDF5',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
    marginBottom: 2,
  },
  rankLevelVal: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.display,
  },
  rankLevelDivider: {
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  trophyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: THEME.radius.md,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  statVal: {
    fontFamily: THEME.fonts.display,
    fontSize: 20,
    color: '#FFFFFF',
  },
  statLabel: {
    color: '#D9CDF5',
    fontSize: 11,
    fontFamily: THEME.fonts.medium,
    marginTop: 2,
  },
  accuracyCard: {
    backgroundColor: 'rgba(10, 4, 24, 0.6)',
    borderRadius: THEME.radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  accuracyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  accuracyTitle: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
  },
  accuracyPercent: {
    color: '#6FE3C1',
    fontSize: 13,
    fontFamily: THEME.fonts.display,
  },
  accuracyTrack: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  accuracyFill: {
    height: '100%',
    backgroundColor: '#6FE3C1',
    borderRadius: 4,
  },
  accuracyFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  accuracyDetail: {
    color: '#D9CDF5',
    fontSize: 11,
    fontFamily: THEME.fonts.medium,
  },
});
