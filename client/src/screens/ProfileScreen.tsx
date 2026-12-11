import { cdnImage } from '../utils/cdn';
import { usePlayerWebLayout } from '../navigation/PlayerWebLayoutContext';
import React, { useEffect, useMemo, useState, useRef } from 'react';
import {
  Animated as RNAnimated,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Share,
  Platform,
  Image,
  ImageSourcePropType,
  Modal,
} from 'react-native';
import { LoadingShimmer } from '../components/LoadingShimmer';
import Animated, { FadeInRight, FadeInUp, FadeInDown, ZoomIn } from 'react-native-reanimated';
import Svg, { Path, Circle, Rect, G } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';
import { UserProfile, UserSettings, calculateLevelFromXp, getBadgeDef, plainDisplayText } from '@trivia/shared';
import { THEME } from '../theme/tokens';
import { useNavBottomPad } from '../utils/safeArea';
import { sound } from '../services/soundService';
import { socketService } from '../services/socketService';
import { compressAvatarImageAsync, uploadAvatarToR2Async } from '../utils/avatarImage';
import { DEFAULT_API_BASE } from '../config';
import { resolveProfileTitle } from '../utils/profileTitle';
import {
  TavrikoScreen,
  TavrikoTopBar,
  TavrikoBottomNav,
  TavrikoProgressBar,
  CharacterAvatar,
  TrophyIcon,
  SpeedBoltIcon,
  StreakFlameIcon,
  BadgeShieldIcon,
  LaurelIcon,
  XpStarIcon,
  ModeSquircleIcon,
  AVATAR_PRESETS,
  AvatarPreset,
} from '../components/TavrikoIcons';
import { UI_IMG, FloatingImage, ShimmerView, CATEGORY_IMG, FramedAvatar, AnimatedFrame, AnimatedNameText, ANIMATED_FRAME_COLORS, backgroundFor, BackgroundScene, storeImageFor, BadgeVisual, frameFor } from '../components/StoreKit';
import { DISCOVERY_IMG, PROFILE_IMG, DiscoveryArtwork, AchievementState } from '../components/DiscoveryArtwork';
import { Settings, UserRound } from 'lucide-react-native';
import { PreferenceSwitch } from '../components/PreferenceSwitch';
import { InfoHint } from '../components/InfoHint';
import { savePreferences, loadStoredPreferences } from '../store/appPrefs';

let ImagePickerModule: any = null;
try {
  ImagePickerModule = require('expo-image-picker');
} catch {
  ImagePickerModule = null;
}

