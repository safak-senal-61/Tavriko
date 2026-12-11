import { cdnImage } from '../utils/cdn';
import { PlayerAvatar, PlayerName } from '../components/PlayerCosmetics';
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ImageSourcePropType,
  Animated,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Reanimated, { FadeInDown } from 'react-native-reanimated';
import { ChevronRight } from 'lucide-react-native';
import { UserProfile, calculateLevelFromXp } from '@trivia/shared';
import { resolveProfileTitle } from '../utils/profileTitle';
import { THEME } from '../theme/tokens';
import { useNavBottomPad } from '../utils/safeArea';
import { sound } from '../services/soundService';
import {
  TavrikoScreen,
  TavrikoTopBar,
  TavrikoBottomNav,
  CharacterAvatar,
  CoinIcon,
  GemIcon,
  LaurelIcon,
  StreakFlameIcon,
} from '../components/TavrikoIcons';
import { GradientFill, formatNumberTR } from '../components/TavrikoGradient';
import { STORE_IMG, UI_IMG } from '../components/StoreKit';
import { NotificationBell } from '../components/NotificationUI';
import { InfoHint } from '../components/InfoHint';
import { useUnreadCount } from '../store/notificationStore';
import { getHomeWebSizing } from '../navigation/webLayout';

const compactHeaderBalance = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });
const formatHeaderBalance = (amount: number | undefined, compact: boolean, tight: boolean) =>
  compact && Math.abs(amount ?? 0) >= (tight ? 10_000 : 100_000)
    ? compactHeaderBalance.format(amount ?? 0)
    : formatNumberTR(amount);

const LOGO_MARK = cdnImage('images/logo_mark.png');
// 1v1 hızlı eşleşme bannerı PAKET İÇİNDEN yüklenir (require). CDN'den
// çekilen büyük PNG bazı Android cihazlarda çözülemeyip kartı boş
// bırakıyordu; paket içi require ağ/codec bağımlılığı olmadan her
// cihazda çalışır.
const DUEL_BANNER: ImageSourcePropType = cdnImage('images/duel_banner.png');
const MODE_IMAGES = {
  customRoom: cdnImage('images/modes/custom_room.png'),
  singlePlayer: cdnImage('images/modes/single_player.png'),
  daily: cdnImage('images/modes/daily.png'),
  friends: cdnImage('images/modes/friends.png'),
};

interface HomeScreenProps {
  wideLayout?: boolean;
  user: UserProfile;
  isGuest?: boolean;
  onQuickMatch: () => void;
  onCustomRoom: () => void;
  onExploreCategories: () => void;
  onDailyChallenge: () => void;
  onPractice: () => void;
  onLeaderboard: () => void;
  onFriends: () => void;
  onProfile: () => void;
  onNotifications: () => void;
  onSettings: () => void;
  onSeason?: () => void;
  onShop?: (tab?: 'gold' | 'diamonds') => void;
  onEvents?: () => void;
  onInventory?: () => void;
  onRewards?: () => void;
  onProLeague?: () => void;
  onLoginPrompt?: () => void;
  onQuizAcademy?: () => void;
}

const useNative = Platform.OS !== 'web';

