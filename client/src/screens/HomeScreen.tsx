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
  Easing,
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
  colors: string[];
  borderColor: string;
  glowColor: string;
  onPress: () => void;
  wide?: boolean;
  short?: boolean;
  portraitHeight?: number;
}> = ({ label, image, colors, borderColor, glowColor, onPress, wide, short, portraitHeight }) => (
  <TouchableOpacity
    style={[styles.modeTile, wide && styles.modeTileWide, { borderColor, shadowColor: glowColor }]}
    onPress={() => {
      sound.playSound('tap');
      sound.triggerHaptic('light');
      onPress();
    }}
    activeOpacity={0.85}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <GradientFill colors={colors} direction="diagonal" />
    <View style={styles.modeTileShine} pointerEvents="none" />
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
      <Text style={styles.modeTileChevron}>›</Text>
    </View>
  </TouchableOpacity>
);

/** Alt menü üstündeki premium özellik döşemesi: 3D ikon görseli + eşit ölçü */
const FeatureTile: React.FC<{
  label: string;
  icon: ImageSourcePropType;
  colors: string[];
  borderColor: string;
  glowColor: string;
  onPress: () => void;
  wide?: boolean;
}> = ({ label, icon, colors, borderColor, glowColor, onPress, wide }) => (
  <TouchableOpacity
    style={[styles.featureTile, wide && styles.featureTileWide, { borderColor, shadowColor: glowColor }]}
    onPress={() => {
      sound.playSound('tap');
      sound.triggerHaptic('light');
      onPress();
    }}
    activeOpacity={0.85}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <GradientFill colors={colors} direction="diagonal" />
    <View style={styles.featureTileShine} pointerEvents="none" />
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
  const pulseAnim = useRef(new Animated.Value(1)).current;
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
    // Keep the browser's hit target steady, especially for wide/short layouts.
    // Native retains the original pulse.
    if (!useNative) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.035,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: useNative,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: useNative,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [fadeAnim, slideAnim, pulseAnim]);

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
                MİSAFİR MODU · Sadece Keşfet açık · Giriş yapmak için dokun →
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
            <GradientFill
              colors={['rgba(107, 60, 255, 0.38)', 'rgba(36, 16, 80, 0.55)', 'rgba(56, 189, 248, 0.16)']}
              direction="diagonal"
            />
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
                  <View style={[styles.xpFill, { width: `${Math.max(4, prog.progressPct)}%` }]}>
                    <GradientFill colors={['#9A6BFF', '#38BDF8', '#5ADBB5']} direction="horizontal" />
                  </View>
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
              <Text style={styles.heroBadgeText}>1v1 DÜELLO</Text>
            </View>
            <View style={styles.heroBottom}>
              <Text
                style={[styles.heroTitle, (narrow || shortLayout || (sideBySide && windowWidth < 1024)) && styles.heroTitleNarrow]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                HIZLI EŞLEŞME
              </Text>
              <View style={styles.heroSubRow}>
                <LaurelIcon size={16} />
                <Text style={styles.heroSub} numberOfLines={wideLayout ? 2 : 1}>
                  15 Soru · {formatNumberTR(user.rankPoints ?? 1000)} Lig Puanı · {formatNumberTR(user.stats?.totalMatches ?? 0)} Düello Maçı
                </Text>
              </View>
              <Animated.View
                style={[styles.playButtonWrap, wideLayout && styles.playButtonWrapWide, { transform: [{ scale: pulseAnim }] }]}
              >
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
                  <GradientFill colors={['#8FF0CF', '#5ADBB5', '#2FBF95']} stops={[0, 0.5, 1]} />
                  <View style={styles.playButtonShine} pointerEvents="none" />
                  <Text style={styles.playButtonText}>OYNA</Text>
                </TouchableOpacity>
              </Animated.View>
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
                colors={['#5B2CC4', '#3A1690', '#24105A']}
                borderColor="rgba(186, 150, 255, 0.55)"
                glowColor="#6B3CFF"
                onPress={onCustomRoom}
              />
              <ModeTile
                wide={wideLayout}
                short={shortLayout}
                portraitHeight={modeHeight}
                label="Tek Kişilik"
                image={MODE_IMAGES.singlePlayer}
                colors={['#1F5FE0', '#16388F', '#0F1E5A']}
                borderColor="rgba(96, 196, 255, 0.6)"
                glowColor="#38BDF8"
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
                colors={['#7A4A0E', '#4A2A10', '#2A1636']}
                borderColor="rgba(255, 196, 61, 0.65)"
                glowColor="#FFC43D"
                onPress={onDailyChallenge}
              />
              <ModeTile
                wide={wideLayout}
                short={shortLayout}
                portraitHeight={modeHeight}
                label="Arkadaşlar"
                image={MODE_IMAGES.friends}
                colors={['#8A1F55', '#5A1440', '#2C0E36']}
                borderColor="rgba(255, 122, 160, 0.6)"
                glowColor="#FF5A8A"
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
            <GradientFill
              colors={['rgba(255, 200, 87, 0.26)', 'rgba(122, 74, 14, 0.34)', 'rgba(255, 200, 87, 0.16)']}
              direction="horizontal"
            />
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
              <Text style={styles.academyButtonText}>GİR ›</Text>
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
            <GradientFill
              colors={['rgba(107, 60, 255, 0.45)', 'rgba(36, 16, 80, 0.6)', 'rgba(107, 60, 255, 0.3)']}
              direction="horizontal"
            />
            <StreakFlameIcon size={46} active />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.streakTitle} numberOfLines={1}>
                {streakDays} Günlük Seri!
              </Text>
              <Text style={styles.streakSub} numberOfLines={2}>
                {completedToday
                  ? '✓ Bugünkü görev tamamlandı! Seri korundu.'
                  : 'Günün Meydan Okuması seni bekliyor'}
              </Text>
            </View>
            <View style={styles.streakButton}>
              <GradientFill colors={['#FFE27A', '#FFC43D', '#FF9B2F']} stops={[0, 0.45, 1]} />
              <Text style={styles.streakButtonText}>{completedToday ? 'GÖR ›' : 'BAŞLA ›'}</Text>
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
                colors={['#7C4DFF', '#3A1690', '#24105A']}
                borderColor="rgba(186, 150, 255, 0.6)"
                glowColor="#9A6BFF"
                onPress={onSeason}
              />
            )}
            {onProLeague && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Pro Lig"
                icon={UI_IMG.prolig}
                colors={['#2F7BE8', '#16388F', '#0F1E5A']}
                borderColor="rgba(96, 196, 255, 0.6)"
                glowColor="#38BDF8"
                onPress={onProLeague}
              />
            )}
            {onShop && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Mağaza"
                icon={UI_IMG.shop}
                colors={['#D98A1F', '#8A4A12', '#4A2A10']}
                borderColor="rgba(255, 196, 61, 0.6)"
                glowColor="#FFC43D"
                onPress={() => onShop()}
              />
            )}
            {onEvents && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Etkinlik"
                icon={UI_IMG.events}
                colors={['#FF6A2F', '#B02E10', '#5A1408']}
                borderColor="rgba(255, 150, 90, 0.65)"
                glowColor="#FF7A3D"
                onPress={onEvents}
              />
            )}
            {onInventory && (
              <FeatureTile
                wide={wideLayout && !shortLayout}
                label="Envanter"
                icon={UI_IMG.inventory}
                colors={['#8A2E9E', '#5A1D6E', '#2C0E36']}
                borderColor="rgba(200, 140, 255, 0.55)"
                glowColor="#A855F7"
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

const glow = (color: string, radius = 14, opacity = 0.45) =>
  Platform.select({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
    android: { elevation: 6 },
    default: {
      shadowColor: color,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
  });

const styles = StyleSheet.create({
  rewardsBanner: { marginTop: 10, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: '#85613B', backgroundColor: '#2D1744' },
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
    gap: 14,
    marginTop: 14,
  },
  playGridShort: { marginTop: 10 },
  playGridPortrait: { flexDirection: 'column', gap: 14 },
  heroColumnWide: { flex: 3, minWidth: 0 },
  modesColumnWide: { flex: 2, minWidth: 0 },
  // ---- Üst Bar ----
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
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
    textShadowColor: 'rgba(107, 60, 255, 0.9)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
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
    borderRadius: 18,
    backgroundColor: 'rgba(20, 8, 46, 0.9)',
    borderWidth: 1.5,
    borderColor: 'rgba(154, 107, 255, 0.55)',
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
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: THEME.fonts.black,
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
    backgroundColor: 'rgba(20, 8, 46, 0.9)',
    borderWidth: 1.5,
    borderColor: 'rgba(154, 107, 255, 0.55)',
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
    borderWidth: 1.5,
    borderColor: '#14082E',
  },
  // ---- Misafir ----
  guestNoticeBanner: {
    marginBottom: 10,
    backgroundColor: 'rgba(255, 196, 61, 0.18)',
    borderWidth: 1,
    borderColor: '#FFC43D',
    borderRadius: 14,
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
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: 'rgba(36, 16, 80, 0.7)',
    borderWidth: 1.5,
    borderColor: 'rgba(120, 140, 255, 0.55)',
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
    borderColor: '#FFC43D',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#241050',
    overflow: 'hidden',
    ...glow('#FFC43D', 10, 0.6),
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
    backgroundColor: 'rgba(8, 3, 22, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(154, 107, 255, 0.45)',
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 7,
    overflow: 'hidden',
  },
  xpText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
  },
  // ---- Hero Kartı ----
  heroCard: {
    marginTop: 14,
    height: 330,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#0F0624',
    borderWidth: 2,
    borderColor: 'rgba(130, 120, 255, 0.75)',
    ...glow('#6B3CFF', 18, 0.55),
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
    borderRadius: 14,
    backgroundColor: 'rgba(60, 26, 150, 0.88)',
    borderWidth: 1.5,
    borderColor: 'rgba(186, 150, 255, 0.8)',
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: THEME.fonts.black,
    letterSpacing: 0.4,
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
    fontSize: 38,
    color: '#FFFFFF',
    letterSpacing: 0.6,
    textAlign: 'center',
    textShadowColor: 'rgba(107, 60, 255, 0.95)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 12,
  },
  heroTitleNarrow: {
    fontSize: 31,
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
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#B6FFE6',
    borderBottomWidth: 5,
    borderBottomColor: '#1D7A6B',
    marginHorizontal: 10,
    ...glow('#5ADBB5', 16, 0.75),
  },
  playButtonShort: { height: 50 },
  playButtonShine: {
    position: 'absolute',
    top: 4,
    left: 24,
    right: 24,
    height: 16,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  playButtonText: {
    fontFamily: THEME.fonts.display,
    fontSize: 30,
    color: '#FFFFFF',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(12, 58, 51, 0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  // ---- Mod Kartları ----
  modesGrid: {
    marginTop: 14,
    gap: 10,
  },
  modesGridWide: { flex: 1, marginTop: 0 },
  modesGridPortrait: { flex: 0, gap: 12 },
  modesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modesRowWide: { flex: 1 },
  modeTile: {
    flex: 1,
    minWidth: 0,
    height: 104,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 5,
  },
  modeTileWide: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 6,
    paddingBottom: 10,
  },
  modeTileShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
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
  modeTileChevron: {
    color: '#FFFFFF',
    fontSize: 22,
    fontFamily: THEME.fonts.black,
    marginTop: -3,
  },
  // ---- Seri Bandı ----
  academyCard: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(74, 42, 16, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 200, 87, 0.7)',
  },
  academyIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 200, 87, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 200, 87, 0.45)',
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
    borderRadius: 14,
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
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(36, 16, 80, 0.75)',
    borderWidth: 1.5,
    borderColor: 'rgba(154, 107, 255, 0.6)',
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
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFF1A8',
    borderBottomWidth: 4,
    borderBottomColor: '#B8560A',
  },
  streakButtonText: {
    fontFamily: THEME.fonts.black,
    fontSize: 16,
    color: '#3B1500',
    letterSpacing: 0.5,
  },
  // ---- Ek Özellikler ----
  extraFeaturesRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 14,
  },
  featureTile: {
    flex: 1,
    minWidth: 58,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 3,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 9,
    elevation: 4,
  },
  featureTileWide: { minHeight: 94, paddingVertical: 12 },
  featureTileShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  featureTileIcon: {
    width: 38,
    height: 38,
  },
  featureTileIconWide: { width: 44, height: 44 },
  featureTileText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontFamily: THEME.fonts.black,
    letterSpacing: 0.2,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  featureTileTextWide: { fontSize: 13 },
});