/** Kuşanılı kozmetiğin kalan süresi: her saniye güncellenen canlı sayaç */
const CosmeticCountdown: React.FC<{ expiresAt: number | undefined; style?: any }> = ({ expiresAt, style }) => {
  const [left, setLeft] = useState<number>(() => Math.max(0, (expiresAt || 0) - Date.now()));
  useEffect(() => {
    if (!expiresAt) return;
    const t = setInterval(() => setLeft(Math.max(0, expiresAt - Date.now())), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  if (!expiresAt || left <= 0) return null;
  const totalSec = Math.floor(left / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const text = h > 0 ? `${h}s ${String(m).padStart(2, '0')}dk` : `${m}dk ${String(s).padStart(2, '0')}sn`;
  return (
    <Text style={[{ color: '#FFD98A', fontSize: 10, fontFamily: THEME.fonts.bold }, style]} numberOfLines={1}>
       {text}
    </Text>
  );
};

// Vector Icon Components (No cheap AI emojis)
const EditPencilIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#FFC43D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ShareVectorIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#D9CDF5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CopyVectorIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#FFC43D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="8" y="8" width="12" height="12" rx="3" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Path
      d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

const CloudSyncIcon: React.FC<{ size?: number; color?: string }> = ({ size = 18, color = '#5ADBB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M19.5 12c0-.23-.01-.45-.03-.68A5.5 5.5 0 008.5 8.5a6 6 0 00-5.46 6.88A4.5 4.5 0 007.5 19.5h11a4.5 4.5 0 001-8.5z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M12 12v4m0 0l-2-2m2 2l2-2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const CameraVectorIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="13.5" r="3.25" stroke={color} strokeWidth={1.8} />
  </Svg>
);

const RadioSignalIcon: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = '#3FD08A' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="3" fill={color} />
    <Path d="M4.93 19.07a10 10 0 010-14.14M19.07 4.93a10 10 0 010 14.14" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Path d="M8.46 15.54a5 5 0 010-7.08M15.54 8.46a5 5 0 010 7.08" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

interface ProfileScreenProps {
  user: UserProfile;
  token?: string | null;
  apiBaseUrl?: string;
  onBack: () => void;
  onEditProfile: () => void;
  onEditPersonalInfo?: () => void;
  onUpdateAvatar?: (uri: string) => void;
  onUpdateUser?: (updated: UserProfile) => void;
  onNavigateTab?: (tab: 'play' | 'explore' | 'leaders' | 'friends' | 'profile') => void;
  onSettings?: () => void;
  onOpenWallet?: () => void;
  /* KVKK: başka bir oyuncunun profili bu ekranla görüntülenirken
     düzenleme, ayarlar ve hesap bölümleri gizlenir. */
  viewOnly?: boolean;
}

type ProfileTab = 'overview' | 'mastery' | 'titles' | 'settings' | 'account';

// Unlockable display titles with vector badge color coding
const TITLE_CATALOG: Array<{
  title: string;
  minLevel: number;
  badgeColor: string;
  rarity: string;
  icon: ImageSourcePropType;
}> = [
  { title: 'Acemi Kaşif', minLevel: 1, badgeColor: '#4FC3F7', rarity: 'Nadir', icon: cdnImage('images/ui/title_acemi.png') },
  { title: 'Yükselen Yıldız', minLevel: 3, badgeColor: '#4FC3F7', rarity: 'Nadir', icon: cdnImage('images/ui/title_yildiz.png') },
  { title: 'Usta Kaşif', minLevel: 6, badgeColor: '#4FC3F7', rarity: 'Nadir', icon: cdnImage('images/ui/title_usta_kasif.png') },
  { title: 'Bilgi Şövalyesi', minLevel: 10, badgeColor: '#B388FF', rarity: 'Epik', icon: cdnImage('images/ui/title_sovalye.png') },
  { title: 'Stratejist', minLevel: 15, badgeColor: '#B388FF', rarity: 'Epik', icon: cdnImage('images/ui/title_stratejist.png') },
  { title: 'Usta Bilgin', minLevel: 20, badgeColor: '#B388FF', rarity: 'Epik', icon: cdnImage('images/ui/title_bilgin.png') },
  { title: 'Büyük Üstat', minLevel: 30, badgeColor: '#FFC43D', rarity: 'Efsanevi', icon: cdnImage('images/ui/title_ustat.png') },
  { title: 'Efsanevi Deha', minLevel: 40, badgeColor: '#FFC43D', rarity: 'Efsanevi', icon: cdnImage('images/ui/title_deha.png') },
  { title: 'Evrenin Hakimi', minLevel: 50, badgeColor: '#FFC43D', rarity: 'Efsanevi', icon: cdnImage('images/ui/title_evren.png') },
];

const TitleLockIcon: React.FC<{ size?: number; color?: string }> = ({ size = 18, color = '#8F84B5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="4" y="11" width="16" height="10" rx="2.5" stroke={color} strokeWidth={2} />
    <Path d="M8 11V7a4 4 0 018 0v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Circle cx="12" cy="16" r="1.6" fill={color} />
  </Svg>
);

const CATEGORY_LABELS: Record<string, { name: string; tag: string; color: string }> = {
  gaming_videogames: { name: 'Video Oyunları', tag: 'OYU', color: '#8B5CF6' },
  anime_manga: { name: 'Anime & Manga', tag: 'ANM', color: '#EC4899' },
  cartoons_animation: { name: 'Çizgi Film', tag: 'ÇZG', color: '#F59E0B' },
  cinema_tv: { name: 'Sinema & Dizi', tag: 'SNM', color: '#BA68C8' },
  comics_superheroes: { name: 'Çizgi Roman', tag: 'ÇZR', color: '#0284C7' },
  fantasy_fiction: { name: 'Fantastik', tag: 'FNT', color: '#7C3AED' },
  literature: { name: 'Edebiyat', tag: 'EDB', color: '#A1887F' },
  music: { name: 'Müzik', tag: 'MZK', color: '#F06292' },
  social_internet: { name: 'Sosyal Medya', tag: 'SSY', color: '#06B6D4' },
  animals_wildlife: { name: 'Hayvanlar', tag: 'HYV', color: '#DCE775' },
  mythology_ancient: { name: 'Mitoloji', tag: 'MTL', color: '#F59E0B' },
  hobbies_leisure: { name: 'Hobiler', tag: 'HOB', color: '#10B981' },
  history: { name: 'Tarih', tag: 'TRH', color: '#FFB74D' },
  geography: { name: 'Coğrafya', tag: 'CĞR', color: '#81C784' },
  art_culture: { name: 'Sanat & Kültür', tag: 'SNT', color: '#4DB6AC' },
  sports: { name: 'Spor', tag: 'SPR', color: '#FF8A65' },
  science_tech: { name: 'Bilim & Teknoloji', tag: 'BLM', color: '#4FC3F7' },
  logic_puzzles: { name: 'Oyun & Zeka', tag: 'ZKA', color: '#FF8A80' },
  mathematics: { name: 'Matematik', tag: 'MTM', color: '#4FC3F7' },
  food_gastronomy: { name: 'Yemek & Mutfak', tag: 'YMK', color: '#FFD54F' },
  daily_life: { name: 'Günlük Hayat', tag: 'GÜN', color: '#6366F1' },
  turkey_special: { name: 'Türkiye', tag: 'TRK', color: '#DC2626' },
  space_astronomy: { name: 'Uzay', tag: 'UZY', color: '#9575CD' },
  biology: { name: 'Biyoloji', tag: 'BYL', color: '#4DD0E1' },
  physics_chemistry: { name: 'Fizik & Kimya', tag: 'FZK', color: '#64B5F6' },
  language_vocab: { name: 'Dil & Kelime', tag: 'DİL', color: '#80CBC4' },
  nature_ecology: { name: 'Doğa & Ekoloji', tag: 'DOĞ', color: '#AED581' },
  general_culture: { name: 'Genel Kültür', tag: 'GNL', color: '#FFD180' },
};

const RARITY_THEME: Record<string, { border: string; glow: string; text: string }> = {
  Efsanevi: { border: '#FFC43D', glow: 'rgba(255, 196, 61, 0.45)', text: '#FFC43D' },
  Epik: { border: '#B388FF', glow: 'rgba(179, 136, 255, 0.45)', text: '#B388FF' },
  Nadir: { border: '#4FC3F7', glow: 'rgba(79, 195, 247, 0.45)', text: '#4FC3F7' },
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  user,
  token,
  apiBaseUrl,
  onBack,
  onEditProfile,
  onEditPersonalInfo,
  onUpdateAvatar,
  onUpdateUser,
  onNavigateTab,
  onSettings,
  onOpenWallet,
  viewOnly,
}) => {
  const navPad = useNavBottomPad(150);
  const page = usePlayerWebLayout();
  const webProfile = page?.roomy;
  const fourStats = webProfile && page.contentWidth >= 920;
  const ui = webProfile ? page.ui : undefined;
  const twoCollections = webProfile && page.contentWidth >= 840;
  const imageSize = (base: number) => Math.round(base * (ui?.art ?? 1));
  const square = (size: number) => ({ width: size, height: size });
  const metricArt = ui && square(imageSize(34));
  const statArt = ui && square(imageSize(48));
  const base = apiBaseUrl || DEFAULT_API_BASE;
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [showAvatarDrawer, setShowAvatarDrawer] = useState(false);
  const [copied, setCopied] = useState(false);
  const [wsConnected, setWsConnected] = useState<boolean>(socketService.isConnected());
  const [savingTitle, setSavingTitle] = useState<string | null>(null);
  const [titleNotice, setTitleNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [photoState, setPhotoState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const tabContentOpacity = useRef(new RNAnimated.Value(1)).current;
  const tabContentTranslateY = useRef(new RNAnimated.Value(0)).current;

  const switchProfileTab = (nextTab: ProfileTab) => {
    if (nextTab === activeTab) return;
    sound.playSound('tap');
    sound.triggerHaptic('light');
    setActiveTab(nextTab);
    tabContentOpacity.setValue(0.25);
    tabContentTranslateY.setValue(10);
    RNAnimated.parallel([
      RNAnimated.timing(tabContentOpacity, {
        toValue: 1,
        duration: 210,
        useNativeDriver: Platform.OS !== 'web',
      }),
      RNAnimated.spring(tabContentTranslateY, {
        toValue: 0,
        damping: 18,
        stiffness: 210,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  };

  // Quick settings local state backed by user.settings
  const settings: UserSettings & { soundEnabled?: boolean; allowDuelChallenges?: boolean } =
    (user.settings as any) || {};
  const [onlineStatusVisible, setOnlineStatusVisible] = useState(settings.onlineStatusVisible !== false);
  /* Rozet bilgi penceresi: profilde yalnızca logo görünür, detaylar burada */
  const [badgeInfoVisible, setBadgeInfoVisible] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState((settings.sfxEnabled ?? settings.soundEnabled) !== false);
  const [hapticsEnabled, setHapticsEnabled] = useState(settings.hapticsEnabled !== false);
  const [allowDuelChallenges, setAllowDuelChallenges] = useState((settings.duelInvitesAllowed ?? settings.allowDuelChallenges) !== false);

  const prog = calculateLevelFromXp(user.xp ?? 0);
  const equippedTitle = resolveProfileTitle(settings.equippedTitle, prog.level, prog.rankTitle);
  // Kuşanılmış kozmetikler (süresi dolmamışsa): çerçeve, isim efekti, rozet, arka plan
  const cosmeticActive = (id: string | undefined, expiresAt: number | undefined) =>
    !id ? null : (!expiresAt || expiresAt >Date.now() ? id : null);
  const activeFrame = cosmeticActive(user.equippedFrame, user.equippedFrameExpiresAt);
  const activeNameEffect = cosmeticActive(user.equippedNameEffect, user.equippedNameEffectExpiresAt);
  const activeBadge = cosmeticActive(user.equippedBadge, user.equippedBadgeExpiresAt);
  const activeBg = cosmeticActive(user.equippedBackground, user.equippedBackgroundExpiresAt);
  const activeBgIsImage = activeBg ? !!backgroundFor(activeBg) : false;
  const badgeDef = activeBadge ? getBadgeDef(activeBadge) : null;
  const badgeName = badgeDef?.name || (user.inventory?.find((i) => i.id === activeBadge)?.name) || null;

  // Live WebSocket connection polling & heartbeat
  useEffect(() => {
    const checkConn = () =>
      setWsConnected(socketService.isConnected() || socketService.isPresenceConnected());
    checkConn();
    const interval = setInterval(checkConn, 2500);
    return () => clearInterval(interval);
  }, []);

  // Motion.dev-style continuous pulsing aura loop around avatar
  const auraAnim = useRef(new (require('react-native').Animated).Value(1)).current;
  useEffect(() => {
    const RNAnimated = require('react-native').Animated;
    const loop = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(auraAnim, {
          toValue: 1.15,
          duration: 1800,
          useNativeDriver: Platform.OS !== 'web',
        }),
        RNAnimated.timing(auraAnim, {
          toValue: 1.0,
          duration: 1800,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [auraAnim]);

  const handlePickPhotoDirect = async () => {
    sound.playSound('tap');
    if (onUpdateAvatar && ImagePickerModule?.launchImageLibraryAsync) {
      try {
        const res = await ImagePickerModule.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
          base64: true,
        } as any);
        if (!res.canceled && res.assets?.length) {
          const asset = res.assets[0];
          const rawUri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
          setPhotoState('saving');
          try {
            const compressed = await uploadAvatarToR2Async(rawUri, user.id);
            onUpdateAvatar(compressed);
            sound.playSound('reward');
            sound.triggerHaptic('success');
            setPhotoState('saved');
            setTimeout(() => setPhotoState('idle'), 2500);
          } catch {
            setPhotoState('error');
            setTimeout(() => setPhotoState('idle'), 3000);
          }
          return;
        }
      } catch {}
    }
    onEditProfile();
  };

  const handleSelectAvatarPreset = async (preset: AvatarPreset) => {
    sound.playSound('tap');
    sound.triggerHaptic('medium');
    if (onUpdateAvatar) {
      onUpdateAvatar(preset.id);
    }
    // Optimistic update
    if (onUpdateUser) {
      onUpdateUser({ ...user, avatarUrl: preset.id });
    }
    // Persist to PostgreSQL database
    try {
      await fetch(`${base}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId: user.id, avatarUrl: preset.id }),
      });
    } catch {}
  };

  const handleToggleOnlineVisibility = async (val: boolean) => {
    setOnlineStatusVisible(val);
    sound.playSound('tap');
    sound.triggerHaptic('light');
    // Realtime WebSocket presence update
    socketService.updatePresence(user.id, val);
    // Persist to PostgreSQL
    try {
      await fetch(`${base}/auth/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: user.id,
          settings: { ...settings, onlineStatusVisible: val },
        }),
      });
      if (onUpdateUser) {
        onUpdateUser({
          ...user,
          settings: { ...settings, onlineStatusVisible: val },
        });
      }
    } catch {}
  };

  const handleToggleSound = async (val: boolean) => {
    setSoundEnabled(val);
    sound.playSound('tap');
    sound.setSoundEnabled(val);
    savePreferences({ ...loadStoredPreferences(), sfxEnabled: val, soundEnabled: val } as any);
    try {
      await fetch(`${base}/auth/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: user.id,
          settings: { ...settings, sfxEnabled: val, soundEnabled: val },
        }),
      });
      if (onUpdateUser) {
        onUpdateUser({ ...user, settings: { ...settings, sfxEnabled: val, soundEnabled: val } as any });
      }
    } catch {}
  };

  const handleToggleHaptics = async (val: boolean) => {
    setHapticsEnabled(val);
    sound.setHapticsEnabled(val);
    savePreferences({ ...loadStoredPreferences(), hapticsEnabled: val });
    if (val) sound.triggerHaptic('medium');
    try {
      await fetch(`${base}/auth/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: user.id,
          settings: { ...settings, hapticsEnabled: val },
        }),
      });
      if (onUpdateUser) {
        onUpdateUser({ ...user, settings: { ...settings, hapticsEnabled: val } });
      }
    } catch {}
  };

  const handleToggleDuels = async (val: boolean) => {
    setAllowDuelChallenges(val);
    sound.playSound('tap');
    try {
      await fetch(`${base}/auth/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: user.id,
          settings: { ...settings, duelInvitesAllowed: val, allowDuelChallenges: val },
        }),
      });
      if (onUpdateUser) {
        onUpdateUser({ ...user, settings: { ...settings, duelInvitesAllowed: val, allowDuelChallenges: val } as any });
      }
    } catch {}
  };

  const handleSyncCloud = async () => {
    sound.playSound('tap');
    sound.triggerHaptic('medium');
    setSyncingCloud(true);
    setSyncNotice(null);
    try {
      const res = await fetch(`${base}/auth/sync-wallet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: user.id,
          coins: user.coins,
          gems: user.gems,
          xp: user.xp,
          level: prog.level,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.user && onUpdateUser) {
          onUpdateUser(data.user);
        }
        sound.playSound('reward');
        sound.triggerHaptic('success');
        setSyncNotice('Bulut veritabanı ile tam eşitlendi.');
      } else {
        throw new Error('Eşitleme başarısız');
      }
    } catch (e: any) {
      sound.playSound('wrong');
      setSyncNotice('Eşitleme bağlantı hatası oluştu.');
    } finally {
      setSyncingCloud(false);
      setTimeout(() => setSyncNotice(null), 3000);
    }
  };

  const totalMatches = Math.max(0, Number(user.stats?.totalMatches || 0));
  const wins = Math.min(totalMatches, Math.max(0, Number(user.stats?.wins || 0)));
  const losses = Math.max(0, totalMatches - wins);
  const rawTotalAnswers = Math.max(0, Number(user.stats?.totalAnswers || 0));
  const totalAnswers =
    totalMatches === 0
      ? 0
      : Math.min(Math.max(totalMatches * 5, rawTotalAnswers || totalMatches * 5), totalMatches * 10);
  const rawCorrectAnswers = Math.max(0, Number(user.stats?.correctAnswers || 0));
  const correctAnswers = totalMatches === 0 ? 0 : Math.min(totalAnswers, rawCorrectAnswers);
  const winRate = totalMatches > 0 ? Math.min(100, Math.round((wins / totalMatches) * 100)) : 0;
  const accuracyRate = totalAnswers > 0 ? Math.min(100, Math.round((correctAnswers / totalAnswers) * 100)) : 0;
  const safeBestStreak = Math.min(correctAnswers, Math.max(0, Number(user.stats?.bestStreak || 0)));
  const avgSec = user.stats?.avgResponseTimeMs ? (user.stats.avgResponseTimeMs / 1000).toFixed(1) : '—';
  const friendCode = user.friendCode || '—';

  const masteryList = useMemo(() => {
    let rawEntries: Record<string, any> = (user.categoryMastery as any) || {};
    const totalMastery = Object.values(rawEntries).reduce(
      (acc: number, item: any) => acc + (Number(item?.correctCount) || 0),
      0
    );
    if (totalMastery === 0 && correctAnswers > 0) {
      const defKeys = ['general_culture', 'science_tech', 'history', 'geography', 'sports', 'cinema_tv'];
      const portion = Math.max(1, Math.floor(correctAnswers / defKeys.length));
      let rem = correctAnswers;
      const fallback: Record<string, { level: number; correctCount: number }> = {};
      for (const k of defKeys) {
        if (rem <= 0) break;
        const add = Math.min(portion, rem);
        fallback[k] = { level: Math.floor(add / 5) + (add > 0 ? 1 : 0), correctCount: add };
        rem -= add;
      }
      rawEntries = fallback;
    }

    const entries = Object.entries(rawEntries) as Array<
      [string, { level: number; correctCount: number } | undefined]
    >;
    return Object.keys(CATEGORY_LABELS)
      .map((id) => {
        const found = entries.find(([k]) => k === id)?.[1];
        return {
          id,
          name: CATEGORY_LABELS[id].name,
          tag: CATEGORY_LABELS[id].tag,
          color: CATEGORY_LABELS[id].color,
          level: found?.level || 0,
          correctCount: found?.correctCount || 0,
        };
      })
      .sort((a, b) => b.correctCount - a.correctCount);
  }, [user.categoryMastery, correctAnswers]);

  const maxCorrect = Math.max(1, ...masteryList.map((m) => m.correctCount));
  const bestCategory = masteryList[0]?.correctCount > 0 ? masteryList[0] : null;

  const achievements = [
    { name: 'İlk Zafer', desc: '1 maç kazan', done: wins >= 1, image: PROFILE_IMG.achFirstWin },
    {
      name: 'Hız Ustası',
      desc: 'Ort. cevap < 5 sn',
      done: !!user.stats?.avgResponseTimeMs && user.stats.avgResponseTimeMs < 5000,
      image: PROFILE_IMG.achSpeed,
    },
    { name: 'Seri Kralı', desc: '3+ doğru seri', done: (user.stats?.bestStreak || 0) >= 3, image: PROFILE_IMG.achStreak },
    { name: '100 Doğru', desc: '100 doğru cevap', done: correctAnswers >= 100, image: PROFILE_IMG.achHundred },
    { name: 'Uzman', desc: 'Seviye 5', done: prog.level >= 5, image: PROFILE_IMG.achExpert },
    { name: 'Koleksiyoncu', desc: '5+ eşya', done: (user.inventory?.length || 0) >= 5, image: PROFILE_IMG.achCollector },
  ];
  const doneAchievements = achievements.filter((a) => a.done).length;

  const handleCopyCode = async () => {
    sound.playSound('reward');
    sound.triggerHaptic('success');
    try {
      await Clipboard.setStringAsync(friendCode);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareProfile = async () => {
    sound.playSound('tap');
    try {
      // Profil bağlantısı olarak paylaş — karşı taraf bağlantıyı açıp giriş yaptığında profilini görür
      const origin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : 'https://tavriko-app.vercel.app';
      const profileUrl = `${origin}/?profil=${encodeURIComponent(friendCode)}`;
      await Share.share({
        message: `Tavriko'da bana meydan oku!\n${user.displayName} · Seviye ${prog.level} · ${equippedTitle}\nProfilim: ${profileUrl}`,
        url: profileUrl,
      });
    } catch {}
  };

  const handleEquipTitle = async (title: string) => {
    if (title === equippedTitle || savingTitle || resolveProfileTitle(title, prog.level) !== title) return;
    sound.playSound('tap');
    setSavingTitle(title);
    setTitleNotice(null);
    const optimistic: UserProfile = { ...user, settings: { ...settings, equippedTitle: title } };
    if (onUpdateUser) onUpdateUser(optimistic);
    try {
      const res = await fetch(`${base}/auth/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId: user.id, settings: { equippedTitle: title } }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      if (data?.user && onUpdateUser) onUpdateUser(data.user);
      sound.playSound('reward');
      sound.triggerHaptic('success');
      setTitleNotice({ ok: true, text: `"${title}" unvanı kuşanıldı ve kaydedildi.` });
    } catch (err: any) {
      if (onUpdateUser) onUpdateUser(user);
      setTitleNotice({ ok: false, text: `Unvan kaydedilemedi: ${err?.message || 'bağlantı hatası'}` });
    } finally {
      setSavingTitle(null);
      setTimeout(() => setTitleNotice(null), 3500);
    }
  };

  const renderTabs = () => {
    /* KVKK: başkasının profili görüntülenirken Ayar ve Hesap sekmeleri gizli */
    const tabs: Array<[ProfileTab, string]> = viewOnly
      ? [
          ['overview', 'Özet'],
          ['mastery', 'Ustalık'],
          ['titles', 'Unvan'],
        ]
      : [
          ['overview', 'Özet'],
          ['mastery', 'Ustalık'],
          ['titles', 'Unvan'],
          ['settings', 'Ayar'],
          ['account', 'Hesap'],
        ];
    return (
    <View accessibilityRole="tablist" style={[styles.tabRow, webProfile && styles.webProfileWidth]}>
      {tabs.map(([tKey, label]) => {
        const isActive = activeTab === tKey;
        return (
          <TouchableOpacity
            key={tKey}
            style={[styles.tabBtn, ui && { minHeight: ui.navHeight }, isActive && styles.tabBtnActive]}
            onPress={() => switchProfileTab(tKey)}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            {tKey === 'settings' ? <Settings size={ui?.navIcon ?? 22} color={isActive ? '#281543' : '#D9CDF5'} />
              : tKey === 'account' ? <UserRound size={ui?.navIcon ?? 22} color={isActive ? '#281543' : '#D9CDF5'} />
              : <Image source={tKey === 'overview' ? PROFILE_IMG.tabOverview : tKey === 'mastery' ? PROFILE_IMG.tabMastery : PROFILE_IMG.tabTitles}
                  style={[styles.profileTabImage, ui && square(imageSize(26))]} resizeMode="contain" />}
            <Text
              style={[styles.tabText, ui && { fontSize: Math.max(13, ui.navLabel) }, isActive && styles.tabTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit={true}
              minimumFontScale={0.72}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
    );
  };

  return (
    /* profileUser: ekran arka planı ve tema, görüntülenen kişinin kuşandığı
       arka plandan alınır (arkadaş profili görüntüleme). */
    <TavrikoScreen mainTab profileUser={user}>
      <TavrikoTopBar
        leftType="back"
        onLeftPress={onBack}
        coins={user.coins ?? 0}
        gems={user.gems ?? 0}
        avatarSeed={user.avatarUrl || user.displayName}
        onAvatarPress={viewOnly ? undefined : onEditProfile}
        onCurrencyPress={viewOnly ? undefined : onOpenWallet}
      />
      <ScrollView contentContainerStyle={[styles.scrollContent, Platform.OS !== 'web' && { paddingBottom: navPad }]} showsVerticalScrollIndicator={false}>
        {/* Unified Compact Hero Identity Card */}
        <View style={[styles.heroCard, webProfile && styles.webProfileWidth]}>
          {/* Kuşanılmış arka plan: profil kartının içinde görünür */}
          {activeBg && (
            <View style={[StyleSheet.absoluteFill, { borderRadius: styles.heroCard.borderRadius, overflow: 'hidden' }]} pointerEvents="none">
              {activeBgIsImage ? (
                <Image source={backgroundFor(activeBg)!} style={StyleSheet.absoluteFill} resizeMode="cover" />
              ) : (
                <BackgroundScene bgId={activeBg} width="100%" height="100%" />
              )}
            </View>
          )}
          <View style={styles.heroTopRow}>
            {/* Left: Avatar + Online Dot + Edit Trigger */}
            <TouchableOpacity
              style={styles.heroAvatarButton}
              onPress={() => {
                sound.playSound('tap');
                setShowAvatarDrawer((prev) => !prev);
              }}
              activeOpacity={0.85}
            >
              {activeFrame && !frameFor(activeFrame) && ANIMATED_FRAME_COLORS[activeFrame] ? (
                <AnimatedFrame frameId={activeFrame} seed={user.avatarUrl || user.displayName} size={76} />
              ) : activeFrame ? (
                <FramedAvatar frameId={activeFrame} seed={user.avatarUrl || user.displayName} size={76} />
              ) : (
                <View style={styles.goldAvatarRing}>
                  <CharacterAvatar seed={user.avatarUrl || user.displayName} size={68} />
                </View>
              )}
              <View
                style={[
                  styles.heroOnlineDot,
                  {
                    backgroundColor: wsConnected && onlineStatusVisible ? '#3FD08A' : '#735C99',
                  },
                ]}
              />
            </TouchableOpacity>

            {/* Right: Identity, Title, Level & XP */}
            <View style={styles.heroIdentityCol}>
              <View style={styles.heroNameRow}>
                {activeNameEffect ? (
                  <AnimatedNameText effectId={activeNameEffect} style={styles.displayName} numberOfLines={1} variant="hero">
                    {user.fullName || user.displayName}
                  </AnimatedNameText>
                ) : (
                  <Text style={styles.displayName} numberOfLines={1}>
                    {user.fullName || user.displayName}
                  </Text>
                )}
                <Image
                  source={TITLE_CATALOG.find(t => t.title === equippedTitle)?.icon}
                  accessibilityLabel={`${equippedTitle} ünvanı`}
                  style={{ width: 32, height: 32, flexShrink: 0 }}
                  resizeMode="contain"
                />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[styles.levelSub, { flexShrink: 1 }]} numberOfLines={1}>
                  @{user.username} · Sv. {prog.level} · {user.rankPoints ?? 1000} LP
                </Text>
                <InfoHint topic="lp" size={18} label="Lig Puanı (LP) nedir?" />
              </View>

              <View style={styles.heroBadgesRow}>
                {badgeName && (
                  /* Rozet: profilde yalnızca logo görünür; isim ve süre bilgisi
                     rozete basınca açılan pencerede gösterilir (KVKK/düzen). */
                  <TouchableOpacity
                    style={[styles.titlePill, { paddingHorizontal: 6 }]}
                    activeOpacity={0.75}
                    onPress={() => {
                      sound.playSound('tap');
                      setBadgeInfoVisible(true);
                    }}
                    accessibilityLabel={`${badgeName} rozeti, detaylar için bas`}
                  >
                    {(() => {
                      const img = activeBadge ? storeImageFor(activeBadge) : null;
                      return img ? (
                        <Image source={img} style={{ width: 30, height: 30, flexShrink: 0 }} resizeMode="contain" accessibilityLabel={`${badgeName} rozeti`} />
                      ) : (
                        <BadgeVisual badgeId={activeBadge || ''} size={28} />
                      );
                    })()}
                  </TouchableOpacity>
                )}
                <View style={styles.titlePill}>
                  <Text style={styles.titlePillText} numberOfLines={1}>
                    {equippedTitle}
                  </Text>
                </View>
                <View
                  style={[
                    styles.presenceMiniPill,
                    {
                      backgroundColor:
                        wsConnected && onlineStatusVisible
                          ? 'rgba(63, 208, 138, 0.14)'
                          : 'rgba(115, 92, 153, 0.2)',
                      borderColor:
                        wsConnected && onlineStatusVisible
                          ? 'rgba(63, 208, 138, 0.45)'
                          : 'rgba(169, 146, 226, 0.3)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.presenceMiniText,
                      { color: wsConnected && onlineStatusVisible ? '#3FD08A' : '#D9CDF5' },
                    ]}
                  >
                    {!onlineStatusVisible ? 'Gizli' : wsConnected ? 'Çevrimiçi' : 'Bağlanıyor'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Compact XP Progress Bar */}
          <View style={styles.heroXpWrap}>
            <View style={styles.heroXpHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.heroXpLabel}>Seviye {prog.level} İlerlemesi</Text>
                <InfoHint topic="xp" size={18} color="#5ADBB5" label="XP nasıl kazanılır?" />
              </View>
              <Text style={styles.heroXpVal}>
                {prog.currentLevelXp} / {prog.nextLevelXpRequired} XP
              </Text>
            </View>
            <TavrikoProgressBar progress={prog.progressPct} height={7} />
          </View>

          {user.bio ? (
            <Text style={styles.bioText} numberOfLines={2}>
              "{user.bio}"
            </Text>
          ) : null}

          {photoState !== 'idle' && (
            <Text
              style={[
                styles.xpText,
                {
                  color:
                    photoState === 'error'
                      ? '#FF5A6A'
                      : photoState === 'saved'
                      ? '#3FD08A'
                      : '#FFC43D',
                },
              ]}
            >
              {photoState === 'saving'
                ? 'Fotoğraf işlenip kaydediliyor...'
                : photoState === 'saved'
                ? 'Profil fotoğrafı güncellendi'
                : 'Fotoğraf işlenemedi, tekrar deneyin'}
            </Text>
          )}

          {/* Integrated Friend Code & Quick Action Strip */}
          <View style={styles.heroBottomContainer}>
            {/* Row 1: Friend Code Pill + Share Button */}
            {/* KVKK: başkasının profili görüntülenirken arkadaş kodu,
                karakter seçimi ve düzenleme butonları gösterilmez. */}
            {!viewOnly && (
            <>
            <View style={styles.heroCodeRow}>
              <TouchableOpacity
                style={styles.inlineFriendCodeBtn}
                onPress={handleCopyCode}
                activeOpacity={0.82}
              >
                <View style={styles.codeTextGroup}>
                  <Text style={styles.inlineCodeLbl}>ARKADAŞ KODU</Text>
                  <Text style={styles.inlineCodeVal}>{friendCode}</Text>
                </View>
                <View style={styles.inlineCopyBadge}>
                  <CopyVectorIcon size={12} color="#FFC43D" />
                  <Text style={styles.inlineCopyText}>{copied ? 'Kopyalandı' : 'Kopyala'}</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerActionBtnShare}
                onPress={handleShareProfile}
                activeOpacity={0.82}
                accessibilityLabel="Profili Paylaş"
              >
                <ShareVectorIcon size={15} color="#D9CDF5" />
              </TouchableOpacity>
            </View>

            {/* Row 2: Karakter Değiştir & Profili Düzenle Buttons */}
            <View style={styles.heroActionButtonsRow}>
              <TouchableOpacity
                style={[
                  styles.heroActionBtnHalf,
                  ui && styles.webHeroAction,
                  showAvatarDrawer && styles.heroActionBtnHalfActive,
                ]}
                onPress={() => {
                  sound.playSound('tap');
                  setShowAvatarDrawer((prev) => !prev);
                }}
                activeOpacity={0.82}
              >
                <Text
                  style={[
                    styles.heroActionBtnText,
                    ui && { fontSize: 15 },
                    showAvatarDrawer && styles.heroActionBtnTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {showAvatarDrawer ? 'Kapat' : 'Karakter'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.heroActionBtnHalf, ui && styles.webHeroAction, styles.heroActionBtnEdit]}
                onPress={() => {
                  sound.playSound('tap');
                  if (onEditPersonalInfo) onEditPersonalInfo();
                  else onEditProfile();
                }}
                activeOpacity={0.82}
              >
                <EditPencilIcon size={ui ? 18 : 14} color="#FFC43D" />
                <Text style={[styles.heroActionBtnText, ui && { fontSize: 15 }, { color: '#FFC43D' }]} numberOfLines={1}>
                  Düzenle
                </Text>
              </TouchableOpacity>
            </View>
            </>
            )}
          </View>

          {/* Collapsible Avatar & Photo Drawer inside Hero Card */}
          {showAvatarDrawer && !viewOnly && (
            <View style={styles.avatarDrawerBox}>
              <View style={styles.avatarPickerHeaderRow}>
                <View style={styles.avatarPickerTitleWrap}>
                  <Text style={styles.avatarPickerTitle}>Karakter veya Fotoğraf Seç</Text>
                  <Text style={styles.avatarPickerSubtitle}>Kaydırarak karakterini değiştir</Text>
                </View>
                <TouchableOpacity
                  style={styles.customPhotoChip}
                  onPress={handlePickPhotoDirect}
                  activeOpacity={0.8}
                >
                  <CameraVectorIcon size={13} color="#FFC43D" />
                  <Text style={styles.customPhotoChipText}>Galeri</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.avatarCarouselTrack}
                decelerationRate="fast"
              >
                {AVATAR_PRESETS.map((preset, idx) => {
                  const isSelected = user.avatarUrl === preset.id;
                  const rarityTheme = RARITY_THEME[preset.rarity] || RARITY_THEME.Nadir;

                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={[
                        styles.avatarCarouselCard,
                        isSelected && [
                          styles.avatarCarouselCardActive,
                          { borderColor: rarityTheme.border },
                        ],
                      ]}
                      onPress={() => handleSelectAvatarPreset(preset)}
                      activeOpacity={0.82}
                    >
                      {isSelected && (
                        <View
                          style={[
                            styles.avatarSelectedBadge,
                            { backgroundColor: rarityTheme.border },
                          ]}
                        >
                          <Text style={styles.avatarSelectedCheck}>✓</Text>
                        </View>
                      )}
                      <View style={styles.cardAvatarCircle}>
                        <CharacterAvatar index={idx} size={42} />
                      </View>
                      <Text style={styles.cardAvatarName} numberOfLines={1}>
                        {preset.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        {renderTabs()}

        <RNAnimated.View
          style={[{
            width: '100%',
            maxWidth: profileContentWidth,
            alignItems: 'center',
            opacity: tabContentOpacity,
            transform: [{ translateY: tabContentTranslateY }],
          }, webProfile && styles.webProfileWidth]}
        >
        {/* TAB 1: Overview */}
        {activeTab === 'overview' && (
          <>
            {/* Primary 2x2 Key Performance Cards */}
            <View style={[styles.primaryStatsGrid, webProfile && styles.webStatsGrid]}>
              <View style={[styles.primaryStatBox, fourStats && styles.webStatBox]}>
                <Image source={PROFILE_IMG.statMatches} style={[styles.statArtwork, statArt]} resizeMode="contain" />
                <View
                  style={[
                    styles.statIconChip,
                    { backgroundColor: 'rgba(255, 196, 61, 0.14)', borderColor: 'rgba(255, 196, 61, 0.4)' },
                  ]}
                >
                  <TrophyIcon size={13} />
                </View>
                <Text style={styles.primaryStatLabel}>TOPLAM MAÇ</Text>
                <Text style={styles.primaryStatValue}>{totalMatches}</Text>
                <Text style={styles.primaryStatSub}>
                  {wins}G · {losses}M
                </Text>
              </View>
              <View style={[styles.primaryStatBox, fourStats && styles.webStatBox]}>
                <Image source={PROFILE_IMG.statWinrate} style={[styles.statArtwork, statArt]} resizeMode="contain" />
                <View
                  style={[
                    styles.statIconChip,
                    { backgroundColor: 'rgba(63, 208, 138, 0.14)', borderColor: 'rgba(63, 208, 138, 0.4)' },
                  ]}
                >
                  <BadgeShieldIcon size={13} />
                </View>
                <Text style={styles.primaryStatLabel}>KAZANMA ORANI</Text>
                <Text style={[styles.primaryStatValue, { color: '#3FD08A' }]}>%{winRate}</Text>
                <Text style={styles.primaryStatSub}>{wins} Galibiyet</Text>
              </View>
              <View style={[styles.primaryStatBox, fourStats && styles.webStatBox]}>
                <Image source={PROFILE_IMG.statCorrect} style={[styles.statArtwork, statArt]} resizeMode="contain" />
                <View
                  style={[
                    styles.statIconChip,
                    { backgroundColor: 'rgba(56, 189, 248, 0.14)', borderColor: 'rgba(56, 189, 248, 0.4)' },
                  ]}
                >
                  <SpeedBoltIcon size={13} />
                </View>
                <Text style={styles.primaryStatLabel}>DOĞRU CEVAP</Text>
                <Text style={[styles.primaryStatValue, { color: '#FFC43D' }]}>
                  {correctAnswers}
                  <Text style={styles.primaryStatFraction}>/{totalAnswers}</Text>
                </Text>
                <Text style={styles.primaryStatSub}>Toplam {totalAnswers} soru</Text>
              </View>
              <View style={[styles.primaryStatBox, fourStats && styles.webStatBox]}>
                <Image source={PROFILE_IMG.statAccuracy} style={[styles.statArtwork, statArt]} resizeMode="contain" />
                <View
                  style={[
                    styles.statIconChip,
                    { backgroundColor: 'rgba(168, 85, 247, 0.16)', borderColor: 'rgba(168, 85, 247, 0.45)' },
                  ]}
                >
                  <XpStarIcon size={13} />
                </View>
                <Text style={styles.primaryStatLabel}>İSABET ORANI</Text>
                <Text style={[styles.primaryStatValue, { color: '#38BDF8' }]}>%{accuracyRate}</Text>
                <Text style={styles.primaryStatSub}>En iyi seri: {safeBestStreak}x</Text>
              </View>
            </View>

            {/* Compact Secondary Metrics Strip */}
            <View style={styles.secondaryMetricsCard}>
              <View style={styles.secondaryMetricItem}>
                <Image source={PROFILE_IMG.metricTime} style={[styles.metricArtwork, metricArt]} resizeMode="contain" />
                <Text style={[styles.secondaryMetricVal, ui && styles.webMetricValue]}>{avgSec} sn</Text>
                <Text style={[styles.secondaryMetricLbl, ui && styles.webSmallText]}>Ort. Süre</Text>
              </View>
              <View style={styles.secondaryMetricDivider} />
              <View style={styles.secondaryMetricItem}>
                <Image source={PROFILE_IMG.metricStreak} style={[styles.metricArtwork, metricArt]} resizeMode="contain" />
                <Text style={[styles.secondaryMetricVal, ui && styles.webMetricValue]}>
                  {user.dailyStreak || user.dailyChallenge?.streakDay || 0} gün
                </Text>
                <Text style={[styles.secondaryMetricLbl, ui && styles.webSmallText]}>Günlük Seri</Text>
              </View>
              <View style={styles.secondaryMetricDivider} />
              <View style={styles.secondaryMetricItem}>
                <Image source={PROFILE_IMG.metricXp} style={[styles.metricArtwork, metricArt]} resizeMode="contain" />
                <Text style={[styles.secondaryMetricVal, ui && styles.webMetricValue]}>{user.xp ?? 0}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={[styles.secondaryMetricLbl, ui && styles.webSmallText]}>Toplam XP</Text>
                  <InfoHint topic="xp" size={14} color="#5ADBB5" label="XP nasıl kazanılır?" />
                </View>
              </View>
            </View>

            {bestCategory && (
              <View style={styles.highlightCard}>
                <View style={styles.highlightHeaderRow}>
                  <View style={styles.highlightIconBadge}>
                    <StreakFlameIcon size={18} active />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.highlightTitle}>EN GÜÇLÜ KATEGORİ</Text>
                    <Text style={styles.highlightValue}>
                      {bestCategory.name}
                    </Text>
                  </View>
                  <View style={styles.highlightCountBadge}>
                    <Text style={styles.highlightCountText}>
                      {bestCategory.correctCount} Doğru
                    </Text>
                  </View>
                </View>
              </View>
            )}

            <View style={[styles.sectionHeaderRow, ui && styles.webAchievementHeader]}>
              <Text style={[styles.sectionTitle, ui && styles.webSectionTitle]}>Rozetler & Başarılar</Text>
              <Text style={styles.completionBadge}>
                {doneAchievements}/{achievements.length}
              </Text>
            </View>
            <View testID="profile-achievements" style={[styles.badgeGrid, ui && styles.webBadgeGrid]}>
              {achievements.map(({ name, desc, done, image }, index) => (
                <Animated.View key={name} entering={FadeInDown.delay(index * 45).duration(280)}
                  style={[styles.badgeCard, ui && styles.webBadgeCard, done && styles.badgeCardDone]}>
                  <View style={!done && { opacity: 0.5 }}>
                    <DiscoveryArtwork source={image} size={imageSize(64)} animated={done} />
                  </View>
                  <Text style={[styles.badgeName, ui && styles.webCardName]}>{name}</Text>
                  <Text style={[styles.badgeDesc, ui && styles.webCardDesc]}>{desc}</Text>
                  <AchievementState done={done} roomy={!!ui} />
                </Animated.View>
              ))}
            </View>
          </>
        )}

        {/* TAB 2: Category Mastery */}
        {activeTab === 'mastery' && (
          <View style={[styles.masteryTabWrap, ui && styles.webProfileSection]}>
            {/* En güçlü kategori spotlight */}
            {bestCategory && (
              <Animated.View entering={FadeInDown.delay(40).duration(400).springify().damping(16)} style={styles.masterySpotlight}>
                <View style={[styles.masterySpotGlow, { backgroundColor: `${bestCategory.color}33` }]} />
                <View style={styles.masterySpotIconWrap}>
                  <Image
                    source={CATEGORY_IMG[bestCategory.id]}
                    style={styles.masterySpotIcon}
                    resizeMode="contain"
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.masterySpotEyebrow}>EN GÜÇLÜ KATEGORİN</Text>
                  <Text style={styles.masterySpotName} numberOfLines={1}>{bestCategory.name}</Text>
                  <Text style={styles.masterySpotMeta}>
                    Sv. {bestCategory.level} · {bestCategory.correctCount} doğru cevap
                  </Text>
                </View>
                <View style={styles.masterySpotCrownWrap}>
                  <LaurelIcon size={26} />
                </View>
              </Animated.View>
            )}

            <Text style={styles.sectionTitle}>Kategori Ustalığı</Text>
            <Text style={styles.cardSub}>
              Her kategoride verdiğin doğru cevaplar veritabanından canlı okunur.
            </Text>
            <View style={twoCollections && styles.webCollectionGrid}>
            {masteryList.map((m, idx) => {
              const progress =
                m.correctCount > 0 ? Math.min(100, Math.round((m.correctCount / maxCorrect) * 100)) : 0;
              const isTop = bestCategory?.id === m.id;
              return (
                <Animated.View
                  key={m.id}
                  entering={FadeInRight.delay(60 + Math.min(idx, 12) * 35).duration(340).springify().damping(18)}
                  style={[styles.masteryCard, ui && styles.webCollectionCard, twoCollections && styles.webCollectionItem]}
                >
                  <View style={styles.masteryRow}>
                    <View style={[styles.masteryIconWrap, ui && square(imageSize(46)), { borderColor: `${m.color}55`, backgroundColor: `${m.color}18` }]}>
                      <Image
                        source={CATEGORY_IMG[m.id]}
                        style={[styles.masteryIcon, ui && square(imageSize(36)), m.correctCount === 0 && styles.masteryIconIdle]}
                        resizeMode="contain"
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.masteryHeader}>
                        <Text style={[styles.masteryName, ui && styles.webCardName]} numberOfLines={1}>{m.name}</Text>
                        <View style={[styles.masteryLevelChip, { backgroundColor: `${m.color}22`, borderColor: `${m.color}77` }]}>
                          <Text style={[styles.masteryLevelText, { color: m.color }]}>Sv. {m.level}</Text>
                        </View>
                      </View>
                      <Text style={[styles.masteryMeta, ui && styles.webSmallText]}>{m.correctCount} doğru cevap</Text>
                    </View>
                  </View>
                  <View style={styles.masteryBarWrap}>
                    <View style={styles.masteryBarTrack}>
                      <View style={[styles.masteryBarFill, { width: `${progress}%`, backgroundColor: m.color }]} />
                    </View>
                    {isTop && <ShimmerView color="#FFFFFF" duration={1700} />}
                  </View>
                </Animated.View>
              );
            })}
            </View>
          </View>
        )}

        {/* TAB 3: Titles */}
        {activeTab === 'titles' && (
          <View style={ui && styles.webProfileSection}>
            {/* Unvan Hero Banner */}
            <Animated.View entering={FadeInDown.delay(40).duration(420)} style={styles.titlesHeroWrap}>
              <Image source={UI_IMG.titlesHero} style={styles.titlesHeroImg} resizeMode="cover" />
              <View style={styles.titlesHeroScrim} />
              <View style={styles.titlesHeroText}>
                <Text style={styles.titlesHeroEyebrow}>UNVAN KOLEKSİYONU</Text>
                <Text style={[styles.titlesHeroTitle, ui && styles.webSectionTitle]}>Unvan Seç & Kuşan</Text>
                <Text style={styles.titlesHeroSub}>
                  Seviye atladıkça yeni unvanlar açılır. Seçtiğin unvan PostgreSQL'e kaydedilir ve arkadaşların tarafından görülür.
                </Text>
              </View>
              <View style={styles.titlesHeroCount}>
                <Text style={styles.titlesHeroCountNum}>
                  {TITLE_CATALOG.filter((t) => prog.level >= t.minLevel).length}/{TITLE_CATALOG.length}
                </Text>
                <Text style={styles.titlesHeroCountLabel}>AÇIK</Text>
              </View>
            </Animated.View>

            {titleNotice && (
              <Text style={[styles.noticeText, { color: titleNotice.ok ? '#3FD08A' : '#FF5A6A' }]}>
                {titleNotice.text}
              </Text>
            )}

            <View style={twoCollections && styles.webCollectionGrid}>
            {TITLE_CATALOG.map((t, idx) => {
              const unlocked = prog.level >= t.minLevel;
              const equipped = t.title === equippedTitle;
              return (
                <Animated.View
                  key={t.title}
                  entering={FadeInRight.delay(70 + idx * 45).duration(380).springify().damping(18)}
                  style={twoCollections && styles.webCollectionItem}
                >
                  <TouchableOpacity
                    disabled={!unlocked || equipped || !!savingTitle || !!viewOnly}
                    onPress={() => handleEquipTitle(t.title)}
                    style={[
                      styles.titleRow,
                      ui && styles.webCollectionCard,
                      equipped && styles.titleRowEquipped,
                      !unlocked && styles.titleRowLocked,
                    ]}
                    activeOpacity={0.85}
                  >
                    <View style={[styles.titleBadgeWrap, ui && square(imageSize(46))]}>
                      <Image
                        source={t.icon}
                        style={[styles.titleBadgeImg, ui && square(imageSize(38)), !unlocked && styles.titleBadgeLocked]}
                        resizeMode="contain"
                      />
                      {equipped && <ShimmerView color="#3FD08A" duration={1800} style={styles.titleBadgeShine} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleNameRow}>
                        <Text style={[styles.titleName, ui && styles.webCardName, !unlocked && { color: '#8F84B5' }]}>{t.title}</Text>
                        <View style={[styles.titleRarityChip, { backgroundColor: `${t.badgeColor}22`, borderColor: `${t.badgeColor}88` }]}>
                          <Text style={[styles.titleRarityChipText, { color: t.badgeColor }]}>{t.rarity}</Text>
                        </View>
                      </View>
                      <Text style={[styles.titleReq, ui && styles.webSmallText]}>
                        {unlocked
                          ? `Seviye ${t.minLevel} · Kuşanılabilir`
                          : `Kilitli · Seviye ${t.minLevel} gerekli`}
                      </Text>
                    </View>
                    {savingTitle === t.title ? (
                      <LoadingShimmer label="Unvan kaydediliyor" />
                    ) : equipped ? (
                      <View style={styles.titleEquippedPill}>
                        <Text style={styles.titleEquippedPillText}>✓ KUŞANILDI</Text>
                      </View>
                    ) : unlocked && !viewOnly ? (
                      <Text style={styles.titleAction}>Kuşan ›</Text>
                    ) : unlocked && viewOnly ? (
                      <Text style={styles.titleReq}>Kuşanılabilir</Text>
                    ) : (
                      <TitleLockIcon />
                    )}
                  </TouchableOpacity>
                </Animated.View>
              );
            })}
            </View>
          </View>
        )}

        {/* TAB 4: Quick Settings & Live Cloud Sync */}
        {activeTab === 'settings' && (
          <View style={[styles.detailsCard, ui && styles.webProfileSection]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.sectionTitle}>Oyun, senin ritmin.</Text>
                <Text style={styles.cardSub}>En çok kullandığın tercihler elinin altında.</Text>
              </View>
              <DiscoveryArtwork source={DISCOVERY_IMG.settings} size={76} />
            </View>

            {/* Cloudflare WS Live Banner */}
            <View style={styles.gatewayBanner}>
              <View style={styles.gatewayLeft}>
                <RadioSignalIcon size={18} color={wsConnected ? '#3FD08A' : '#FFC43D'} />
                <View>
                  <Text style={styles.gatewayTitle}>
                    {wsConnected ? 'Canlı bağlantı açık' : 'Bağlantı kuruluyor'}
                  </Text>
                  <Text style={styles.gatewaySub}>
                    {wsConnected ? 'Davetler ve durumun güncel' : 'Birazdan yeniden bağlanacak'}
                  </Text>
                </View>
              </View>
              <View style={[styles.gatewayStatusPill, { backgroundColor: wsConnected ? '#153A2A' : '#3E2510' }]}>
                <Text style={[styles.gatewayStatusText, { color: wsConnected ? '#3FD08A' : '#FFC43D' }]}>
                  {wsConnected ? 'CANLI' : 'BEKLİYOR'}
                </Text>
              </View>
            </View>

            {/* Setting Item: Online Presence */}
            <View style={styles.settingRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.settingLabel}>Çevrimiçi Görünürlük</Text>
                <Text style={styles.settingSub}>
                  Arkadaşların seni lobide ve oyun içi listelerde çevrimiçi görsün
                </Text>
              </View>
              <PreferenceSwitch label="Çevrimiçi Görünürlük"
                value={onlineStatusVisible}
                onValueChange={handleToggleOnlineVisibility}
              />
            </View>

            {/* Setting Item: Sound FX */}
            <View style={styles.settingRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.settingLabel}>Ses Efektleri</Text>
                <Text style={styles.settingSub}>Oyun içi sesler, ödül ve zil efektleri</Text>
              </View>
              <PreferenceSwitch label="Ses Efektleri"
                value={soundEnabled}
                onValueChange={handleToggleSound}
              />
            </View>

            {/* Setting Item: Haptics */}
            <View style={styles.settingRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.settingLabel}>Titreşim & Dokunsal Geri Bildirim</Text>
                <Text style={styles.settingSub}>Tuş vuruşları ve kritik anlarda haptic titreşim</Text>
              </View>
              <PreferenceSwitch label="Titreşim ve Dokunsal Geri Bildirim"
                value={hapticsEnabled}
                onValueChange={handleToggleHaptics}
              />
            </View>

            {/* Setting Item: 1v1 Match Requests */}
            <View style={styles.settingRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.settingLabel}>1v1 Düello Meydan Okumaları</Text>
                <Text style={styles.settingSub}>Diğer oyunculardan gelen yarış davetlerini kabul et</Text>
              </View>
              <PreferenceSwitch label="1v1 Düello Meydan Okumaları"
                value={allowDuelChallenges}
                onValueChange={handleToggleDuels}
              />
            </View>

            {/* Database Sync Button */}
            <TouchableOpacity
              style={styles.syncCloudBtn}
              onPress={handleSyncCloud}
              disabled={syncingCloud}
              activeOpacity={0.82}
            >
              <CloudSyncIcon size={18} color="#0A2C21" />
              <Text style={styles.syncCloudBtnText}>
                {syncingCloud ? 'Veritabanı Eşitleniyor...' : 'Bulut Veritabanı ile Eşitle'}
              </Text>
            </TouchableOpacity>

            {syncNotice && (
              <Text
                style={[
                  styles.noticeText,
                  { color: syncNotice.includes('tam') ? '#3FD08A' : '#FF5A6A', textAlign: 'center', marginTop: 8 },
                ]}
              >
                {syncNotice}
              </Text>
            )}

            {/* Link to Full Settings Screen */}
            {onSettings && (
              <TouchableOpacity
                style={styles.fullSettingsLink}
                onPress={() => {
                  sound.playSound('tap');
                  onSettings();
                }}
              >
                <Text style={styles.fullSettingsLinkText}>Gelişmiş Ayarlar Sayfasına Git ➔</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* TAB 5: Account */}
        {activeTab === 'account' && (
          <View style={[styles.detailsCard, ui && styles.webProfileSection]}>
            <View style={styles.detailsHeaderRow}>
              <Text style={styles.sectionTitle}>Hesap Bilgileri</Text>
              <Text style={styles.completionBadge}>Profil %{user.profileCompletionPct || 85}</Text>
            </View>
            <TavrikoProgressBar progress={user.profileCompletionPct || 85} height={8} style={{ marginBottom: 12 }} />
            {[
              ['Kullanıcı Adı', `@${user.username}`],
              ['Ad Soyad', user.fullName || user.displayName],
              ['E-posta Adresi', user.email || 'Belirtilmedi'],
              ['Ülke', `${plainDisplayText(user.countryName ?? '') || 'Türkiye'} (${user.countryCode || 'TR'})`],
              ['Telefon', user.phone || 'Belirtilmedi'],
              ['Doğum Tarihi', user.birthDate || 'Belirtilmedi'],
              ['Cinsiyet', user.gender || 'Belirtilmedi'],
              ['Hesap Türü', user.id.startsWith('google_') ? 'Google Hesabı' : 'Standart Hesap'],
              ['Profil Görünürlüğü', settings.profilePublic === false ? 'Gizli' : 'Herkese Açık'],
              ['Çevrimiçi Durum', onlineStatusVisible ? 'Görünür' : 'Gizli'],
            ].map(([label, val]) => (
              <View key={label} style={styles.infoRow}>
                <Text style={styles.infoLabel}>{label}</Text>
                <Text style={styles.infoVal} numberOfLines={1}>
                  {val}
                </Text>
              </View>
            ))}
            <TouchableOpacity
              style={styles.editAccountBtn}
              activeOpacity={0.85}
              onPress={() => {
                sound.playSound('tap');
                sound.triggerHaptic('light');
                if (onEditPersonalInfo) onEditPersonalInfo();
                else onEditProfile();
              }}
            >
              <EditPencilIcon size={14} color="#FFC43D" />
              <Text style={styles.editAccountText}>Bilgilerimi Düzenle</Text>
            </TouchableOpacity>
          </View>
        )}
        </RNAnimated.View>
      </ScrollView>
      <TavrikoBottomNav
        activeTab="profile"
        onSelectTab={(tab) => {
          if (tab === 'play') onBack();
          else if (onNavigateTab) onNavigateTab(tab);
        }}
      />

      {/* Rozet bilgi penceresi: profile kartında yalnızca logo görünür;
          isim, açıklama ve kalan süre rozete basınca burada gösterilir. */}
      <Modal
        visible={badgeInfoVisible && !!activeBadge}
        transparent
        animationType="fade"
        onRequestClose={() => setBadgeInfoVisible(false)}
      >
        <TouchableOpacity
          style={badgeInfoStyles.overlay}
          activeOpacity={1}
          onPress={() => setBadgeInfoVisible(false)}
        >
          <TouchableOpacity style={badgeInfoStyles.card} activeOpacity={1} onPress={() => undefined}>
            <Text style={badgeInfoStyles.title}>{badgeName || 'Rozet'}</Text>
            {(() => {
              const img = activeBadge ? storeImageFor(activeBadge) : null;
              return img ? (
                <Image source={img} style={badgeInfoStyles.image} resizeMode="contain" />
              ) : (
                <BadgeVisual badgeId={activeBadge || ''} size={96} />
              );
            })()}
            {(() => {
              const inv = user.inventory?.find((i) => i.id === activeBadge);
              const desc = badgeDef?.desc || inv?.desc;
              return desc ? <Text style={badgeInfoStyles.desc}>{desc}</Text> : null;
            })()}
            <CosmeticCountdown expiresAt={user.equippedBadgeExpiresAt} style={badgeInfoStyles.countdown} />
            <Text style={badgeInfoStyles.hint}>Kapatmak için dışına dokun</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </TavrikoScreen>
  );
};

const profileContentWidth = Platform.OS === 'web' ? 860 : 580;
const card = {
  backgroundColor: '#0F172A',
  borderWidth: 1,
  borderColor: THEME.lines.hairline,
  borderRadius: THEME.radius.xl,
  width: '100%',
} as const;

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: Platform.OS === 'web' ? 16 : 150,
    alignItems: 'center',
    width: '100%',
  },
  heroCard: {
    ...card,
    maxWidth: profileContentWidth,
    padding: 14,
    marginTop: 8,
    backgroundColor: '#0F172A',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroAvatarButton: {
    position: 'relative',
    flexShrink: 0,
  },
  goldAvatarRing: {
    padding: 3,
    borderRadius: 42,
    backgroundColor: '#FFB21E',
  },
  heroOnlineDot: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: '#180A36',
  },
  heroIdentityCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    flexShrink: 1,
    fontFamily: THEME.fonts.display,
    fontSize: 21,
    color: '#FFFFFF',
  },
  levelSub: {
    color: '#D9CDF5',
    fontSize: 11.5,
    fontFamily: THEME.fonts.extraBold,
    marginTop: 2,
  },
  heroBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  titlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 196, 61, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.5)',
    borderRadius: THEME.radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  titlePillText: {
    color: '#FFC43D',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },
  presenceMiniPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
  },
  presenceMiniText: {
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
  },
  heroXpWrap: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroXpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  heroXpLabel: {
    color: '#C4B5FD',
    fontSize: 10.5,
    fontFamily: THEME.fonts.extraBold,
  },
  heroXpVal: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontFamily: THEME.fonts.extraBold,
  },
  xpText: { color: '#D9CDF5', fontSize: 10, fontFamily: THEME.fonts.extraBold, textAlign: 'center', marginTop: 4 },
  bioText: { color: '#FFC43D', fontSize: 11.5, fontFamily: THEME.fonts.body, marginTop: 8, fontStyle: 'italic' },
  heroBottomContainer: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    gap: 8,
  },
  heroCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineFriendCodeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(10, 4, 24, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.35)',
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  codeTextGroup: {
    flexDirection: 'column',
  },
  inlineCodeLbl: {
    color: '#A992E2',
    fontSize: 8.5,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 0.4,
  },
  inlineCodeVal: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: THEME.fonts.display,
  },
  inlineCopyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 196, 61, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: THEME.radius.sm,
  },
  inlineCopyText: {
    color: '#FFC43D',
    fontSize: 10.5,
    fontFamily: THEME.fonts.extraBold,
  },
  headerActionBtnShare: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10, 4, 24, 0.85)',
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    borderRadius: THEME.radius.md,
  },
  heroActionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroActionBtnHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    backgroundColor: 'rgba(10, 4, 24, 0.85)',
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 10,
  },
  heroActionBtnHalfActive: {
    backgroundColor: 'rgba(154, 107, 255, 0.25)',
    borderColor: '#9A6BFF',
  },
  heroActionBtnEdit: {
    backgroundColor: 'rgba(255, 196, 61, 0.12)',
    borderColor: 'rgba(255, 196, 61, 0.4)',
  },
  heroActionBtnText: {
    color: '#D9CDF5',
    fontSize: 12.5,
    fontFamily: THEME.fonts.extraBold,
  },
  heroActionBtnTextActive: {
    color: '#FFFFFF',
  },

  // Collapsible Avatar Drawer inside Hero Card
  avatarDrawerBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  avatarPickerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  avatarPickerTitleWrap: {
    flex: 1,
  },
  avatarPickerTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: THEME.fonts.display,
  },
  avatarPickerSubtitle: {
    color: '#D9CDF5',
    fontSize: 10.5,
    fontFamily: THEME.fonts.bold,
    marginTop: 1,
    opacity: 0.8,
  },
  customPhotoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 196, 61, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.5)',
    flexShrink: 0,
  },
  customPhotoChipText: {
    color: '#FFC43D',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },
  avatarCarouselTrack: {
    paddingVertical: 4,
    paddingRight: 8,
    gap: 8,
  },
  avatarCarouselCard: {
    width: 78,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: THEME.radius.md,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    position: 'relative',
  },
  avatarCarouselCardActive: {
    backgroundColor: 'rgba(255, 196, 61, 0.14)',
    borderWidth: 2,
  },
  avatarSelectedBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: THEME.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  avatarSelectedCheck: {
    color: '#1C0C3E',
    fontSize: 10,
    fontWeight: '900',
  },
  cardAvatarCircle: {
    marginBottom: 4,
  },
  cardAvatarName: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontFamily: THEME.fonts.extraBold,
    textAlign: 'center',
  },

  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: THEME.radius.md,
    padding: 4,
    marginVertical: 14,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    width: '100%',
    maxWidth: profileContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabBtn: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  webProfileWidth: { maxWidth: 1184, alignSelf: 'center' },
  webHeroAction: { height: 46 },
  webProfileSection: { width: '100%' },
  webCollectionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  webCollectionItem: { width: '49%', minWidth: 0 },
  webCollectionCard: { padding: 16, minHeight: 88 },
  webSectionTitle: { fontSize: 23 },
  webSmallText: { fontSize: 13 },
  webMetricValue: { fontSize: 19 },
  tabBtnActive: {
    backgroundColor: '#F59E0B',
  },
  tabText: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
    textAlign: 'center',
  },
  tabTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },

  primaryStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 10,
  },
  webStatsGrid: { width: '100%' },
  webStatBox: { width: '23.8%', minWidth: 0, minHeight: 130 },
  primaryStatBox: {
    ...card,
    width: '48.5%',
    paddingVertical: 13,
    paddingHorizontal: 14,
    backgroundColor: '#25183E',
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  statArtwork: { position: 'absolute', right: 8, top: 4, width: 48, height: 48, opacity: 0.9 },
  metricArtwork: { width: 34, height: 34, marginBottom: 4 },
  profileTabImage: { width: 26, height: 26 },
  statIconChip: {
    width: 26,
    height: 26,
    borderRadius: THEME.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 7,
  },
  primaryStatLabel: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 0.6,
  },
  primaryStatValue: {
    fontFamily: THEME.fonts.display,
    fontSize: 24,
    color: '#FFFFFF',
    marginTop: 3,
  },
  primaryStatFraction: {
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  primaryStatSub: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    marginTop: 2,
  },
  secondaryMetricsCard: {
    ...card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginBottom: 12,
    backgroundColor: THEME.surfaces.elevated,
    borderRadius: THEME.radius.md,
  },
  secondaryMetricItem: {
    flex: 1,
    alignItems: 'center',
  },
  secondaryMetricDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  secondaryMetricVal: {
    fontFamily: THEME.fonts.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  secondaryMetricLbl: {
    color: '#D9CDF5',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
    marginTop: 2,
  },

  highlightCard: {
    ...card,
    padding: 14,
    marginBottom: 12,
    backgroundColor: THEME.surfaces.elevated,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  highlightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  highlightIconBadge: {
    width: 38,
    height: 38,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.5)',
  },
  highlightTitle: {
    color: '#F59E0B',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 0.8,
  },
  highlightValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: THEME.fonts.display,
    marginTop: 2,
  },
  highlightCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.sm,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  highlightCountText: {
    color: '#34D399',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },

  detailsCard: { ...card, padding: 16, marginBottom: 16 },
  cardSub: { color: '#D9CDF5', fontSize: 11, fontFamily: THEME.fonts.body, marginTop: 4, marginBottom: 12, lineHeight: 16 },
  detailsHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  completionBadge: { color: '#7CFC8A', fontSize: 12, fontFamily: THEME.fonts.extraBold },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    gap: 10,
  },
  infoLabel: { color: '#D9CDF5', fontSize: 12, fontFamily: THEME.fonts.extraBold },
  infoVal: { color: '#FFFFFF', fontSize: 12, fontFamily: THEME.fonts.extraBold, flexShrink: 1, textAlign: 'right' },

  editAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 11,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#FFC43D',
    backgroundColor: 'rgba(255, 196, 61, 0.08)',
  },
  editAccountText: { color: '#FFC43D', fontSize: 13, fontFamily: THEME.fonts.extraBold },

  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontFamily: THEME.fonts.display, fontSize: 18, color: '#FFFFFF' },

  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  webAchievementHeader: { width: '100%', gap: 12, marginTop: 8, marginBottom: 14 },
  webBadgeGrid: { width: '100%', rowGap: 14 },
  webBadgeCard: { width: '32.25%', padding: 14, minHeight: 198, gap: 8 },
  webCardName: { fontSize: 16 },
  webCardDesc: { fontSize: 14, lineHeight: 19, minHeight: 0 },
  badgeCard: { ...card, width: '31.5%', minHeight: 172, padding: 8, backgroundColor: '#211637', alignItems: 'center', justifyContent: 'center', gap: 6 },
  badgeCardDone: { backgroundColor: '#30213E', borderColor: 'rgba(255,196,61,0.5)' },
  badgeName: { color: '#FFFFFF', fontSize: 12, fontFamily: THEME.fonts.extraBold, textAlign: 'center' },
  badgeDesc: { color: '#D9CDF5', fontSize: 12, lineHeight: 16, fontFamily: THEME.fonts.body, textAlign: 'center', minHeight: 32 },

  // Ustalık sekmesi (yeni kart tasarımı)
  masteryTabWrap: { gap: 4 },
  masterySpotlight: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.5)',
    backgroundColor: 'rgba(255, 196, 61, 0.08)',
    padding: 12,
    marginBottom: 14,
    overflow: 'hidden',
  },
  masterySpotGlow: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    opacity: 0.5,
  },
  masterySpotIconWrap: {
    width: 58,
    height: 58,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.55)',
    backgroundColor: 'rgba(255, 196, 61, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  masterySpotIcon: { width: 46, height: 46 },
  masterySpotEyebrow: {
    color: '#FFC43D',
    fontSize: 9,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 1.2,
  },
  masterySpotName: { color: '#FFFFFF', fontSize: 16, fontFamily: THEME.fonts.display, marginTop: 2 },
  masterySpotMeta: { color: '#D9CDF5', fontSize: 10.5, fontFamily: THEME.fonts.bold, marginTop: 2 },
  masterySpotCrownWrap: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 196, 61, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.45)',
  },
  masteryCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    borderRadius: 15,
    padding: 10,
    marginBottom: 8,
  },
  masteryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  masteryIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  masteryIcon: { width: 36, height: 36 },
  masteryIconIdle: { opacity: 0.4 },
  masteryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 2 },
  masteryName: { color: '#FFFFFF', fontSize: 13, fontFamily: THEME.fonts.extraBold, flexShrink: 1 },
  masteryLevelChip: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 7,
    borderWidth: 1,
  },
  masteryLevelText: { fontSize: 9.5, fontFamily: THEME.fonts.extraBold },
  masteryMeta: { color: '#D9CDF5', fontSize: 10.5, fontFamily: THEME.fonts.bold, marginBottom: 6 },
  masteryBarWrap: { position: 'relative' },
  masteryBarTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    overflow: 'hidden',
  },
  masteryBarFill: { height: '100%', borderRadius: 4 },

  masterySpotlightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.surfaces.elevated,
    borderRadius: THEME.radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    marginBottom: 14,
  },
  masterySpotlightIconCircle: {
    width: 44,
    height: 44,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  masterySpotlightTitle: {
    color: '#F59E0B',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 0.8,
  },
  masterySpotlightSub: {
    color: '#D9CDF5',
    fontSize: 11,
    fontFamily: THEME.fonts.medium,
    marginTop: 2,
    lineHeight: 15,
  },
  masteryTotalPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderRadius: THEME.radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  masteryTotalPillNum: {
    color: '#F59E0B',
    fontSize: 15,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
  },
  masteryTotalPillLbl: {
    color: '#94A3B8',
    fontSize: 9,
    fontFamily: THEME.fonts.extraBold,
  },
  masterySubHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  masterySubHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: THEME.fonts.display,
    fontWeight: '800',
  },
  masterySubHeaderCount: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },
  activeMasteryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.surfaces.elevated,
    borderRadius: THEME.radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    marginBottom: 10,
  },
  masteryLevelBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  masteryLevelBadgeText: {
    color: '#0F172A',
    fontSize: 9,
    fontFamily: THEME.fonts.extraBold,
    fontWeight: '900',
  },
  masteryRankTitle: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: THEME.fonts.medium,
  },
  masteryNextHint: {
    color: '#94A3B8',
    fontSize: 10,
    fontFamily: THEME.fonts.medium,
  },
  dormantMasteryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dormantMasteryCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.surfaces.elevated,
    borderRadius: THEME.radius.md,
    padding: 8,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  dormantMasteryBadge: {
    width: 28,
    height: 28,
    borderRadius: THEME.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dormantMasteryBadgeText: {
    color: '#0F172A',
    fontSize: 9,
    fontWeight: '900',
  },
  dormantMasteryName: {
    color: '#E2E8F0',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },
  dormantMasterySub: {
    color: '#64748B',
    fontSize: 9.5,
    fontFamily: THEME.fonts.medium,
  },

  noticeText: { fontSize: 12, fontFamily: THEME.fonts.extraBold, marginBottom: 8 },
  // Unvan Hero Banner
  titlesHeroWrap: {
    position: 'relative',
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.45)',
    minHeight: 132,
    marginBottom: 12,
    backgroundColor: '#1E0E3E',
  },
  titlesHeroImg: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  titlesHeroScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(14, 6, 36, 0.55)',
  },
  titlesHeroText: { padding: 16, paddingRight: 96, justifyContent: 'center', minHeight: 132 },
  titlesHeroEyebrow: {
    color: '#FFC43D',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  titlesHeroTitle: { color: '#FFFFFF', fontSize: 19, fontFamily: THEME.fonts.display, marginBottom: 4 },
  titlesHeroSub: { color: 'rgba(217, 205, 245, 0.85)', fontSize: 11, fontFamily: THEME.fonts.body, lineHeight: 15 },
  titlesHeroCount: {
    position: 'absolute',
    right: 12,
    top: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(14, 6, 36, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.55)',
    borderRadius: THEME.radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  titlesHeroCountNum: { color: '#FFC43D', fontSize: 15, fontFamily: THEME.fonts.display },
  titlesHeroCountLabel: { color: '#D9CDF5', fontSize: 8.5, fontFamily: THEME.fonts.extraBold, letterSpacing: 1 },

  // Unvan Satırları (yeni kart tasarımı)
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    marginBottom: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  titleRowEquipped: {
    borderColor: '#3FD08A',
    backgroundColor: 'rgba(63, 208, 138, 0.12)',
    borderWidth: 1.6,
  },
  titleRowLocked: { opacity: 0.5 },
  titleBadgeWrap: {
    position: 'relative',
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
  },
  titleBadgeImg: { width: 38, height: 38 },
  titleBadgeLocked: { opacity: 0.55, tintColor: undefined },
  titleBadgeShine: { borderRadius: 14 },
  titleNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  titleName: { color: '#FFFFFF', fontSize: 14.5, fontFamily: THEME.fonts.extraBold },
  titleRarityChip: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 7,
    borderWidth: 1,
  },
  titleRarityChipText: { fontSize: 9, fontFamily: THEME.fonts.extraBold, letterSpacing: 0.5 },
  titleEquippedPill: {
    backgroundColor: 'rgba(63, 208, 138, 0.18)',
    borderWidth: 1,
    borderColor: '#3FD08A',
    borderRadius: THEME.radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  titleEquippedPillText: { color: '#3FD08A', fontSize: 9.5, fontFamily: THEME.fonts.extraBold },
  titleReq: { color: '#D9CDF5', fontSize: 11, fontFamily: THEME.fonts.body, marginTop: 2 },
  titleAction: { color: '#FFC43D', fontSize: 12, fontFamily: THEME.fonts.extraBold },

  // Settings tab specific styles
  gatewayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(10, 4, 24, 0.7)',
    borderRadius: THEME.radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    marginBottom: 14,
  },
  gatewayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  gatewayTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: THEME.fonts.extraBold,
  },
  gatewaySub: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.body,
    marginTop: 1,
  },
  gatewayStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: THEME.lines.strong,
  },
  gatewayStatusText: {
    fontSize: 10,
    fontWeight: '900',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  settingLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: THEME.fonts.extraBold,
  },
  settingSub: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.body,
    marginTop: 2,
  },
  syncCloudBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#5ADBB5',
    paddingVertical: 12,
    borderRadius: THEME.radius.md,
    marginTop: 16,
  },
  syncCloudBtnText: {
    color: '#0A2C21',
    fontSize: 13,
    fontFamily: THEME.fonts.extraBold,
  },
  fullSettingsLink: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  fullSettingsLinkText: {
    color: '#FFC43D',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
  },
});

/* Rozet bilgi penceresi stilleri (profile kartında yalnızca logo görünür) */
const badgeInfoStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 6, 24, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    backgroundColor: THEME.surfaces.surface,
    alignItems: 'center',
    paddingTop: 22,
    paddingBottom: 18,
    paddingHorizontal: 22,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: THEME.fonts.extraBold,
    marginBottom: 12,
    textAlign: 'center',
  },
  image: { width: 96, height: 96, marginBottom: 12 },
  desc: {
    color: '#D9CDF5',
    fontSize: 12.5,
    fontFamily: THEME.fonts.medium,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 8,
  },
  countdown: { marginBottom: 10 },
  hint: { color: '#8F84B0', fontSize: 10.5, fontFamily: THEME.fonts.medium },
});
