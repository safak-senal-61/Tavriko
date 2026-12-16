import { cdnImage } from '../utils/cdn';
import { usePlayerWebLayout } from '../navigation/PlayerWebLayoutContext';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  Platform,
  Modal,
  KeyboardAvoidingView,
  AppState,
} from 'react-native';
import { PageShimmer } from '../components/LoadingShimmer';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { ArrowRight, Clipboard as ClipboardIcon, Lock, RefreshCw } from 'lucide-react-native';
import { DISCOVERY_IMG, DiscoveryArtwork } from '../components/DiscoveryArtwork';
import { GradientFill } from '../components/TavrikoGradient';
import * as Clipboard from 'expo-clipboard';
import { CustomRoomSettings, CategoryId, DifficultyLevel } from '@trivia/shared';
import { THEME } from '../theme/tokens';
import { sound } from '../services/soundService';
import { socketService } from '../services/socketService';
import { loadCustomRoomDefaults, saveCustomRoomDefaults } from '../services/gameSettingsStorage';
import { getApiBaseUrl, getRealtimeUrl } from '../config';
import { fetchPageJson, PAGE_TTL, pageDataCache } from '../utils/pageDataCache';
import { usePageData } from '../utils/usePageData';
import { PageLoadError } from '../components/PageLoadError';
import {
  TavrikoScreen,
  TavrikoTopBar,
  Button3D,
  CategorySquircleIcon,
  ModeSquircleIcon,
} from '../components/TavrikoIcons';
import {
  CategorySelectModal,
  SelectedSubCategory,
} from '../components/CategorySelectModal';
import { DISCOVER_CATEGORY_IMG, DISCOVER_SUBCATEGORY_IMG } from '../components/DiscoverArtwork';
import {
  CategoryData,
  GENERAL_CATEGORIES,
} from '../components/CategorySquircleCard';

interface CustomRoomScreenProps {
  onBack: () => void;
  onCreateRoom: (settings: CustomRoomSettings) => void;
  onJoinRoom: (roomCode: string, password?: string) => void;
  avatarSeed?: string;
  coins?: number;
  gems?: number;
  apiBaseUrl?: string;
}

// Oyun motoru en fazla 40 soruyu destekler; üst sınır buna göre doğrulanır.
const MAX_QUESTION_COUNT = 40;
const QUESTION_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40];
const TIME_OPTIONS = [20, 40];
const PLAYER_OPTIONS = [2, 4, 6, 8];

const DIFFICULTY_OPTIONS: { id: DifficultyLevel | 'mixed'; label: string }[] = [
  { id: 'mixed', label: 'Karışık' },
  { id: 'easy', label: 'Kolay' },
  { id: 'medium', label: 'Orta' },
  { id: 'hard', label: 'Zor' },
  { id: 'expert', label: 'Uzman' },
];

interface PublicRoomItem {
  id: string;
  code: string;
  title: string;
  categoryKey: string;
  categoryName: string;
  totalRounds: number;
  timeSec: number;
  players: number;
  maxPlayers: number;
  hasPassword?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  general_culture: 'Genel Kültür',
  genel_kultur: 'Genel Kültür',
  science_tech: 'Bilim & Teknoloji',
  bilim: 'Bilim & Teknoloji',
  history: 'Tarih',
  tarih: 'Tarih',
  geography: 'Coğrafya',
  cografya: 'Coğrafya',
  sports: 'Spor',
  spor: 'Spor',
  cinema_tv: 'Sinema & TV',
  sinema: 'Sinema & TV',
  art_culture: 'Sanat & Kültür',
  sanat: 'Sanat & Kültür',
  mixed: 'Karışık',
};

const FAKE_ROOM_CODES = new Set([
  'DNZ720',
  'ECE40S',
  'BRK8SP',
  'GLK20S',
  'T4R9A1',
  'EGE992',
  'BUR771',
  'GLX883',
]);

function normalizeRoomItem(r: any): PublicRoomItem | null {
  const code = String(r?.code || '').trim().toUpperCase();
  if (!code || FAKE_ROOM_CODES.has(code)) return null;
  const players = Number(r?.players ?? r?.playerCount ?? 0);
  const maxPlayers = Math.max(2, Number(r?.maxPlayers ?? 4));
  if (players <= 0 || players >= maxPlayers) return null;
  const rawCat = String(r?.category || r?.categoryId || 'genel_kultur');
  return {
    id: code, code, title: r?.name || `${r?.hostName || r?.host || 'Oyuncu'} Odası`,
    categoryKey: rawCat,
    categoryName: CATEGORY_LABELS[rawCat] || CATEGORY_LABELS[String(r?.categoryName || '').toLowerCase()] || r?.categoryName || 'Genel Kültür',
    totalRounds: Math.max(1, Number(r?.totalRounds ?? r?.rounds ?? 7)),
    timeSec: Math.max(5, Number(r?.questionTimeSec ?? r?.timeSec ?? 20)),
    players, maxPlayers, hasPassword: Boolean(r?.hasPassword || r?.password),
  };
}

const publicRoomRows = (rooms: unknown[]) => Array.from(new Map(
  rooms.map(normalizeRoomItem).filter((room): room is PublicRoomItem => room !== null).map(room => [room.code, room]),
).values());