/** 2x2 ızgaradaki tek bir mod kartı (sol: 3D görsel, sağ: başlık + ok) */
const ModeTile: React.FC<{
  label: string;
  image: ImageSourcePropType;
  onPress: () => void;
  wide?: boolean;
  short?: boolean;
  portraitHeight?: number;
}> = ({ label, image, onPress, wide, short, portraitHeight }) => (
  <TouchableOpacity
    style={[styles.modeTile, wide && styles.modeTileWide]}
    onPress={() => {
      sound.playSound('tap');
      sound.triggerHaptic('light');
      onPress();
    }}
    activeOpacity={0.85}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <Image
      source={image}
      style={[
        styles.modeTileImg,
        wide && styles.modeTileImgWide,
        short && styles.modeTileImgShort,
        portraitHeight ? { width: Math.min(106, portraitHeight - 39), height: Math.min(106, portraitHeight - 39) } : null,
      ]}
      resizeMode="contain"
    />
    <View style={[styles.modeTileLabelRow, wide && styles.modeTileLabelWide]}>
      <Text
        style={[styles.modeTileText, wide && styles.modeTileTextWide, portraitHeight ? styles.modeTileTextPortrait : null]}
        numberOfLines={wide ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {label}
      </Text>
      <ChevronRight size={16} color={THEME.text.secondary} strokeWidth={2.4} />
    </View>
  </TouchableOpacity>
);

/** Alt menü üstündeki premium özellik döşemesi: 3D ikon görseli + eşit ölçü */
const FeatureTile: React.FC<{
  label: string;
  icon: ImageSourcePropType;
  onPress: () => void;
  wide?: boolean;
}> = ({ label, icon, onPress, wide }) => (
  <TouchableOpacity
    style={[styles.featureTile, wide && styles.featureTileWide]}
    onPress={() => {
      sound.playSound('tap');
      sound.triggerHaptic('light');
      onPress();
    }}
    activeOpacity={0.85}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <Image source={icon} style={[styles.featureTileIcon, wide && styles.featureTileIconWide]} resizeMode="contain" />
    <Text style={[styles.featureTileText, wide && styles.featureTileTextWide]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
      {label}
    </Text>
  </TouchableOpacity>
);

export const HomeScreen: React.FC<HomeScreenProps> = ({
  wideLayout = false,
  user,
  isGuest = false,
  onQuickMatch,
  onCustomRoom,
  onExploreCategories,
  onDailyChallenge,
  onPractice,
  onLeaderboard,
  onFriends,
  onProfile,
  onNotifications,
  onSeason,
  onShop,
  onEvents,
  onInventory,
  onRewards,
  onProLeague,
  onLoginPrompt,
  onQuizAcademy,
}) => {
  const navPad = useNavBottomPad(104);
  const academyAccount = user.email || user.displayName;
  // Giriş animasyonu + OYNA butonu nabız efekti
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: useNative,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 7,
        useNativeDriver: useNative,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const narrow = windowWidth < 390;
  const tightHeader = windowWidth <= 340;
  const compactHeader = windowWidth < 440;
  const compactBalances = windowWidth < 540;
  const useWebNav = Platform.OS === 'web';
  const { short: shortLayout, portrait: portraitLayout, heroHeight, modeHeight } =
    getHomeWebSizing(windowWidth, windowHeight, wideLayout);
  const sideBySide = wideLayout && !portraitLayout;
  const prog = calculateLevelFromXp(user.xp ?? 0);
  const completedToday = Boolean(user.dailyChallenge?.completedToday);
  const streakDays = Math.max(1, user.dailyStreak ?? 1);
  const unread = useUnreadCount();

  return (
    <TavrikoScreen mainTab>
      {/* Üst Bar: Logo + Altın + Elmas + Bildirim */}
      {isGuest ? (
        <TavrikoTopBar
          leftType="bell"
          onLeftPress={onNotifications}
          isGuest
          onGuestLoginPress={onLoginPrompt}
          onAvatarPress={onProfile}
        />
      ) : (
        <View testID="home-header" style={[styles.headerRow, compactHeader && styles.headerRowCompact]}>
          <View style={[styles.brandGroup, compactHeader && styles.brandGroupCompact]}>
            <Image source={LOGO_MARK} style={[styles.brandMark, compactHeader && styles.brandMarkNarrow, tightHeader && styles.brandMarkTight]} resizeMode="contain" />
            <Text style={[styles.brandText, compactHeader && styles.brandTextNarrow, tightHeader && styles.brandTextTight]} numberOfLines={1}>
              Tavriko
            </Text>
          </View>
          <View style={[styles.headerRight, compactHeader && styles.headerRightCompact]}>
            <TouchableOpacity
              style={[styles.currencyPill, compactHeader && styles.currencyPillNarrow, tightHeader && styles.currencyPillTight]}
              onPress={() => {
                if (onShop) {
                  sound.playSound('reward');
                  sound.triggerHaptic('light');
                  onShop('gold');
                }
              }}
              activeOpacity={onShop ? 0.8 : 1}
              accessibilityRole="button"
              accessibilityLabel={`Altın: ${formatNumberTR(user.coins)}`}
            >
              <CoinIcon size={tightHeader ? 15 : compactHeader ? 18 : 22} />
              <Text numberOfLines={1} style={[styles.currencyText, compactHeader && styles.currencyTextNarrow, tightHeader && styles.currencyTextTight]}>{formatHeaderBalance(user.coins, compactBalances, tightHeader)}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.currencyPill, compactHeader && styles.currencyPillNarrow, tightHeader && styles.currencyPillTight]}
              onPress={() => {
                if (onShop) {
                  sound.playSound('reward');
                  sound.triggerHaptic('light');
                  onShop('diamonds');
                }
              }}
              activeOpacity={onShop ? 0.8 : 1}
              accessibilityRole="button"
              accessibilityLabel={`Elmas: ${formatNumberTR(user.gems)}`}
            >
              <GemIcon size={tightHeader ? 14 : compactHeader ? 16 : 20} />
              <Text numberOfLines={1} style={[styles.currencyText, compactHeader && styles.currencyTextNarrow, tightHeader && styles.currencyTextTight]}>{formatHeaderBalance(user.gems, compactBalances, tightHeader)}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.bellButton, compactHeader && styles.bellButtonCompact]}
              hitSlop={{ top: 5, bottom: 5 }}
              onPress={() => {
                sound.playSound('tap');
                sound.triggerHaptic('light');
                onNotifications();
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Bildirimler, ${unread} okunmamış`}
            >
              <NotificationBell size={compactHeader ? 16 : 21} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.scrollContent, useWebNav && styles.scrollContentWeb, isGuest && { paddingBottom: 36 }, !useWebNav && !isGuest && { paddingBottom: navPad }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          {/* Misafir modu bilgilendirmesi */}
          {isGuest && (
            <TouchableOpacity
              style={styles.guestNoticeBanner}
              onPress={() => {
                sound.playSound('tap');
                if (onLoginPrompt) onLoginPrompt();
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.guestNoticeText}>
                Misafir modu · Yalnızca Keşfet açık · Giriş için dokun
              </Text>
            </TouchableOpacity>
          )}

          <Reanimated.View entering={FadeInDown.delay(60).duration(380)}>
          {/* Profil Kartı: Avatar + İsim + Seviye + XP */}
          <TouchableOpacity
            style={[styles.profileCard, shortLayout && styles.profileCardShort]}
            onPress={() => {
              sound.playSound('tap');
              if (onSeason) onSeason();
              else onProfile();
            }}
            activeOpacity={0.85}
          >
            <View style={[styles.profileAvatarWrap, shortLayout && styles.profileAvatarWrapShort]}>
              <PlayerAvatar
                userId={user.id}
                seed={user.avatarUrl || user.displayName}
                size={shortLayout ? 48 : 62}
                ringSize={shortLayout ? 56 : 72}
                ringStyle={[styles.profileAvatarRing, shortLayout && styles.profileAvatarRingShort]}
              />
              <View style={styles.profileCrown} pointerEvents="none">
                <LaurelIcon size={26} />
              </View>
            </View>
            <View style={styles.profileInfo}>
              <PlayerName userId={user.id} name={user.displayName} style={styles.userName} numberOfLines={1} />
              <View style={styles.levelRow}>
                <Text style={styles.levelText}>Seviye {prog.level}</Text>
                <Text style={styles.levelDot}>·</Text>
                <Text style={styles.levelText} numberOfLines={1}>
                  {resolveProfileTitle(user.settings?.equippedTitle, prog.level, prog.rankTitle)}
                </Text>
              </View>
              <View style={styles.xpRow}>
                <View style={styles.xpTrack}>
                  <View style={[styles.xpFill, { width: `${Math.max(4, prog.progressPct)}%` }]} />
                </View>
                <Text style={styles.xpText} numberOfLines={1}>
                  {formatNumberTR(prog.currentLevelXp)} / {formatNumberTR(prog.nextLevelXpRequired)} XP
                </Text>
                <InfoHint topic="xp" size={18} color="#5ADBB5" label="XP nasıl kazanılır?" />
              </View>
            </View>
          </TouchableOpacity>

          </Reanimated.View>

          <View style={[wideLayout && styles.playGridWide, portraitLayout && styles.playGridPortrait, shortLayout && styles.playGridShort]}>
          <Reanimated.View entering={FadeInDown.delay(130).duration(380)} style={sideBySide && styles.heroColumnWide}>
          {/* Hızlı Eşleşme (1v1 Düello) Hero Kartı */}
          <View style={[styles.heroCard, wideLayout && styles.heroCardWide, heroHeight ? { height: heroHeight } : null]}>
            <Image source={DUEL_BANNER} style={[styles.heroImage, wideLayout && styles.heroImageWide]} resizeMode="cover" />
            <GradientFill
              colors={['rgba(15, 6, 36, 0)', 'rgba(15, 6, 36, 0)', 'rgba(15, 6, 36, 0.7)', 'rgba(15, 6, 36, 0.96)']}
              stops={[0, 0.45, 0.72, 0.85]}
            />
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>1v1 düello</Text>
            </View>
            <View style={styles.heroBottom}>
              <Text
                style={[styles.heroTitle, (narrow || shortLayout || (sideBySide && windowWidth < 1024)) && styles.heroTitleNarrow]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                Hızlı eşleşme
              </Text>
              <View style={styles.heroSubRow}>
                <LaurelIcon size={16} />
                <Text style={styles.heroSub} numberOfLines={wideLayout ? 2 : 1}>
                  15 Soru · {formatNumberTR(user.rankPoints ?? 1000)} Lig Puanı · {formatNumberTR(user.stats?.totalMatches ?? 0)} Düello Maçı
                </Text>
              </View>
              <View style={[styles.playButtonWrap, wideLayout && styles.playButtonWrapWide]}>
                <TouchableOpacity
                  style={[styles.playButton, shortLayout && styles.playButtonShort]}
                  onPress={() => {
                    sound.playSound('tap');
                    sound.triggerHaptic('medium');
                    onQuickMatch();
                  }}
                  activeOpacity={0.85}
                  testID="home-play-button"
                  accessibilityRole="button"
                  accessibilityLabel="Hızlı eşleşme oyna"
                >
                  <Text style={styles.playButtonText}>Oyna</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          </Reanimated.View>

          <Reanimated.View entering={FadeInDown.delay(200).duration(380)} style={sideBySide && styles.modesColumnWide}>
          {/* 2x2 Mod Kartları */}
          <View style={[styles.modesGrid, wideLayout && styles.modesGridWide, portraitLayout && styles.modesGridPortrait]}>
            <View style={[styles.modesRow, sideBySide && styles.modesRowWide, modeHeight ? { height: modeHeight } : null]}>
              <ModeTile
                wide={wideLayout}
                short={shortLayout}
                portraitHeight={modeHeight}
                label="Özel Oda"
                image={MODE_IMAGES.customRoom}
                onPress={onCustomRoom}
              />
              <ModeTile
                wide={wideLayout}
                short={shortLayout}
                portraitHeight={modeHeight}
                label="Tek Kişilik"
                image={MODE_IMAGES.singlePlayer}
                onPress={onPractice}
              />
            </View>
            <View style={[styles.modesRow, sideBySide && styles.modesRowWide, modeHeight ? { height: modeHeight } : null]}>
              <ModeTile
                wide={wideLayout}
                short={shortLayout}
                portraitHeight={modeHeight}
                label="Günlük"
                image={MODE_IMAGES.daily}
                onPress={onDailyChallenge}
              />
              <ModeTile
                wide={wideLayout}
                short={shortLayout}
                portraitHeight={modeHeight}
                label="Arkadaşlar"
                image={MODE_IMAGES.friends}
                onPress={onFriends}
              />
            </View>
          </View>

          </Reanimated.View>
          </View>

          <Reanimated.View entering={FadeInDown.delay(250).duration(380)}>
          {/* Quiz Akademisi: Tavriko hesabı ve altınıyla açılan konağa giriş */}
          <TouchableOpacity
            style={styles.academyCard}
            onPress={() => {
              sound.playSound('tap');
              sound.triggerHaptic('light');
              onQuizAcademy?.();
            }}
            disabled={!onQuizAcademy}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={`Quiz Akademi, ${academyAccount}, ${formatNumberTR(user.coins)} altın`}
          >
            <View style={styles.academyIconWrap}>
              <CoinIcon size={24} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.academyTitle} numberOfLines={1}>Quiz Akademi</Text>
              <Text style={styles.academySub} numberOfLines={2}>
                {academyAccount} · {formatNumberTR(user.coins)} altınla konağını büyüt
              </Text>
            </View>
            <View style={styles.academyButton}>
              <Text style={styles.academyButtonText}>Gir</Text>
            </View>
          </TouchableOpacity>

          </Reanimated.View>

          <Reanimated.View entering={FadeInDown.delay(300).duration(380)}>
          {/* Günlük Seri Bandı */}
          <TouchableOpacity
            style={styles.streakCard}
            onPress={() => {
              sound.playSound('tap');
              onDailyChallenge();
            }}
            activeOpacity={0.9}
          >
            <StreakFlameIcon size={46} active />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.streakTitle} numberOfLines={1}>
                {streakDays} günlük seri
              </Text>
              <Text style={styles.streakSub} numberOfLines={2}>
                {completedToday
                  ? 'Bugünkü görev tamam · seri korundu'
                  : 'Günün meydan okuması seni bekliyor'}
              </Text>
            </View>
            <View style={styles.streakButton}>
              <Text style={styles.streakButtonText}>{completedToday ? 'Gör' : 'Başla'}</Text>
            </View>
          </TouchableOpacity>

          </Reanimated.View>

          <Reanimated.View entering={FadeInDown.delay(340).duration(380)}>
          {/* Ek Özellikler (Sezon, Pro Lig, Mağaza, Etkinlik, Envanter) */}
          <View style={styles.extraFeaturesRow}>
            {onSeason && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Sezon 1"
                icon={UI_IMG.season}
                onPress={onSeason}
              />
            )}
            {onProLeague && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Pro Lig"
                icon={UI_IMG.prolig}
                onPress={onProLeague}
              />
            )}
            {onShop && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Mağaza"
                icon={UI_IMG.shop}
                onPress={() => onShop()}
              />
            )}
            {onEvents && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Etkinlik"
                icon={UI_IMG.events}
                onPress={onEvents}
              />
            )}
            {onInventory && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Envanter"
                icon={UI_IMG.inventory}
                onPress={onInventory}
              />
            )}
          </View>
          {onRewards && (
            <TouchableOpacity accessibilityRole="button" style={styles.rewardsBanner} onPress={onRewards}>
              <Image source={STORE_IMG.chestGold} style={styles.rewardsArt} resizeMode="contain" />
              <View style={{ flex: 1 }}>
                <Text style={styles.rewardsTitle}>Ödüller</Text>
                <Text style={styles.rewardsSubtitle}>Maçlarla sandık, görevlerle rozet kazan</Text>
              </View>
              <View style={styles.rewardsArrow} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <ChevronRight size={20} color="#FFE28B" />
              </View>
            </TouchableOpacity>
          )}
          </Reanimated.View>
        </Animated.View>
      </ScrollView>

      {/* Alt Navigasyon */}
      {!isGuest && (
        <TavrikoBottomNav
          activeTab="play"
          onSelectTab={(tab) => {
            if (tab === 'explore') onExploreCategories();
            else if (tab === 'leaders') onLeaderboard();
            else if (tab === 'friends') onFriends();
            else if (tab === 'profile') onProfile();
          }}
        />
      )}
    </TavrikoScreen>
  );
};

const styles = StyleSheet.create({
  rewardsBanner: { marginTop: 10, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: THEME.radius.md, borderWidth: 1, borderColor: '#85613B', backgroundColor: '#2D1744' },
  rewardsArt: { height: 42, width: 50 },
  rewardsTitle: { color: '#FFE28B', fontFamily: THEME.fonts.extraBold, fontSize: 17 },
  rewardsSubtitle: { color: '#E4D5F5', fontSize: 12 },
  rewardsArrow: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  scrollContent: {
    paddingBottom: 104,
  },
  scrollContentWeb: { paddingBottom: 12 },
  playGridWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 16,
    marginTop: 16,
  },
  playGridShort: { marginTop: 12 },
  playGridPortrait: { flexDirection: 'column', gap: 14 },
  heroColumnWide: { flex: 3, minWidth: 0 },
  modesColumnWide: { flex: 2, minWidth: 0 },
  // ---- Üst Bar ----
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
    flexWrap: 'nowrap',
  },
  headerRowCompact: { gap: 5 },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    minWidth: 0,
  },
  brandGroupCompact: { gap: 3 },
  brandMark: {
    width: 44,
    height: 44,
  },
  brandMarkNarrow: {
    width: 28,
    height: 28,
  },
  brandMarkTight: { width: 22, height: 22 },
  brandTextNarrow: {
    fontSize: 17,
    letterSpacing: 0.1,
  },
  brandTextTight: { fontSize: 13 },
  brandText: {
    fontFamily: THEME.fonts.display,
    fontSize: 24,
    color: '#FFFFFF',
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
    flexShrink: 1,
    minWidth: 0,
  },
  headerRightCompact: { gap: 4 },
  currencyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingLeft: 5,
    paddingRight: 12,
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.surfaces.surface,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    flexShrink: 1,
    minWidth: 0,
  },
  currencyPillNarrow: {
    height: 30,
    paddingRight: 5,
    gap: 3,
  },
  currencyPillTight: { paddingLeft: 3, paddingRight: 4, gap: 2 },
  currencyTextNarrow: {
    fontSize: 12,
  },
  currencyTextTight: { fontSize: 11 },
  currencyText: {
    color: THEME.text.primary,
    fontSize: 14,
    fontFamily: THEME.fonts.black,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    minWidth: 0,
  },
  bellButton: {
    width: 38,
    height: 38,
    flexShrink: 0,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surfaces.surface,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  bellButtonCompact: { width: 30, height: 30, borderRadius: 15 },
  bellDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF3B5C',
    borderWidth: 1,
    borderColor: '#14082E',
  },
  // ---- Misafir ----
  guestNoticeBanner: {
    marginBottom: 10,
    backgroundColor: 'rgba(255, 196, 61, 0.10)',
    borderWidth: 1,
    borderColor: THEME.lines.brass,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  guestNoticeText: {
    color: '#FFC43D',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
    textAlign: 'center',
  },
  // ---- Profil Kartı ----
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    backgroundColor: THEME.surfaces.surface,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  profileCardShort: { paddingVertical: 10 },
  profileAvatarWrap: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarWrapShort: { width: 58, height: 58 },
  profileAvatarRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: THEME.brass.base,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surfaces.elevated,
    overflow: 'hidden',
  },
  profileAvatarRingShort: { width: 56, height: 56, borderRadius: 28 },
  profileCrown: {
    position: 'absolute',
    top: -12,
    left: 4,
    transform: [{ rotate: '-18deg' }],
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  userName: {
    fontFamily: THEME.fonts.display,
    fontSize: 22,
    color: '#FFFFFF',
  },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  levelText: {
    color: '#D9CDF5',
    fontSize: 13,
    fontFamily: THEME.fonts.extraBold,
    flexShrink: 1,
  },
  levelDot: {
    color: '#D9CDF5',
    fontSize: 13,
    fontFamily: THEME.fonts.black,
  },
  xpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  xpTrack: {
    flex: 1,
    height: 14,
    borderRadius: 7,
    backgroundColor: THEME.surfaces.sunken,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: THEME.brass.base,
  },
  xpText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
  },
  // ---- Hero Kartı ----
  heroCard: {
    marginTop: 16,
    height: 330,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    backgroundColor: '#0F0624',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: 250,
  },
  heroCardWide: { marginTop: 0 },
  heroImageWide: { height: '90%' },
  heroBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.surfaces.overlay,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  heroBadgeText: {
    color: THEME.text.secondary,
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 0.2,
  },
  heroBottom: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    alignItems: 'center',
  },
  heroTitle: {
    fontFamily: THEME.fonts.display,
    fontSize: 32,
    color: THEME.text.primary,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  heroTitleNarrow: {
    fontSize: 27,
  },
  heroSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    marginBottom: 12,
  },
  heroSub: {
    color: '#E9E1FF',
    fontSize: 13,
    fontFamily: THEME.fonts.extraBold,
    flexShrink: 1,
  },
  playButtonWrap: { alignSelf: 'stretch' },
  playButtonWrapWide: { width: '100%', maxWidth: 650, alignSelf: 'center' },
  playButton: {
    height: 56,
    borderRadius: THEME.radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.brass.base,
    borderBottomWidth: 4,
    borderBottomColor: THEME.brass.lip,
    marginHorizontal: 10,
  },
  playButtonShort: { height: 48 },
  playButtonText: {
    fontFamily: THEME.fonts.display,
    fontSize: 24,
    color: THEME.text.onBrass,
    letterSpacing: 0.4,
  },
  // ---- Mod Kartları ----
  modesGrid: {
    marginTop: 16,
    gap: 12,
  },
  modesGridWide: { flex: 1, marginTop: 0 },
  modesGridPortrait: { flex: 0, gap: 12 },
  modesRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modesRowWide: { flex: 1 },
  modeTile: {
    flex: 1,
    minWidth: 0,
    height: 104,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    backgroundColor: THEME.surfaces.surface,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  modeTileWide: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 6,
    paddingBottom: 10,
  },
  modeTileImg: {
    position: 'absolute',
    left: 2,
    top: 8,
    width: 88,
    height: 88,
  },
  modeTileImgWide: { position: 'relative', top: 0, left: 0, width: 78, height: 78 },
  modeTileImgShort: { width: 62, height: 62 },
  modeTileLabelRow: {
    position: 'absolute',
    left: 56,
    right: 10,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
  },
  modeTileLabelWide: { position: 'relative', left: 0, right: 0, bottom: 0, justifyContent: 'center' },
  modeTileText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.black,
    textAlign: 'right',
    flexShrink: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  modeTileTextWide: { textAlign: 'center' },
  modeTileTextPortrait: { fontSize: 18 },
  // ---- Seri Bandı ----
  academyCard: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 12,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    backgroundColor: THEME.surfaces.surface,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  academyIconWrap: {
    width: 42,
    height: 42,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 196, 61, 0.12)',
    borderWidth: 1,
    borderColor: THEME.lines.brass,
  },
  academyTitle: {
    fontFamily: THEME.fonts.display,
    fontSize: 18,
    color: '#FFE7B0',
  },
  academySub: {
    fontFamily: THEME.fonts.body,
    fontSize: 12,
    marginTop: 2,
    color: 'rgba(255, 240, 214, 0.82)',
  },
  academyButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: THEME.radius.md,
    backgroundColor: '#FFC857',
  },
  academyButtonText: {
    fontFamily: THEME.fonts.display,
    fontSize: 13,
    color: '#3A2408',
    letterSpacing: 0.4,
  },
  streakCard: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 12,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    backgroundColor: THEME.surfaces.surface,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  streakTitle: {
    fontFamily: THEME.fonts.display,
    fontSize: 19,
    color: '#FFFFFF',
  },
  streakSub: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
  },
  streakButton: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: THEME.radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.brass.base,
    borderBottomWidth: 3,
    borderBottomColor: THEME.brass.lip,
  },
  streakButtonText: {
    fontFamily: THEME.fonts.black,
    fontSize: 15,
    color: THEME.text.onBrass,
  },
  // ---- Ek Özellikler ----
  extraFeaturesRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  featureTile: {
    flex: 1,
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: THEME.radius.md,
    overflow: 'hidden',
    backgroundColor: THEME.surfaces.surface,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  featureTileWide: { minHeight: 94, paddingVertical: 12 },
  featureTileIcon: {
    width: 38,
    height: 38,
  },
  featureTileIconWide: { width: 44, height: 44 },
  featureTileText: {
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
    color: THEME.text.secondary,
  },
  featureTileTextWide: { fontSize: 13 },
});