export const CustomRoomScreen: React.FC<CustomRoomScreenProps> = ({
  onBack,
  onCreateRoom,
  onJoinRoom,
  avatarSeed,
  coins,
  gems,
  apiBaseUrl,
}) => {
  const page = usePlayerWebLayout();
  const webRoom = page?.roomy;
  const roomColumns = webRoom && page.contentWidth >= 860;
  const roomArt = Math.round(96 * Math.min(1.17, page?.ui.art ?? 1));
  const webChoice = webRoom && styles.webChoice;
  const webChoiceText = webRoom && styles.webChoiceText;
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create');

  // Katılma Kodu State
  const [roomCode, setRoomCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const codeInputRef = useRef<any>(null);

  // Oda Ayarları State
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [totalRounds, setTotalRounds] = useState<number>(7);
  const [questionCountInput, setQuestionCountInput] = useState<string>('7');
  const [questionCountError, setQuestionCountError] = useState<string | null>(null);
  const [questionTimeSec, setQuestionTimeSec] = useState<number>(20);
  const [difficulty, setDifficulty] = useState<DifficultyLevel | 'mixed'>('mixed');
  const [penaltyForWrong, setPenaltyForWrong] = useState<boolean>(true);
  const [wrongPenaltyPoints, setWrongPenaltyPoints] = useState<number>(50);
  const [minPlayers, setMinPlayers] = useState<number>(2);
  const [readyRequired, setReadyRequired] = useState<boolean>(false);
  const [autoStartSec, setAutoStartSec] = useState<number>(0);
  const [streakBonus, setStreakBonus] = useState<boolean>(true);
  const [lastRoundDouble, setLastRoundDouble] = useState<boolean>(false);
  const [noRepeatQuestions, setNoRepeatQuestions] = useState<boolean>(true);
  const [tieBreaker, setTieBreaker] = useState<'response_time' | 'correct_answers'>('response_time');
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [hasRoomPassword, setHasRoomPassword] = useState<boolean>(false);
  const [roomPassword, setRoomPassword] = useState<string>('');
  const [joinPassword, setJoinPassword] = useState<string>('');

  // Son kullanılan oda kuralları cihazda saklanır; yeni oda formu bunlarla açılır.
  useEffect(() => {
    let active = true;
    loadCustomRoomDefaults().then(saved => {
      if (!active || !saved) return;
      setMaxPlayers(saved.maxPlayers);
      setMinPlayers(saved.minPlayers ?? 2);
      setTotalRounds(saved.totalRounds);
      setQuestionCountInput(String(saved.totalRounds));
      setQuestionTimeSec(saved.questionTimeSec);
      setDifficulty(saved.difficulty);
      setPenaltyForWrong(saved.penaltyForWrong ?? false);
      setWrongPenaltyPoints(saved.wrongPenaltyPoints ?? 0);
      setReadyRequired(saved.readyRequired ?? false);
      setAutoStartSec(saved.autoStartSec ?? 0);
      setStreakBonus(saved.streakBonus !== false);
      setLastRoundDouble(saved.lastRoundDouble === true);
      setNoRepeatQuestions(saved.noRepeatQuestions !== false);
      setTieBreaker(saved.tieBreaker ?? 'response_time');
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  /** Manuel soru sayısını doğrular; geçersizse mevcut seçimi bozmaz. */
  const applyManualQuestionCount = (raw: string) => {
    const trimmed = raw.trim();
    const value = Number(trimmed);
    if (!trimmed || !Number.isFinite(value) || !Number.isInteger(value)) {
      setQuestionCountError('Lütfen tam sayı bir soru sayısı girin.');
      return;
    }
    if (value < 1 || value > MAX_QUESTION_COUNT) {
      setQuestionCountError(`Soru sayısı 1 ile ${MAX_QUESTION_COUNT} arasında olmalı.`);
      return;
    }
    setQuestionCountError(null);
    setTotalRounds(value);
    setQuestionCountInput(String(value));
  };

  const [passwordModalVisible, setPasswordModalVisible] = useState<boolean>(false);
  const [targetRoomCode, setTargetRoomCode] = useState<string>('');
  const [enteredPassword, setEnteredPassword] = useState<string>('');
  const [passwordModalError, setPasswordModalError] = useState<string | null>(null);

  // Kategori Seçimi State
  const [selectedCategory, setSelectedCategory] = useState<CategoryData | 'mixed'>('mixed');
  // Özel (tek alt kategori) seçildiyse dolu; sorular yalnızca bu alt kategoriden gelir
  const [selectedSub, setSelectedSub] = useState<SelectedSubCategory | null>(null);
  const [isCategoryModalVisible, setCategoryModalVisible] = useState(false);

  const fallbackUrl = `${(apiBaseUrl || getApiBaseUrl()).replace(/\/+$/, '')}/trivia/rooms/public`;
  const rtUrl = `${getRealtimeUrl().replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:').replace(/\/+$/, '')}/rooms/public`;
  const loadRooms = useCallback(async (signal: AbortSignal) => {
    const readRooms = (url: string) => fetchPageJson<{ rooms: unknown[] }>(url, signal)
      .then(data => Array.isArray(data?.rooms) ? data.rooms : undefined).catch(() => undefined);
    const [secondary, gateway] = await Promise.all([readRooms(fallbackUrl), readRooms(rtUrl)]);
    if (!secondary && !gateway) throw new Error('Açık odalar alınamadı.');
    // Keep legacy/server-hosted rooms discoverable; the gateway wins duplicate codes.
    return publicRoomRows([...(secondary ?? []), ...(gateway ?? [])]);
  }, [rtUrl, fallbackUrl]);
  const { data: roomRows, loading: isLoadingPublicRooms, error: roomsError, read: fetchPublicRooms } =
    usePageData<PublicRoomItem[]>(activeTab === 'join' ? rtUrl : null, PAGE_TTL.rooms, undefined, undefined, loadRooms);
  const publicRooms = roomRows ?? [];

  useEffect(() => {
    if (activeTab !== 'join') return;
    let lastSocketUpdate: number | undefined;
    const unsub = socketService.onPublicRoomsUpdate(rooms => {
      if (!Array.isArray(rooms)) return;
      lastSocketUpdate = Date.now();
      // Supersedes in-flight HTTP and keeps a short-lived snapshot for re-entry.
      pageDataCache.seed(rtUrl, publicRoomRows(rooms));
    });
    const refreshVisible = () => {
      if (Platform.OS === 'web' ? typeof document !== 'undefined' && document.hidden : AppState.currentState === 'background') return;
      socketService.getPublicRooms();
      if (lastSocketUpdate === undefined || Date.now() - lastSocketUpdate > 45_000) {
        void fetchPublicRooms().catch(() => {});
      }
    };
    refreshVisible();
    const interval = setInterval(refreshVisible, 30_000);
    const activity = AppState.addEventListener('change', state => { if (state === 'active') refreshVisible(); });
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      clearInterval(interval);
      activity.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', refreshVisible);
      unsub();
    };
  }, [activeTab, rtUrl, fetchPublicRooms]);

  const digits = Array.from({ length: 6 }).map((_, idx) => roomCode[idx] || '');

  const handleJoinPress = () => {
    const clean = roomCode.trim().toUpperCase();
    if (clean.length < 4) {
      sound.playSound('wrong');
      setJoinError('Lütfen geçerli bir oda kodu girin.');
      codeInputRef.current?.focus();
      return;
    }
    setJoinError(null);
    onJoinRoom(clean, joinPassword.trim() || undefined);
  };

  const handleCreateRoomPress = () => {
    sound.playSound('tap');
    sound.triggerHaptic('medium');

    if (hasRoomPassword && !roomPassword.trim()) {
      sound.playSound('wrong');
      setJoinError('Lütfen oda şifresi belirleyin veya şifreyi kapatın.');
      return;
    }

    // Manuel girilen soru sayısı, çip seçimini ezer; ama yalnızca geçerliyse.
    const manualRounds = Number(questionCountInput.trim());
    if (questionCountInput.trim() && (!Number.isInteger(manualRounds) || manualRounds < 1 || manualRounds > MAX_QUESTION_COUNT)) {
      sound.playSound('wrong');
      setQuestionCountError(`Soru sayısı 1 ile ${MAX_QUESTION_COUNT} arasında olmalı.`);
      return;
    }
    const effectiveRounds = questionCountInput.trim() ? manualRounds : totalRounds;

    const isMixed = selectedCategory === 'mixed';
    const categories: CategoryId[] = isMixed
      ? ['science_tech', 'history', 'geography', 'sports', 'cinema_tv', 'art_culture']
      : [selectedCategory.id as CategoryId];
    const subCategory = !isMixed && selectedSub ? selectedSub.id : undefined;

    const settings: CustomRoomSettings = {
      maxPlayers,
      minPlayers,
      totalRounds: effectiveRounds,
      questionTimeSec,
      difficulty,
      penaltyForWrong,
      wrongPenaltyPoints,
      readyRequired,
      autoStartSec,
      streakBonus,
      lastRoundDouble,
      noRepeatQuestions,
      tieBreaker,
      categories,
      subCategory,
      mixedCategories: isMixed,
      privacy,
      password: hasRoomPassword ? roomPassword.trim() : undefined,
      hasPassword: hasRoomPassword,
    };

    void saveCustomRoomDefaults(settings);
    onCreateRoom(settings);
  };

  return (
    <TavrikoScreen style={webRoom ? undefined : styles.customScreenRoot}>
      <TavrikoTopBar
        leftType="back"
        onLeftPress={onBack}
        avatarSeed={avatarSeed}
        coins={coins}
        gems={gems}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.roomHero}>
          <Image source={DISCOVERY_IMG.arena} style={styles.heroBackdrop} resizeMode="cover" />
          <GradientFill colors={['#38204DEB', '#24173EEB']} direction="diagonal" />
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>ARKADAŞLARLA OYNA</Text>
            <Text accessibilityRole="header" style={styles.heroTitle}>
              {activeTab === 'create' ? 'Kendi arenanı kur.' : 'Bir kod, aynı arena.'}
            </Text>
            <Text style={styles.heroSubtitle}>{activeTab === 'create'
              ? 'Kuralları sen belirle. Arkadaşlarını bilgine meydan okumaya çağır.'
              : 'Davet kodunu gir, arkadaşlarının oyununa hemen dahil ol.'}</Text>
          </View>
          <DiscoveryArtwork source={activeTab === 'create'
            ? cdnImage('images/modes/custom_room.png') : DISCOVERY_IMG.social} size={roomArt} />
        </View>
        <View style={[styles.tabToggleRow, webRoom && styles.webRoomWidth]} accessibilityRole="tablist">
          <TouchableOpacity
            accessibilityRole="tab" aria-selected={activeTab === 'create'}
            accessibilityState={{ selected: activeTab === 'create' }}
            style={[styles.tabButton, webChoice, activeTab === 'create' && styles.tabButtonActiveCreate]}
            activeOpacity={0.85}
            onPress={() => {
              sound.playSound('tap');
              setActiveTab('create');
            }}
          >
            <Svg width={20} height={20} viewBox="0 0 64 64" style={{ marginRight: 6 }}>
              <Rect x="27" y="3" width="10" height="6" rx="2" fill="#b8c2d8" />
              <Path d="M49 13l4 4" stroke="#b8c2d8" strokeWidth="4" strokeLinecap="round" />
              <Circle cx="32" cy="36" r="22" fill="#4A9BFF" />
              <Circle cx="32" cy="36" r="17" fill="#fff" opacity={0.18} />
              <Path d="M36 21L24 38h8l-3 13 14-19h-8z" fill="#FFC43D" />
            </Svg>
            <Text style={[styles.tabButtonText, webChoiceText, activeTab === 'create' && styles.tabButtonTextActive]}>
              ODA KUR
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="tab" aria-selected={activeTab === 'join'}
            accessibilityState={{ selected: activeTab === 'join' }}
            style={[styles.tabButton, webChoice, activeTab === 'join' && styles.tabButtonActiveJoin]}
            activeOpacity={0.85}
            onPress={() => {
              sound.playSound('tap');
              setActiveTab('join');
            }}
          >
            <Svg width={20} height={20} viewBox="0 0 64 64" style={{ marginRight: 6 }}>
              <Circle cx="20" cy="20" r="13" fill="#FFC43D" />
              <Circle cx="20" cy="20" r="5.5" fill="#2a1558" />
              <Path d="M29 29l24 24M43 43l7-7M50 50l6-6" stroke="#f5a300" strokeWidth="7" strokeLinecap="round" fill="none" />
              <Path d="M12 14a10 10 0 016-4" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity={0.7} />
            </Svg>
            <Text style={[styles.tabButtonText, webChoiceText, activeTab === 'join' && styles.tabButtonTextActive]}>
              ODAYA KATIL
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'create' ? (
          /* TAVRİKO ÖZGÜN ODA KURMA KARTI */
          <View style={[styles.roomSetupCard, webRoom && styles.webRoomWidth]}>
            <View style={roomColumns && styles.roomColumns}>
            <View testID="room-rules" style={roomColumns && styles.roomMainColumn}>
            <View style={styles.setupIntro}>
              <Text style={styles.setupTitle}>Oyun senin, kurallar senin.</Text>
              <Text style={styles.setupSubtitle}>Kategorini seç, masanı hazırla.</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryPill}>{maxPlayers} oyuncu</Text>
                <Text style={styles.summaryPill}>{totalRounds} soru</Text>
                <Text style={styles.summaryPill}>{questionTimeSec} saniye</Text>
              </View>
            </View>
            {/* 1. KATEGORİ SEÇİCİ DROPDOWN */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeader}>KATEGORİ</Text>
              <Text style={styles.sectionBadge}>
                {selectedCategory === 'mixed' ? 'KARIŞIK MOD' : selectedSub ? 'ALT KATEGORİ' : 'TEK BRANŞ'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.categoryDropdown}
              activeOpacity={0.88}
              onPress={() => {
                sound.playSound('tap');
                sound.triggerHaptic('medium');
                setCategoryModalVisible(true);
              }}
            >
              <View style={styles.categoryDropdownLeft}>
                <View
                  style={[
                    styles.categoryDropdownIconWrap,
                    selectedCategory !== 'mixed' && {
                      borderColor: selectedCategory.neonBorder,
                    },
                  ]}
                >
                  {selectedCategory === 'mixed' ? (
                    <Image source={DISCOVER_CATEGORY_IMG.mixed} style={styles.dropdownArt} resizeMode="contain" />
                  ) : selectedSub && DISCOVER_SUBCATEGORY_IMG[selectedSub.id] ? (
                    <Image source={DISCOVER_SUBCATEGORY_IMG[selectedSub.id]} style={styles.dropdownArt} resizeMode="contain" />
                  ) : DISCOVER_CATEGORY_IMG[selectedCategory.id] ? (
                    <Image source={DISCOVER_CATEGORY_IMG[selectedCategory.id]} style={styles.dropdownArt} resizeMode="contain" />
                  ) : (
                    <CategorySquircleIcon category={selectedCategory.id} size={26} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.categoryDropdownText}>
                    {selectedCategory === 'mixed'
                      ? 'Tüm Kategoriler (Karışık)'
                      : selectedSub ? selectedSub.name : selectedCategory.name}
                  </Text>
                  <Text style={styles.categoryDropdownSub}>
                    {selectedCategory === 'mixed'
                      ? 'Dengeli çoklu branş soruları'
                      : selectedSub
                        ? `${selectedCategory.name} · Alt kategori${selectedSub.questionCount !== undefined ? ` · ${selectedSub.questionCount} soru` : ''}`
                        : `${selectedCategory.questionCount !== undefined ? `${selectedCategory.questionCount} soru · ` : ''}${selectedCategory.badge}`}
                  </Text>
                </View>
              </View>

              <Svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <Path
                  d="M6 9L12 15L18 9"
                  stroke="#FFC43D"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mixedQuickToggle}
              activeOpacity={0.8}
              onPress={() => {
                sound.playSound('tap');
                setSelectedSub(null);
                setSelectedCategory(
                  selectedCategory === 'mixed'
                    ? GENERAL_CATEGORIES.find((c) => c.id === 'general_culture') || GENERAL_CATEGORIES[0]
                    : 'mixed'
                );
              }}
            >
              <Text style={styles.mixedQuickText}>
                {selectedCategory === 'mixed' ? 'Tek Kategori Seç' : 'Karışık Moduna Dön'}
              </Text>
            </TouchableOpacity>

            {/* 2. PARAMETRELER: SORU SAYISI & SÜRE */}
            <View style={styles.paramStack}>
              {/* Soru Sayısı */}
              <View style={styles.paramBlock}>
                <Text style={styles.sectionHeader}>SORU SAYISI</Text>
                <View style={[styles.chipGroup, styles.questionChipGroup]}>
                  {QUESTION_OPTIONS.map((q) => {
                    const isSelected = totalRounds === q;
                    return (
                      <TouchableOpacity
                        key={q}
                        style={[styles.chipPill, styles.questionChip, webChoice, isSelected && styles.chipPillActive]}
                        activeOpacity={0.85}
                        onPress={() => {
                          sound.playSound('tap');
                          sound.triggerHaptic('light');
                          setTotalRounds(q);
                          setQuestionCountInput(String(q));
                          setQuestionCountError(null);
                        }}
                      >
                        <Text style={[styles.chipPillText, webChoiceText, isSelected && styles.chipPillTextActive]}>
                          {q}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={styles.manualCountRow}>
                  <TextInput
                    style={[styles.manualCountInput, questionCountError ? styles.manualCountInputError : null]}
                    value={questionCountInput}
                    onChangeText={(text) => {
                      setQuestionCountInput(text.replace(/[^0-9]/g, ''));
                      if (questionCountError) setQuestionCountError(null);
                    }}
                    onEndEditing={() => applyManualQuestionCount(questionCountInput)}
                    onSubmitEditing={() => applyManualQuestionCount(questionCountInput)}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="Özel"
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    returnKeyType="done"
                    accessibilityLabel="Özel soru sayısı"
                    testID="custom-question-count"
                  />
                  <Text style={styles.manualCountHint}>1-{MAX_QUESTION_COUNT} arası</Text>
                </View>
                {questionCountError ? (
                  <Text style={styles.manualCountError}>{questionCountError}</Text>
                ) : null}
              </View>

              {/* Süre */}
              <View style={styles.paramBlock}>
                <Text style={styles.sectionHeader}>SÜRE</Text>
                <View style={[styles.chipGroup, styles.durationChipGroup]}>
                  {TIME_OPTIONS.map((sec) => {
                    const isSelected = questionTimeSec === sec;
                    return (
                      <TouchableOpacity
                        key={sec}
                        style={[styles.chipPill, styles.durationChip, webChoice, isSelected && styles.chipPillActive]}
                        activeOpacity={0.85}
                        onPress={() => {
                          sound.playSound('tap');
                          sound.triggerHaptic('light');
                          setQuestionTimeSec(sec);
                        }}
                      >
                        <Text style={[styles.chipPillText, webChoiceText, isSelected && styles.chipPillTextActive]}>
                          {sec}sn
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* 3. OYUNCU SAYISI */}
            <Text style={styles.sectionHeader}>OYUNCU SAYISI ({maxPlayers} Kişi)</Text>
            <View style={styles.chipRowFull}>
              {PLAYER_OPTIONS.map((num) => {
                const isSelected = maxPlayers === num;
                return (
                  <TouchableOpacity
                    key={num}
                    style={[styles.chipPillSmall, webChoice, isSelected && styles.chipPillActive]}
                    activeOpacity={0.85}
                    onPress={() => {
                      sound.playSound('tap');
                      sound.triggerHaptic('light');
                      setMaxPlayers(num);
                      if (minPlayers > num) setMinPlayers(num);
                    }}
                  >
                    <Text style={[styles.chipPillText, webChoiceText, isSelected && styles.chipPillTextActive]}>
                      {num} Kişi
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 4. ZORLUK SEVİYESİ */}
            <Text style={styles.sectionHeader}>ZORLUK DERECESİ</Text>
            <View style={styles.chipRowFull}>
              {DIFFICULTY_OPTIONS.map((diff) => {
                const isSelected = difficulty === diff.id;
                return (
                  <TouchableOpacity
                    key={diff.id}
                    style={[styles.chipPillSmall, webChoice, isSelected && styles.chipPillActive]}
                    activeOpacity={0.85}
                    onPress={() => {
                      sound.playSound('tap');
                      sound.triggerHaptic('light');
                      setDifficulty(diff.id);
                    }}
                  >
                    <Text style={[styles.chipPillText, webChoiceText, isSelected && styles.chipPillTextActive]}>
                      {diff.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            </View>
            <View testID="room-privacy" style={roomColumns && styles.roomSideColumn}>
            {/* 5. GİZLİLİK & CEZA AYARLARI */}
            {roomColumns && <Text accessibilityRole="header" style={styles.roomSideHeading}>Oda ayarları</Text>}
          <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.switchLabel}>Oda Gizliliği</Text>
                <Text style={styles.switchSub}>
                  {privacy === 'public' ? 'Herkese Açık (Lobiye Katılabilir)' : 'Özel (Yalnızca Kod İle)'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Oda gizliliği"
                value={privacy === 'public'}
                onValueChange={(val) => {
                  sound.playSound('tap');
                  setPrivacy(val ? 'public' : 'private');
                }}
                trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#5ADBB5' }}
                thumbColor={privacy === 'public' ? '#12052C' : '#D9CDF5'}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.switchLabel}>Yanlış Cevap Cezası</Text>
                <Text style={styles.switchSub}>
                  {penaltyForWrong ? `Yanlış cevaplarda -${wrongPenaltyPoints} puan düşer` : 'Yanlış cevap puan götürmez'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Yanlış cevap cezası"
                value={penaltyForWrong}
                onValueChange={(val) => {
                  sound.playSound('tap');
                  setPenaltyForWrong(val);
                  if (val && wrongPenaltyPoints === 0) setWrongPenaltyPoints(50);
                  if (!val) setWrongPenaltyPoints(0);
                }}
                trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#FF6BC4' }}
                thumbColor={penaltyForWrong ? '#12052C' : '#D9CDF5'}
              />
            </View>

            <TouchableOpacity
              style={styles.advancedToggle}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityState={{ expanded: advancedOpen }}
              onPress={() => {
                sound.playSound('tap');
                setAdvancedOpen(open => !open);
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.advancedToggleTitle}>Gelişmiş oyun kuralları</Text>
                <Text style={styles.advancedToggleSub}>
                  Hazır olma, otomatik başlatma, seri bonusu, son tur ve eşitlik
                </Text>
              </View>
              <Text style={styles.advancedChevron}>{advancedOpen ? '−' : '+'}</Text>
            </TouchableOpacity>

            {advancedOpen && (
              <View testID="room-advanced-settings" style={styles.advancedPanel}>
                <Text style={styles.sectionHeader}>EN AZ OYUNCU</Text>
                <View style={styles.chipRowFull}>
                  {Array.from({ length: Math.max(1, maxPlayers - 1) }, (_, index) => index + 2).map(num => (
                    <TouchableOpacity
                      key={num}
                      style={[styles.chipPillSmall, webChoice, minPlayers === num && styles.chipPillActive]}
                      activeOpacity={0.85}
                      onPress={() => {
                        sound.playSound('tap');
                        setMinPlayers(num);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: minPlayers === num }}
                    >
                      <Text style={[styles.chipPillText, webChoiceText, minPlayers === num && styles.chipPillTextActive]}>
                        {num} Kişi
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.switchLabel}>Herkes hazır olsun</Text>
                    <Text style={styles.switchSub}>Tüm oyuncular hazır demeden oyun başlamaz</Text>
                  </View>
                  <Switch
                    accessibilityLabel="Herkes hazır olsun"
                    value={readyRequired}
                    onValueChange={setReadyRequired}
                    trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#5ADBB5' }}
                    thumbColor={readyRequired ? '#12052C' : '#D9CDF5'}
                  />
                </View>

                <Text style={styles.sectionHeader}>OTOMATİK BAŞLATMA</Text>
                <View style={styles.chipRowFull}>
                  {[0, 10, 20, 30].map(sec => (
                    <TouchableOpacity
                      key={sec}
                      style={[styles.chipPillSmall, webChoice, autoStartSec === sec && styles.chipPillActive]}
                      activeOpacity={0.85}
                      onPress={() => {
                        sound.playSound('tap');
                        setAutoStartSec(sec);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: autoStartSec === sec }}
                    >
                      <Text style={[styles.chipPillText, webChoiceText, autoStartSec === sec && styles.chipPillTextActive]}>
                        {sec === 0 ? 'Kapalı' : `${sec} sn`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.penaltyStepperRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchLabel}>Yanlış cevap puanı</Text>
                    <Text style={styles.switchSub}>Ceza miktarını 0-100 arasında belirle</Text>
                  </View>
                  <View style={styles.penaltyStepper}>
                    <TouchableOpacity
                      style={styles.penaltyStepBtn}
                      accessibilityLabel="Ceza puanını azalt"
                      onPress={() => {
                        const next = Math.max(0, wrongPenaltyPoints - 10);
                        setWrongPenaltyPoints(next);
                        setPenaltyForWrong(next > 0);
                      }}
                    ><Text style={styles.penaltyStepText}>−</Text></TouchableOpacity>
                    <Text style={styles.penaltyStepValue}>{wrongPenaltyPoints}</Text>
                    <TouchableOpacity
                      style={styles.penaltyStepBtn}
                      accessibilityLabel="Ceza puanını artır"
                      onPress={() => {
                        const next = Math.min(100, wrongPenaltyPoints + 10);
                        setWrongPenaltyPoints(next);
                        setPenaltyForWrong(next > 0);
                      }}
                    ><Text style={styles.penaltyStepText}>+</Text></TouchableOpacity>
                  </View>
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.switchLabel}>Seri bonusu</Text>
                    <Text style={styles.switchSub}>Art arda doğru cevaplarda ek puan kazanılır</Text>
                  </View>
                  <Switch
                    accessibilityLabel="Seri bonusu"
                    value={streakBonus}
                    onValueChange={setStreakBonus}
                    trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#FFC43D' }}
                    thumbColor={streakBonus ? '#12052C' : '#D9CDF5'}
                  />
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.switchLabel}>Son tur çift puan</Text>
                    <Text style={styles.switchSub}>Son soruda doğru cevabın puanı ikiye katlanır</Text>
                  </View>
                  <Switch
                    accessibilityLabel="Son tur çift puan"
                    value={lastRoundDouble}
                    onValueChange={setLastRoundDouble}
                    trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#FFC43D' }}
                    thumbColor={lastRoundDouble ? '#12052C' : '#D9CDF5'}
                  />
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.switchLabel}>Sorular tekrar etmesin</Text>
                    <Text style={styles.switchSub}>Aynı soru bir oyunda yalnızca bir kez sorulur</Text>
                  </View>
                  <Switch
                    accessibilityLabel="Sorular tekrar etmesin"
                    value={noRepeatQuestions}
                    onValueChange={setNoRepeatQuestions}
                    trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#5ADBB5' }}
                    thumbColor={noRepeatQuestions ? '#12052C' : '#D9CDF5'}
                  />
                </View>

                <Text style={styles.sectionHeader}>EŞİTLİK KURALI</Text>
                <View style={styles.chipRowFull}>
                  {([
                    { id: 'response_time', label: 'Hızlı cevap' },
                    { id: 'correct_answers', label: 'Çok doğru' },
                  ] as const).map(option => (
                    <TouchableOpacity
                      key={option.id}
                      style={[styles.chipPillSmall, webChoice, tieBreaker === option.id && styles.chipPillActive]}
                      activeOpacity={0.85}
                      onPress={() => {
                        sound.playSound('tap');
                        setTieBreaker(option.id);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: tieBreaker === option.id }}
                    >
                      <Text style={[styles.chipPillText, webChoiceText, tieBreaker === option.id && styles.chipPillTextActive]}>
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Oda Şifresi */}
            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.switchLabel}>Oda Şifresi</Text>
                <Text style={styles.switchSub}>
                  {hasRoomPassword ? 'Şifreli Giriş (Sadece Şifreyi Bilenler)' : 'Şifresiz (Herkes Katılabilir)'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Oda şifresi"
                value={hasRoomPassword}
                onValueChange={(val) => {
                  sound.playSound('tap');
                  setHasRoomPassword(val);
                  if (!val) setRoomPassword('');
                }}
                trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#FFC43D' }}
                thumbColor={hasRoomPassword ? '#12052C' : '#D9CDF5'}
              />
            </View>

            {hasRoomPassword && (
              <View style={styles.passwordSettingBox}>
                <Text style={styles.passwordSettingLabel}>Oda Şifresi / PIN (4-8 Karakter):</Text>
                <TextInput
                  style={styles.passwordSettingInput}
                  value={roomPassword}
                  onChangeText={setRoomPassword}
                  placeholder="Örn: 1234"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  maxLength={8}
                  autoCapitalize="none"
                />
              </View>
            )}

            {/* 6. TAVRİKO 3D ODA OLUŞTUR BUTONU */}
            {joinError && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{joinError}</Text>}
            <Button3D
              title="ODAYI OLUŞTUR"
              onPress={handleCreateRoomPress}
              variant="gold"
              style={{ height: 60, marginTop: 14 }}
            />
            </View>
            </View>
          </View>
        ) : (
          /* ODAYA KATIL KARTI (Tavriko UI Kit Screen 08) */
            <View style={[styles.roomSetupCard, webRoom && styles.webRoomWidth, roomColumns && styles.roomColumns]}>
            <View testID="room-join-code" style={roomColumns && styles.roomSideColumn}>
            <View style={styles.joinCodeHeaderRow}>
              <ModeSquircleIcon mode="custom_room" size={38} />
              <View style={styles.joinCodeHeaderTextCol}>
                <Text style={styles.joinCodeTitle}>Oda Kodunu Gir</Text>
                <Text style={styles.joinCodeSub}>Arkadaşının paylaştığı 6 haneli kod</Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => {
                sound.playSound('tap');
                codeInputRef.current?.focus();
              }}
              style={styles.digitsWrapper}
            >
              <View style={styles.digitsRow}>
                {digits.map((ch, idx) => (
                  <View
                    key={idx}
                    style={[styles.digitBox, !!ch && styles.digitBoxFilled]}
                  >
                    <Text style={styles.digitText}>{ch}</Text>
                  </View>
                ))}
              </View>
            </TouchableOpacity>

            <TextInput
              ref={codeInputRef}
              accessibilityLabel="6 haneli oda kodu"
              style={styles.hiddenInput}
              value={roomCode}
              onChangeText={(text) => {
                const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
                setRoomCode(clean);
                if (clean.length > 0) setJoinError(null);
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
            />

            {joinError && <Text style={styles.errorText}>{joinError}</Text>}

            {/* Oda Şifresi (Şifreli odalar için KATIL butonundan önce girilir) */}
            <View style={{ marginTop: 10, marginBottom: 12 }}>
              <Text style={styles.passwordSettingLabel}>Oda şifresi (isteğe bağlı)</Text>
              <TextInput
                style={styles.passwordSettingInput}
                value={joinPassword}
                onChangeText={setJoinPassword}
                placeholder="Şifre (şifresiz ise boş bırakın)"
                placeholderTextColor="rgba(255,255,255,0.4)"
                maxLength={8}
                autoCapitalize="none"
              />
            </View>

            {/* UI Kit Odaya Katıl Aksiyon Satırı: [  Yapıştır | KATIL ] */}
            <View style={styles.joinActionRow}>
              <TouchableOpacity
                style={styles.pasteButton}
                accessibilityRole="button" accessibilityLabel="Oda kodunu yapıştır"
                activeOpacity={0.8}
                onPress={async () => {
                  sound.playSound('tap');
                  try {
                    const clip = await Clipboard.getStringAsync();
                    if (clip) {
                      const clean = clip.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
                      setRoomCode(clean);
                      setJoinError(null);
                    }
                  } catch { setJoinError('Panoya erişilemedi. Oda kodunu elle girebilirsin.'); }
                }}
              >
                <ClipboardIcon size={17} color="#DDD0F1" />
                <Text style={styles.pasteButtonText}>Yapıştır</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.joinPrimaryBtn}
                accessibilityRole="button" accessibilityLabel="Kodla odaya katıl"
                activeOpacity={0.88}
                onPress={handleJoinPress}
              >
                <Text style={styles.joinPrimaryBtnText}>KATIL</Text>
                <ArrowRight size={18} color="#103B2E" />
              </TouchableOpacity>
            </View>

            </View>
            <View testID="room-public-list" style={roomColumns && styles.roomMainColumn}>
            {/* HERKESE AÇIK ODALAR (Canlı Veritabanı & WebSocket Senkronizasyonu) */}
            <View style={styles.publicRoomsHeaderRow}>
              <View style={styles.publicRoomsDivider} />
              <Text style={styles.publicRoomsSectionTitle}>HERKESE AÇIK ODALAR</Text>
              <TouchableOpacity
                accessibilityRole="button" accessibilityLabel="Açık odaları yenile"
                onPress={() => { socketService.getPublicRooms(); void fetchPublicRooms(true).catch(() => {}); }}
                style={styles.refreshIconBtn}
                activeOpacity={0.7}
                disabled={isLoadingPublicRooms}
                accessibilityState={{ busy: isLoadingPublicRooms, disabled: isLoadingPublicRooms }}
              >
                <RefreshCw size={18} color={isLoadingPublicRooms ? '#819B98' : '#ADF0D8'} />
              </TouchableOpacity>
              <View style={styles.publicRoomsDivider} />
            </View>

            <View style={styles.publicRoomsList}>
              {isLoadingPublicRooms ? (
                <PageShimmer label="Açık odalar yükleniyor" shape="cards" rows={2} />
              ) : roomsError && !roomRows ? (
                <PageLoadError onRetry={() => void fetchPublicRooms(true).catch(() => {})} />
              ) : publicRooms.length === 0 ? (
                <View style={styles.emptyPublicRoomsBox}>
                  <DiscoveryArtwork source={DISCOVERY_IMG.social} size={100} />
                  <Text style={styles.emptyPublicRoomsTitle}>
                    Şu An Açık Oda Yok
                  </Text>
                  <Text style={styles.emptyPublicRoomsSub}>
                    Herkese açık bekleyen bir oda bulunmuyor. Kendi odanı kurup diğer oyuncuları bekleyebilirsin!
                  </Text>
                  <TouchableOpacity
                    style={styles.emptyCreateShortcutBtn}
                    activeOpacity={0.85}
                    onPress={() => {
                      sound.playSound('tap');
                      setActiveTab('create');
                    }}
                  >
                    <Text style={styles.emptyCreateShortcutBtnText}>+ Hemen Oda Kur</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                publicRooms.map((room) => (
                  <View key={room.id} style={styles.publicRoomCard}>
                    <View style={styles.publicRoomHeader}>
                    <View style={styles.publicRoomIconWrap}>
                      <CategorySquircleIcon category={room.categoryKey} size={42} />
                    </View>
                    <View style={styles.publicRoomInfo}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.publicRoomTitle}>
                          {room.title}
                        </Text>
                        {room.hasPassword && (
                          <Lock size={13} color="#E6D8FA" accessibilityLabel="Şifreli oda" />
                        )}
                      </View>
                      <Text style={styles.publicRoomSub}>
                        {room.categoryName} · {room.totalRounds} soru · {room.timeSec}sn
                      </Text>
                    </View>
                    </View>
                    <View style={styles.publicRoomFooter}>
                    <View style={styles.publicRoomPill}>
                      <Text style={styles.publicRoomPillText}>
                        {room.players}/{room.maxPlayers} Kişi
                      </Text>
                    </View>
                    <TouchableOpacity
                      accessibilityRole="button" accessibilityLabel={`Odaya katıl: ${room.title}`}
                      style={styles.publicRoomJoinBtn}
                      activeOpacity={0.85}
                      onPress={() => {
                        sound.playSound('tap');
                        sound.triggerHaptic('medium');
                        if (room.hasPassword) {
                          setTargetRoomCode(room.code);
                          setEnteredPassword('');
                          setPasswordModalError(null);
                          setPasswordModalVisible(true);
                        } else {
                          onJoinRoom(room.code);
                        }
                      }}
                    >
                      <Text style={styles.publicRoomJoinBtnText}>KATIL</Text>
                    </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ŞİFRE İSTEME MODALI */}
      <Modal
        visible={passwordModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPasswordModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.passwordModalOverlay}
        >
          <View style={styles.passwordModalCard}>
            <Text style={styles.passwordModalTitle}>Şifreli Oda</Text>
            <Text style={styles.passwordModalSub}>
              {targetRoomCode} kodlu odaya katılmak için lütfen şifreyi girin:
            </Text>

            <TextInput
              style={[styles.passwordSettingInput, { marginTop: 14 }]}
              value={enteredPassword}
              onChangeText={(t) => {
                setEnteredPassword(t);
                if (passwordModalError) setPasswordModalError(null);
              }}
              placeholder="Oda Şifresi"
              placeholderTextColor="rgba(255,255,255,0.4)"
              autoFocus
              maxLength={8}
              autoCapitalize="none"
            />

            {passwordModalError && (
              <Text style={styles.errorText}>{passwordModalError}</Text>
            )}

            <View style={styles.passwordModalBtnRow}>
              <TouchableOpacity
                style={styles.passwordModalCancelBtn}
                onPress={() => {
                  sound.playSound('tap');
                  setPasswordModalVisible(false);
                }}
              >
                <Text style={styles.passwordModalCancelText}>Vazgeç</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.passwordModalConfirmBtn}
                onPress={() => {
                  if (!enteredPassword.trim()) {
                    sound.playSound('wrong');
                    setPasswordModalError('Lütfen şifreyi giriniz.');
                    return;
                  }
                  sound.playSound('tap');
                  sound.triggerHaptic('medium');
                  setPasswordModalVisible(false);
                  onJoinRoom(targetRoomCode, enteredPassword.trim());
                }}
              >
                <Text style={styles.passwordModalConfirmText}>Giriş Yap</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* KATEGORİ SEÇİM MODALI */}
      <CategorySelectModal
        visible={isCategoryModalVisible}
        initialCategoryId={selectedCategory === 'mixed' ? 'mixed' : selectedCategory.id}
        initialSubCategoryId={selectedSub?.id}
        apiBaseUrl={apiBaseUrl || getApiBaseUrl()}
        onClose={() => setCategoryModalVisible(false)}
        onSelectCategory={(cat, sub) => {
          // Karma Mod gerçek bir oyun yapılandırmasıdır; 'mixed' kimliğiyle saklanır.
          if (cat.id === 'mixed') {
            setSelectedCategory('mixed');
            setSelectedSub(null);
            return;
          }
          setSelectedCategory(cat);
          setSelectedSub(sub || null);
        }}
      />
    </TavrikoScreen>
  );
};

const styles = StyleSheet.create({
  webRoomWidth: { maxWidth: '100%' },
  roomColumns: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  roomMainColumn: { flex: 1.25, minWidth: 0 },
  roomSideColumn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'rgba(15, 10, 36, 0.35)',
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    padding: 14,
  },
  roomSideHeading: { color: '#FFF', fontFamily: THEME.fonts.extraBold, fontSize: 17, marginBottom: 12 },
  roomHero: { width: '100%', flexDirection: 'row', alignItems: 'center', borderRadius: THEME.radius.xl, borderWidth: 1, borderColor: '#78578F', padding: 16, marginBottom: 18, overflow: 'hidden', backgroundColor: '#302045' },
  heroBackdrop: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.18 },
  heroCopy: { flex: 1, minWidth: 0, paddingRight: 4 },
  heroEyebrow: { color: '#ADF0D8', fontFamily: THEME.fonts.extraBold, fontSize: 11, letterSpacing: 1, marginBottom: 8 },
  heroTitle: { color: '#FFFFFF', fontFamily: THEME.fonts.display, fontSize: 26, lineHeight: 31 },
  heroSubtitle: { color: '#DFD2EF', fontFamily: THEME.fonts.body, fontSize: 12, lineHeight: 18, marginTop: 8 },
  setupIntro: { marginBottom: 22 },
  setupTitle: { color: '#FFFFFF', fontFamily: THEME.fonts.extraBold, fontSize: 18, lineHeight: 25 },
  setupSubtitle: { color: '#CCBFDE', fontFamily: THEME.fonts.body, fontSize: 12, marginTop: 4 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 14 },
  summaryPill: { color: '#FFE2A4', backgroundColor: '#49352E', borderRadius: THEME.radius.sm, paddingHorizontal: 10, paddingVertical: 7, fontFamily: THEME.fonts.bold, fontSize: 12 },
  customScreenRoot: {
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  scrollContent: {
    paddingHorizontal: 0,
    paddingTop: 6,
    paddingBottom: 44,
    alignItems: 'center',
    width: '100%',
  },
  tabToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#1D1034',
    borderRadius: THEME.radius.xl,
    padding: 4,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    marginBottom: 18,
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
  },
  tabButton: {
    flex: 1,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: THEME.radius.lg,
    flexDirection: 'row',
  },
  tabButtonActiveCreate: {
    backgroundColor: '#77502B',
  },
  tabButtonActiveJoin: {
    backgroundColor: '#226653',
  },
  tabButtonText: {
    fontSize: 14,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    color: '#D9CDF5',
    letterSpacing: 1,
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  roomSetupCard: {
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
    backgroundColor: '#291A3E',
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: '#654A7D',
    paddingHorizontal: 14,
    paddingVertical: 18,
    ...Platform.select({
      ios: {
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0px 8px 24px rgba(245, 158, 11, 0.18)',
      },
    }),
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionHeader: {
    fontSize: 14,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  sectionBadge: {
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
    fontWeight: '900',
    color: '#5ADBB5',
    letterSpacing: 0.8,
  },
  categoryDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#36244B',
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  categoryDropdownLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dropdownArt: { width: 38, height: 38 },
  categoryDropdownIconWrap: {
    width: 44,
    height: 44,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFC43D',
  },
  categoryDropdownText: {
    fontSize: 16,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  categoryDropdownSub: {
    fontSize: 11,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: '#D9CDF5',
    marginTop: 2,
  },
  mixedQuickToggle: {
    alignSelf: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  mixedQuickText: {
    fontSize: 13,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: '#5ADBB5',
    textDecorationLine: 'underline',
  },
  paramStack: {
    gap: 14,
    marginBottom: 14,
  },
  paramBlock: {
    width: '100%',
  },
  questionChipGroup: {
    gap: 5,
    padding: 5,
  },
  questionChip: {
    flexBasis: '22%',
    minWidth: 58,
    paddingVertical: 12,
  },
  durationChipGroup: {
    gap: 5,
    padding: 5,
  },
  durationChip: {
    flexBasis: '45%',
    minWidth: 110,
    paddingVertical: 13,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    backgroundColor: '#1E293B',
    borderRadius: THEME.radius.lg,
    padding: 3,
    borderWidth: 1.2,
    borderColor: THEME.lines.hairline,
    width: '100%',
    justifyContent: 'space-around',
    marginTop: 6,
  },
  chipPill: {
    flexGrow: 1,
    flexBasis: 36,
    minWidth: 34,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  webChoice: { minHeight: 44 },
  webChoiceText: { fontSize: 16 },
  chipPillActive: {
    backgroundColor: '#F59E0B',
    ...Platform.select({
      ios: {
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 2px 8px rgba(245, 158, 11, 0.4)',
      },
    }),
  },
  manualCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  manualCountInput: {
    width: 104,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.body,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  manualCountInputError: {
    borderColor: '#FF6B6B',
  },
  manualCountHint: {
    flex: 1,
    textAlign: 'right',
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    fontFamily: THEME.fonts.medium,
  },
  manualCountError: {
    color: '#FF8A8A',
    fontSize: 12,
    marginTop: 4,
    fontFamily: THEME.fonts.medium,
  },
  chipPillText: {
    fontSize: 14,
    fontFamily: THEME.fonts.extraBold,
    fontWeight: '800',
    color: '#CBBFE8',
  },
  chipPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  chipRowFull: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: THEME.radius.lg,
    padding: 3,
    borderWidth: 1.2,
    borderColor: THEME.lines.hairline,
    marginTop: 6,
    marginBottom: 14,
    justifyContent: 'space-between',
  },
  chipPillSmall: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    marginBottom: 10,
  },
  switchLabel: {
    fontSize: 14,
    fontFamily: THEME.fonts.extraBold,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  switchSub: {
    fontSize: 12,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: '#CBBFE8',
    marginTop: 2,
  },
  joinSubText: {
    fontSize: 13,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: '#D9CDF5',
    textAlign: 'center',
    marginBottom: 16,
  },
  joinCodeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  joinCodeHeaderTextCol: {
    flex: 1,
  },
  joinCodeTitle: {
    fontSize: 16,
    fontFamily: THEME.fonts.bold,
    color: '#FFFFFF',
  },
  joinCodeSub: {
    fontSize: 11,
    fontFamily: THEME.fonts.medium,
    color: '#9A8BC2',
    marginTop: 2,
  },
  digitsWrapper: {
    width: '100%',
    alignItems: 'center',
    marginVertical: 12,
  },
  digitsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
  },
  digitBox: {
    flex: 1,
    minWidth: 0,
    height: 64,
    borderRadius: THEME.radius.md,
    backgroundColor: '#36244B',
    borderWidth: 1.8,
    borderColor: THEME.lines.strong,
    justifyContent: 'center',
    alignItems: 'center',
  },
  digitBoxFilled: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  digitText: {
    fontSize: 28,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  errorText: {
    color: '#FF5A6A',
    fontSize: 13,
    fontFamily: THEME.fonts.bold,
    textAlign: 'center',
    marginTop: 6,
  },
  joinActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    width: '100%',
  },
  pasteButton: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
    height: 56,
    borderRadius: THEME.radius.md,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasteButtonText: {
    fontSize: 14,
    fontFamily: THEME.fonts.extraBold,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  joinPrimaryBtn: {
    flexDirection: 'row',
    gap: 8,
    flex: 1.5,
    height: 56,
    borderRadius: THEME.radius.md,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
      },
      android: {
        elevation: 6,
      },
      web: {
        boxShadow: '0 4px 16px rgba(16, 185, 129, 0.45)',
      },
    }),
  },
  joinPrimaryBtnText: {
    fontSize: 16,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1.2,
  },
  refreshIconBtn: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshIconText: {
    fontSize: 14,
  },
  publicRoomsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 22,
    marginBottom: 12,
  },
  publicRoomsDivider: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  publicRoomsSectionTitle: {
    color: '#D9CDF5',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 1.2,
  },
  publicRoomsList: {
    width: '100%',
    gap: 8,
  },
  emptyPublicRoomsBox: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderRadius: THEME.radius.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    gap: 6,
  },
  emptyPublicRoomsEmoji: {
    fontSize: 26,
    marginBottom: 2,
  },
  emptyPublicRoomsTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    textAlign: 'center',
  },
  emptyPublicRoomsSub: {
    color: '#A79BC4',
    fontSize: 12,
    fontFamily: THEME.fonts.medium,
    textAlign: 'center',
    lineHeight: 17,
    maxWidth: 280,
  },
  emptyCreateShortcutBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(107, 60, 255, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(154, 107, 255, 0.55)',
  },
  emptyCreateShortcutBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
    fontWeight: '800',
  },
  publicRoomCard: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
    padding: 10,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  publicRoomIconWrap: {
    width: 42,
    height: 42,
    borderRadius: THEME.radius.md,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  publicRoomInfo: {
    flex: 1,
    minWidth: 0,
  },
  publicRoomHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  publicRoomFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  publicRoomTitle: {
    flex: 1,
    lineHeight: 21,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
  },
  publicRoomSub: {
    color: '#A79BC4',
    fontSize: 12,
    lineHeight: 18,
    fontFamily: THEME.fonts.medium,
    marginTop: 2,
  },
  publicRoomPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: THEME.lines.strong,
  },
  publicRoomPillText: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
  },
  publicRoomJoinBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radius.md,
    backgroundColor: '#5ADBB5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  publicRoomJoinBtnText: {
    color: '#082520',
    fontSize: 13,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  passwordSettingBox: {
    marginTop: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: THEME.radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.3)',
  },
  passwordSettingLabel: {
    color: '#FFC43D',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    marginBottom: 6,
  },
  passwordSettingInput: {
    backgroundColor: 'rgba(10, 4, 24, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.5)',
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.extraBold,
  },
  passwordModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 2, 14, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  passwordModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1E1038',
    borderRadius: THEME.radius.xl,
    padding: 22,
    borderWidth: 1,
    borderColor: '#FFC43D',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  passwordModalTitle: {
    color: '#FFC43D',
    fontSize: 18,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    textAlign: 'center',
  },
  passwordModalSub: {
    color: '#D9CDF5',
    fontSize: 13,
    fontFamily: THEME.fonts.medium,
    textAlign: 'center',
    marginTop: 6,
  },
  passwordModalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  passwordModalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  passwordModalCancelText: {
    color: '#D9CDF5',
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
  },
  passwordModalConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: THEME.radius.md,
    backgroundColor: '#FFC43D',
    justifyContent: 'center',
    alignItems: 'center',
  },
  passwordModalConfirmText: {
    color: '#12052C',
    fontSize: 14,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
  },
  advancedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.10)',
    marginTop: 14,
    paddingTop: 14,
    paddingBottom: 4,
  },
  advancedToggleTitle: {
    color: '#F4EAFF',
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
  },
  advancedToggleSub: {
    color: '#9D8FBA',
    fontSize: 11,
    lineHeight: 16,
    fontFamily: THEME.fonts.medium,
    marginTop: 2,
  },
  advancedChevron: {
    color: '#FFC43D',
    fontSize: 24,
    fontFamily: THEME.fonts.display,
  },
  advancedPanel: {
    borderWidth: 1,
    borderColor: 'rgba(255,196,61,0.22)',
    backgroundColor: 'rgba(10,4,24,0.24)',
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingBottom: 12,
    marginTop: 10,
  },
  penaltyStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  penaltyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  penaltyStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  penaltyStepText: {
    color: '#F4EAFF',
    fontSize: 19,
    fontFamily: THEME.fonts.bold,
  },
  penaltyStepValue: {
    color: '#FFD98A',
    fontSize: 16,
    fontFamily: THEME.fonts.display,
    fontWeight: '900',
    minWidth: 34,
    textAlign: 'center',
  },
});
