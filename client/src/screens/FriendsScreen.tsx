import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PlayerAvatar, PlayerName } from '../components/PlayerCosmetics';
import {
  Animated,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Share,
  TextInput,
  Modal,
  Platform,
  Image,
} from 'react-native';
import { PageShimmer } from '../components/LoadingShimmer';
import Reanimated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import { UserProfile, calculateLevelFromXp, extractProfileCosmetics } from '@trivia/shared';
import { THEME } from '../theme/tokens';
import { useNavBottomPad } from '../utils/safeArea';
import { sound } from '../services/soundService';
import { trackEvent } from '../services/analytics';
import { authHeaders } from '../utils/apiAuth';
import { FRIEND_CODE_PREFIX, normalizeFriendCodeSuffix } from '../utils/friendCode';
import { DEFAULT_API_BASE } from '../config';
import { PageLoadError } from '../components/PageLoadError';
import { useGameStore } from '../store/gameStore';
import { PAGE_TTL, pageDataCache } from '../utils/pageDataCache';
import { friendsChanged, friendsUrl, profileUrl, type FriendsPayload } from '../utils/pageResources';
import { usePageData } from '../utils/usePageData';
import { UserProfileModal } from '../components/UserProfileModal';
import { socketService } from '../services/socketService';
import { ReferralCards } from '../components/ReferralCards';
import { DISCOVERY_IMG } from '../components/DiscoveryArtwork';
import { GradientFill } from '../components/TavrikoGradient';
import { AnimatedFrame, AnimatedNameText, ANIMATED_FRAME_COLORS, ANIMATED_NAME_COLORS, frameFor, FramedAvatar } from '../components/StoreKit';
import {
  TavrikoScreen,
  TavrikoTopBar,
  TavrikoBottomNav,
  Button3D,
  CharacterAvatar,
} from '../components/TavrikoIcons';
interface FriendsScreenProps {
  token?: string | null;
  pendingReferral?: string | null;
  onClearReferral?: () => void;
  onReferralConnected?: () => void;
  user?: UserProfile;
  isGuest?: boolean;
  apiBaseUrl?: string;
  onBack: () => void;
  onSignIn: () => void;
  onInviteToMatch: (friendId: string, friendName?: string, roomCode?: string) => void;
  onJoinFriendRoom?: (roomCode: string) => void;
  onNavigateTab?: (tab: 'play' | 'explore' | 'leaders' | 'friends' | 'profile') => void;
  onNotifications?: () => void;
  /* KVKK: arkadaş profili, tam profil sayfası gibi görüntülenir;
     sağlananrsa profil modal yerine bu ekran açılır (salt okunur). */
  onOpenFullProfile?: (profile: UserProfile) => void;
}
interface FriendRowItem {
  id: string;
  name: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
  rankTitle: string;
  level: number;
  rankPoints?: number;
  xp?: number;
  wins?: number;
  totalMatches?: number;
  correctAnswers?: number;
  bestStreak?: number;
  countryCode?: string;
  countryName?: string;
  online: boolean;
  status: string;
  isFriend?: boolean;
  inRoom?: boolean;
  currentRoomCode?: string;
}
export const FriendsScreen: React.FC<FriendsScreenProps> = ({
  token,
  pendingReferral,
  onClearReferral,
  onReferralConnected,
  user,
  isGuest = false,
  apiBaseUrl,
  onBack,
  onSignIn,
  onInviteToMatch,
  onJoinFriendRoom,
  onNavigateTab,
  onNotifications,
  onOpenFullProfile,
}) => {
  const navPad = useNavBottomPad(110);
  const [activeTab, setActiveTab] = useState<'friends' | 'add' | 'requests'>('friends');
  const [copied, setCopied] = useState(false);
  const [respondingReqId, setRespondingReqId] = useState<string | null>(null);
  const [challengeLoadingId, setChallengeLoadingId] = useState<string | null>(null);
  const [challengeNotice, setChallengeNotice] = useState<string | null>(null);
  // Profile Inspection Modal State
  const [inspectPlayer, setInspectPlayer] = useState<FriendRowItem | null>(null);
  const [inspectDetails, setInspectDetails] = useState<any | null>(null);
  const [privateProfileId, setPrivateProfileId] = useState<string | null>(null);
  const latestProfilePress = useRef(0);
  useEffect(() => () => { latestProfilePress.current++; }, []);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [removingFriend, setRemovingFriend] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  // Smooth tab transition animation
  const tabFadeAnim = useRef(new Animated.Value(1)).current;
  const tabSlideAnim = useRef(new Animated.Value(0)).current;

  const switchTabSmooth = (nextTab: 'friends' | 'add' | 'requests') => {
    if (nextTab === activeTab) return;
    sound.playSound('nav');
    sound.triggerHaptic('light');
    setActiveTab(nextTab);
    tabFadeAnim.setValue(0.25);
    tabSlideAnim.setValue(10);
    Animated.parallel([
      Animated.timing(tabFadeAnim, {
        toValue: 1,
        duration: 210,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(tabSlideAnim, {
        toValue: 0,
        damping: 18,
        stiffness: 200,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  };
  // Add Friend state
  const [addByUsername, setAddByUsername] = useState(false);
  const [codeSuffix, setCodeSuffix] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [addSuccessMsg, setAddSuccessMsg] = useState<string | null>(null);
  const [addErrorMsg, setAddErrorMsg] = useState<string | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);
  const base = apiBaseUrl || DEFAULT_API_BASE;
  const owner = !isGuest ? user?.id : undefined;
  const { data, loading, error, read } = usePageData<FriendsPayload<FriendRowItem>>(
    owner ? friendsUrl(base, owner) : null, PAGE_TTL.friends, owner, token);
  const sentRequests = data?.sentRequests ?? [];
  const incomingRequests = data?.incomingRequests ?? [];
  const [presenceVersion, updatePresence] = useState(0);
  const friendsList = useMemo(() => {
    const seen = new Set([owner]);
    return (data?.friends ?? []).filter(friend => {
      if (!friend?.id || friend.isFriend === false || seen.has(friend.id)) return false;
      seen.add(friend.id);
      return true;
    }).map(friend => {
      const presence = socketService.getUserPresence(friend.id);
      const online = presence?.online ?? friend.online;
      const inRoom = presence ? presence.inRoom : friend.inRoom;
      const currentRoomCode = presence ? presence.currentRoomCode : friend.currentRoomCode;
      return { ...friend, online, inRoom, currentRoomCode,
        status: inRoom && currentRoomCode ? `Oda: #${currentRoomCode} · Lobide`
          : online ? 'Arkadaşın · Çevrimiçi' : 'Arkadaşın · Çevrimdışı' };
    }).sort((a, b) => Number(Boolean(b.inRoom)) - Number(Boolean(a.inRoom))
      || Number(b.online) - Number(a.online) || (b.xp || 0) - (a.xp || 0));
  }, [data, owner, presenceVersion]);
  useEffect(() => {
    if (!owner) return;
    const onPresence = () => updatePresence(n => n + 1);
    const unsub = ['presence:snapshot', 'presence:update', 'user:online', 'user:offline']
      .map(event => socketService.on(event, onPresence));
    socketService.requestPresenceSnapshot();
    return () => unsub.forEach(remove => remove());
  }, [owner]);
  const sameSession = () => Boolean(owner && useGameStore.getState().user?.id === owner && useGameStore.getState().token === token);
  const fetchFriends = (removedId?: string) => { if (owner && sameSession()) friendsChanged(base, owner, removedId); };
  const currentCode = user?.friendCode || data?.friendCode || 'TV-10000';
  const handleCopyCode = async () => {
    sound.playSound('reward');
    sound.triggerHaptic('success');
    await Clipboard.setStringAsync(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const handleShareCode = async () => {
    sound.playSound('tap');
    sound.triggerHaptic('light');
    try {
      await Share.share({
        message: `Tavriko bilgi yarışmasında bana meydan oku!\nArkadaşlık Kodum: ${currentCode}\nUygulamayı aç ve 1v1 düelloya başla!`,
      });
    } catch {}
  };
  const handleOpenProfile = async (player: FriendRowItem) => {
    sound.playSound('tap');
    sound.triggerHaptic('light');
    setConfirmRemoveId(null);
    if (!owner) return;
    const press = ++latestProfilePress.current;
    const isCurrent = () => press === latestProfilePress.current && sameSession();
    const url = profileUrl(base, player.id);
    // A warm profile opens immediately; a stale one is checked before showing it
    // because the owner's visibility settings may have changed.
    setInspectLoading(!pageDataCache.snapshot(url, owner).data);
    try {
      const fullProfile = await pageDataCache.load<UserProfile & { isPrivate?: boolean }>(url, PAGE_TTL.profile, { scope: owner, token });
      if (!isCurrent()) return;
      if (fullProfile?.isPrivate) {
        setPrivateProfileId(player.id);
        return;
      }
      if (fullProfile?.id && onOpenFullProfile) {
        onOpenFullProfile(fullProfile);
        return;
      }
      setInspectPlayer(player);
      setInspectDetails(fullProfile);
    } catch {
      if (!isCurrent()) return;
      setInspectPlayer(player);
      setInspectDetails(null);
    } finally {
      if (isCurrent()) setInspectLoading(false);
    }
  };

  const handleRemoveFriend = async (targetPlayer: FriendRowItem) => {
    if (!user || removingFriend) return;
    sound.playSound('tap');
    sound.triggerHaptic('medium');
    setRemovingFriend(true);
    try {
      const res = await fetch(`${base}/social/friends/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          userId: user.id,
          friendId: targetPlayer.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Arkadaş çıkarılamadı.');
      }
      if (!sameSession()) return;
      sound.playSound('reward');
      sound.triggerHaptic('success');
      socketService.notifyUserRealtime(targetPlayer.id, 'friends:update', {
        removedBy: user.id,
      });
      fetchFriends(targetPlayer.id);
      setConfirmRemoveId(null);
      setInspectPlayer(null);
      setChallengeNotice(
        `${targetPlayer.displayName || targetPlayer.name} arkadaş listenden çıkarıldı.`
      );
      setTimeout(() => setChallengeNotice(null), 3500);
    } catch (err: any) {
      sound.playSound('wrong');
      setChallengeNotice(` ${err.message || 'Arkadaş çıkarılamadı.'}`);
    } finally {
      setRemovingFriend(false);
    }
  };
  const handleAddFriend = async () => {
    if (addLoading) return;
    const clean = addByUsername
      ? usernameInput.trim()
      : codeSuffix && `${FRIEND_CODE_PREFIX}${codeSuffix}`;
    if (!clean) {
      sound.playSound('wrong');
      setAddErrorMsg(addByUsername ? 'Lütfen kullanıcı adını gir.' : 'Lütfen TV- sonrasındaki arkadaş kodunu gir.');
      return;
    }
    if (!user || isGuest || user.isGuest || !token || token === 'mock_token') {
      sound.playSound('wrong');
      setSignInRequired(true);
      setAddErrorMsg('Arkadaş eklemek için hesabına giriş yap.');
      return;
    }
    setAddLoading(true);
    setAddErrorMsg(null);
    setAddSuccessMsg(null);
    setSignInRequired(false);
    try {
      const res = await fetch(`${base}/social/friends/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ codeOrUsername: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setSignInRequired(true);
        throw new Error('Oturumun artık geçerli değil. Arkadaşlık isteği göndermek için tekrar giriş yap.');
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Arkadaşlık isteği gönderilemedi.');
      }
      if (!sameSession()) return;
      sound.playSound('reward');
      sound.triggerHaptic('success');
      if (data.friend?.id && data.notification) {
        socketService.notifyUserRealtime(data.friend.id, 'notification:new', data.notification);
      }
      setAddSuccessMsg(
        data.message ||
          ` ${data.friend?.displayName || clean} oyuncusuna arkadaşlık isteği gönderildi! Kabul ettiğinde Arkadaşlarım listende görünecek.`
      );
      if (addByUsername) setUsernameInput('');
      else setCodeSuffix('');
      fetchFriends();
    } catch (err: any) {
      sound.playSound('wrong');
      setAddErrorMsg(err.message || 'Bağlantını kontrol edip tekrar dene.');
    } finally {
      setAddLoading(false);
    }
  };

  const handleRespondIncomingRequest = async (req: any, action: 'accept' | 'decline') => {
    if (!user) return;
    setSignInRequired(false);
    setChallengeNotice(null);
    sound.playSound(action === 'accept' ? 'reward' : 'tap');
    sound.triggerHaptic(action === 'accept' ? 'success' : 'light');
    setRespondingReqId(req.id);
    try {
      const res = await fetch(`${base}/social/notifications/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          userId: user.id,
          notificationId: req.id,
          action,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setSignInRequired(true);
        setChallengeNotice('İsteğe yanıt vermek için tekrar giriş yap.');
        return;
      }
      if (res.ok && data.success) {
        if (!sameSession()) return;
        if (action === 'accept') {
          if (req.type === 'match_invite' || req.type === 'duel') {
            const targetRoom = data.roomCode || req.roomCode || 'DUEL1';
            if (onJoinFriendRoom) onJoinFriendRoom(targetRoom);
            return;
          }
          if (req.senderId) {
            socketService.notifyUserRealtime(req.senderId, 'friends:update', { friendId: user.id });
            if (data.senderNotification) {
              socketService.notifyUserRealtime(req.senderId, 'notification:new', data.senderNotification);
            }
          }
        }
        fetchFriends();
      } else {
        setChallengeNotice(data.error || 'İsteğe yanıt verilemedi. Lütfen tekrar dene.');
      }
    } catch {
      setChallengeNotice('İsteğe yanıt verilemedi. Bağlantını kontrol edip tekrar dene.');
    } finally {
      setRespondingReqId(null);
    }
  };

  const handleSendChallenge = async (friend: FriendRowItem) => {
    if (!user) {
      sound.playSound('wrong');
      setChallengeNotice('1v1 yarış daveti göndermek için giriş yapmalısınız.');
      return;
    }
    sound.playSound('tap');
    sound.triggerHaptic('medium');
    setChallengeLoadingId(friend.id);
    setChallengeNotice(null);

    try {
      const res = await fetch(`${base}/social/friends/challenge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          userId: user.id,
          targetUserId: friend.id,
          category: 'genel_kultur',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        sound.playSound('reward');
        sound.triggerHaptic('success');
        setChallengeNotice(` ${friend.displayName || friend.name} oyuncusuna 1v1 düello daveti gönderildi! Odaya aktarılıyorsunuz...`);
        setTimeout(() => {
          onInviteToMatch(friend.id, friend.displayName || friend.name, data.roomCode);
        }, 1000);
      } else {
        throw new Error(data.error || 'Düello daveti gönderilemedi.');
      }
    } catch (err: any) {
      sound.playSound('wrong');
      setChallengeNotice(` ${err.message || 'Davet gönderilemedi.'}`);
    } finally {
      setChallengeLoadingId(null);
    }
  };
  return (
    <TavrikoScreen mainTab>
      <TavrikoTopBar
        leftType="bell"
        onLeftPress={onNotifications || onBack}
        coins={user?.coins ?? 0}
        gems={user?.gems ?? 0}
        avatarSeed={user?.avatarUrl || user?.displayName}
        onAvatarPress={() => onNavigateTab && onNavigateTab('profile')}
      />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, Platform.OS !== 'web' && { paddingBottom: navPad }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>ARKADAŞLAR</Text>
        {!isGuest && user && <ReferralCards key={user.id} base={base} token={token} userId={user.id}
          pendingToken={pendingReferral} onClear={() => onClearReferral?.()}
          onConnected={() => { fetchFriends(); trackEvent('referral_signup'); onReferralConnected?.(); }} />}
        {/* Compact Friend Code Card */}
        <View style={styles.codeCard}>
          <View style={styles.codeTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.codeHeaderLabel}>ARKADAŞLIK KODUN</Text>
              <Text
                style={styles.codeValueText}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {currentCode}
              </Text>
            </View>
            <View style={styles.codeActionsRow}>
              <Button3D
                title={copied ? 'KOPYALANDI' : 'KOPYALA'}
                variant="mint"
                onPress={handleCopyCode}
                style={{ minHeight: 38, paddingHorizontal: 14 }}
                textStyle={{ fontSize: 12 }}
              />
              <Button3D
                title="PAYLAŞ"
                variant="gold"
                onPress={handleShareCode}
                style={{ minHeight: 38, paddingHorizontal: 14 }}
                textStyle={{ fontSize: 12 }}
              />
            </View>
          </View>
        </View>
        {challengeNotice && (
          <View style={styles.challengeNoticeCard}>
            <Text style={styles.challengeNoticeText}>{challengeNotice}</Text>
            {signInRequired && <Button3D title="TEKRAR GİRİŞ YAP" variant="mint" onPress={onSignIn} />}
          </View>
        )}
        {/* 3 Navigation Tabs */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === 'friends' && styles.tabPillActive,
            ]}
            onPress={() => switchTabSmooth('friends')}
          >
            <Text style={styles.tabText} numberOfLines={1}>
              Arkadaşlarım ({friendsList.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === 'add' && styles.tabPillActive,
            ]}
            onPress={() => {
              switchTabSmooth('add');
              setAddErrorMsg(null);
              setAddSuccessMsg(null);
            }}
          >
            <Text style={styles.tabText} numberOfLines={1}>+ Arkadaş Ekle</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === 'requests' && styles.tabPillActive,
            ]}
            onPress={() => switchTabSmooth('requests')}
          >
            <Text style={styles.tabText} numberOfLines={1}>
              İstekler {incomingRequests.length > 0 ? `(${incomingRequests.length})` : ''}
            </Text>
          </TouchableOpacity>
        </View>
        <Animated.View
          style={{
            opacity: tabFadeAnim,
            transform: [{ translateY: tabSlideAnim }],
          }}
        >
        {/* Tab 1: Friends List (ONLY ACCEPTED FRIENDS) */}
        {activeTab === 'friends' && (
          loading ? (
            <PageShimmer label="Arkadaş listesi yükleniyor" />
          ) : error && !data ? (
            <PageLoadError onRetry={() => void read(true).catch(() => {})} />
          ) : friendsList.length === 0 ? (
            <View style={styles.emptyStateBox}>
              <Text style={styles.emptyStateTitle}>Henüz ekli arkadaşın yok</Text>
              <Text style={styles.emptyStateSub}>
                "+ Arkadaş Ekle" sekmesinden arkadaşlık isteği gönder! Karşı taraf Bildirimler veya İstekler kısmından kabul ettiğinde burada görünecek.
              </Text>
              <Button3D
                title="+ ARKADAŞLIK İSTEĞİ GÖNDER"
                variant="gold"
                onPress={() => switchTabSmooth('add')}
                style={{ marginTop: 14, width: '100%', maxWidth: 280 }}
                textStyle={{ fontSize: 13 }}
              />
            </View>
          ) : (
            friendsList.map((f, idx) => {
              const playerName = f.displayName || f.username || f.name || 'Oyuncu';
              return (
                <Reanimated.View
                  key={f.id}
                  entering={FadeInDown.delay(idx * 45).springify().damping(18)}
                >
                <TouchableOpacity
                  style={styles.friendRow}
                  activeOpacity={0.82}
                  onPress={() => handleOpenProfile(f)}
                >
                  <View style={styles.avatarWrap}>
                    <PlayerAvatar userId={f.id} seed={f.avatarUrl || playerName} size={46} />
                    <View
                      style={[
                        styles.statusDot,
                        {
                          backgroundColor: f.online ? '#3FD08A' : '#6B6288',
                          shadowColor: f.online ? '#3FD08A' : 'transparent',
                          shadowOpacity: f.online ? 0.9 : 0,
                          shadowRadius: f.online ? 6 : 0,
                        },
                      ]}
                    />
                  </View>
                  <View style={{ flex: 1, justifyContent: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <PlayerName userId={f.id} name={playerName} style={styles.friendName} numberOfLines={1} />
                      <View style={styles.friendBadge}>
                        <Text style={styles.friendBadgeText}>Arkadaş</Text>
                      </View>
                    </View>
                    <Text style={styles.friendStatus} numberOfLines={1}>
                      Seviye {f.level} · {f.rankTitle}
                    </Text>
                    <Text
                      style={[
                        styles.friendSubStatus,
                        f.online && { color: '#3FD08A', fontFamily: THEME.fonts.bold },
                      ]}
                      numberOfLines={1}
                    >
                      {f.online ? '● Çevrimiçi' : '○ Çevrimdışı'}
                      {f.inRoom && f.currentRoomCode ? ` · Oda #${f.currentRoomCode}` : ''} · Profili Gör →
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {f.inRoom && f.currentRoomCode && (
                      <Button3D
                        title="KATIL"
                        variant="mint"
                        onPress={() => {
                          sound.playSound('tap');
                          if (onJoinFriendRoom) onJoinFriendRoom(f.currentRoomCode!);
                        }}
                        style={{ minHeight: 38, paddingHorizontal: 12 }}
                        textStyle={{ fontSize: 12 }}
                      />
                    )}
                    <Button3D
                      title={challengeLoadingId === f.id ? '...' : '1v1'}
                      variant="gold"
                      disabled={challengeLoadingId === f.id}
                      onPress={() => handleSendChallenge(f)}
                      style={{ minHeight: 38, paddingHorizontal: 14 }}
                      textStyle={{ fontSize: 13 }}
                    />
                  </View>
                </TouchableOpacity>
                </Reanimated.View>
              );
            })
          )
        )}
        {/* Tab 2: Add Friend Form */}
        {activeTab === 'add' && (
          <View>
            <Reanimated.View entering={FadeInDown.springify().damping(18)} style={styles.addCard}>
              {/* Hero görsel */}
              <Image source={DISCOVERY_IMG.social} style={styles.addHeroImage} resizeMode="cover" />
              <GradientFill colors={['#1C0C3E00', '#1C0C3ECC', '#1C0C3E']} />
              <Reanimated.Text entering={ZoomIn.delay(80)} style={styles.addCardTitle}>ARKADAŞLIK İSTEĞİ GÖNDER</Reanimated.Text>
              <Text style={styles.addCardSub}>
                {addByUsername
                  ? 'Arkadaşının kullanıcı adını yaz.'
                  : 'Arkadaş kodunun TV- sonrasındaki kısmını yaz.'}{' '}
                Arkadaşın isteği kabul ettiğinde listende görünür.
              </Text>
              <View style={styles.inputWrap}>
                {!addByUsername && <Text style={styles.codeInputPrefix}>{FRIEND_CODE_PREFIX}</Text>}
                <TextInput
                  key={addByUsername ? 'username' : 'friend-code'}
                  testID={addByUsername ? 'input-friend-username' : 'input-friend-code'}
                  accessibilityLabel={addByUsername ? 'Arkadaşının kullanıcı adı' : 'Arkadaş kodu, TV- sonrasındaki bölüm'}
                  style={styles.textInput}
                  placeholder={addByUsername ? 'Örn: oyuncu_adi' : 'UB1AY94'}
                  placeholderTextColor="rgba(217, 205, 245, 0.45)"
                  value={addByUsername ? usernameInput : codeSuffix}
                  onChangeText={(t) => {
                    if (addByUsername) setUsernameInput(t);
                    else setCodeSuffix(normalizeFriendCodeSuffix(t));
                    setAddErrorMsg(null);
                    setAddSuccessMsg(null);
                  }}
                  autoCapitalize={addByUsername ? 'none' : 'characters'}
                  autoCorrect={false}
                />
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={addLoading}
                onPress={() => {
                  setAddByUsername((prev) => !prev);
                  setAddErrorMsg(null);
                  setAddSuccessMsg(null);
                }}
                style={styles.addMethodButton}
              >
                <Text style={styles.addMethodLabel}>
                  {addByUsername ? 'Arkadaş koduyla ekle' : 'Kullanıcı adıyla ekle'}
                </Text>
              </TouchableOpacity>
              {addErrorMsg && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}> {addErrorMsg}</Text>
                </View>
              )}
              {addSuccessMsg && (
                <View style={styles.successBox}>
                  <Text style={styles.successText}>{addSuccessMsg}</Text>
                </View>
              )}
              <Button3D
                title={signInRequired ? 'TEKRAR GİRİŞ YAP' : addLoading ? 'GÖNDERİLİYOR...' : 'ARKADAŞLIK İSTEĞİ GÖNDER'}
                variant="mint"
                disabled={addLoading}
                onPress={signInRequired ? onSignIn : handleAddFriend}
                style={{ marginTop: 14 }}
                textStyle={{ fontSize: 13 }}
              />
            </Reanimated.View>

            {sentRequests.length > 0 && (
              <View style={{ marginTop: 18 }}>
                <Text
                  style={{
                    color: '#FFC43D',
                    fontFamily: THEME.fonts.extraBold,
                    fontSize: 13,
                    marginBottom: 10,
                    letterSpacing: 0.6,
                  }}
                >
                   GÖNDERİLEN BEKLEYEN İSTEKLER ({sentRequests.length})
                </Text>
                {sentRequests.map((sr) => (
                  <View key={sr.id} style={styles.friendRow}>
                    <View style={styles.avatarWrap}>
                      <CharacterAvatar seed={sr.targetAvatar || sr.targetName} size={44} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.friendName}>{sr.targetName}</Text>
                      <Text style={[styles.friendSubStatus, { color: '#FFC43D' }]}>
                        Onay Bekliyor · Karşı taraf kabul ettiğinde eklenecek
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
        {/* Tab 3: Incoming Friend Requests & Duel Invitations */}
        {activeTab === 'requests' && (
          <View>
            {loading ? (
              <PageShimmer label="Arkadaşlık istekleri yükleniyor" rows={2} />
            ) : error && !data ? (
              <PageLoadError onRetry={() => void read(true).catch(() => {})} />
            ) : incomingRequests.length > 0 ? (
              incomingRequests.map((req, rIdx) => (
                <Reanimated.View
                  key={req.id}
                  entering={FadeInDown.delay(rIdx * 55).springify().damping(18)}
                  style={[styles.friendRow, { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <CharacterAvatar seed={req.senderAvatar || req.senderName || 'av2'} size={46} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.friendName}>{req.title}</Text>
                      <Text style={styles.friendStatus}>{req.sub}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button3D
                      title={respondingReqId === req.id ? '...' : '✓ KABUL ET'}
                      variant="mint"
                      disabled={respondingReqId === req.id}
                      onPress={() => handleRespondIncomingRequest(req, 'accept')}
                      style={{ flex: 1, minHeight: 40 }}
                      textStyle={{ fontSize: 13 }}
                    />
                    <Button3D
                      title="✕ REDDET"
                      variant="purple"
                      disabled={respondingReqId === req.id}
                      onPress={() => handleRespondIncomingRequest(req, 'decline')}
                      style={{ flex: 1, minHeight: 40 }}
                      textStyle={{ fontSize: 13 }}
                    />
                  </View>
                </Reanimated.View>
              ))
            ) : (
              <View style={styles.emptyStateBox}>
                <Text style={styles.emptyStateTitle}>Bekleyen İstek veya Davet Yok</Text>
                <Text style={styles.emptyStateSub}>
                  Gelen arkadaşlık istekleri ve 1v1 düello meydan okumaları hem burada hem de Bildirimler sayfasında anlık olarak listelenir.
                </Text>
                <Button3D
                  title="TÜM BİLDİRİMLERİ AÇ"
                  variant="mint"
                  onPress={() => {
                    sound.playSound('tap');
                    if (onNotifications) onNotifications();
                  }}
                  style={{ marginTop: 14, minWidth: 200 }}
                />
              </View>
            )}
          </View>
        )}
        </Animated.View>
      </ScrollView>
      {!isGuest && (
        <TavrikoBottomNav
          activeTab="friends"
          onSelectTab={(tab) => {
            if (tab === 'play') onBack();
            else if (onNavigateTab) onNavigateTab(tab);
          }}
        />
      )}
      {/* Interactive Player Profile Modal */}
      {privateProfileId && <UserProfileModal visible userId={privateProfileId} currentUserId={owner} apiBaseUrl={base}
        onClose={() => setPrivateProfileId(null)} />}
      <Modal
        visible={Boolean(inspectPlayer)}
        transparent
        animationType="fade"
        onRequestClose={() => setInspectPlayer(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.profileModalCard,
              (() => {
                const bgCosmetic = extractProfileCosmetics(inspectDetails || {}).background;
                return bgCosmetic
                  ? {
                      backgroundColor: bgCosmetic.visual.bgColor,
                      borderColor: bgCosmetic.visual.bgColor2 || 'rgba(255, 196, 61, 0.55)',
                    }
                  : null;
              })(),
            ]}
          >
            {/* Close button */}
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => {
                sound.playSound('tap');
                setInspectPlayer(null);
              }}
            >
              <Text style={styles.modalCloseText}>✕</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>OYUNCU PROFİLİ</Text>
            {inspectPlayer && (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ alignItems: 'center', paddingBottom: 10 }}
              >
                {(() => {
                  const cosmetics = extractProfileCosmetics(inspectDetails || {});
                  const frameDef = cosmetics.frame;
                  const bgDef = cosmetics.background;
                  const nameDef = cosmetics.nameEffect;
                  const frameId = frameDef?.id;
                  const nameEffectId = (inspectDetails as any)?.equippedNameEffect;
                  const animatedFrame = frameId ? ANIMATED_FRAME_COLORS[frameId] : null;
                  const animatedName = nameEffectId ? ANIMATED_NAME_COLORS[nameEffectId] : null;
                  return (
                    <>
                      <Reanimated.View entering={ZoomIn.springify().damping(16)} style={styles.inspectAvatarWrap}>
                        {frameId && frameFor(frameId) ? (
                          <FramedAvatar
                            frameId={frameId}
                            seed={inspectDetails?.avatarUrl || inspectPlayer.avatarUrl || inspectPlayer.name}
                            size={92}
                          />
                        ) : frameId && animatedFrame ? (
                          <AnimatedFrame
                            frameId={frameId}
                            seed={inspectDetails?.avatarUrl || inspectPlayer.avatarUrl || inspectPlayer.name}
                            size={92}
                          />
                        ) : (
                        <View
                          style={[
                            styles.inspectAvatarRing,
                            frameDef
                              ? {
                                  borderColor: frameDef.visual.ringColor,
                                  borderWidth: 3,
                                  shadowColor: frameDef.visual.ringColor2,
                                  shadowOpacity: 0.7,
                                  shadowRadius: 10,
                                  elevation: 6,
                                }
                              : { borderWidth: 0 },
                          ]}
                        >
                          <CharacterAvatar
                            seed={inspectDetails?.avatarUrl || inspectPlayer.avatarUrl || inspectPlayer.name}
                            size={76}
                          />
                        </View>
                        )}
                        <View
                          style={[
                            styles.inspectStatusBadge,
                            { backgroundColor: inspectPlayer.online ? '#123927' : '#2C234B', borderColor: inspectPlayer.online ? '#3FD08A' : '#736B92' },
                          ]}
                        >
                          <Text style={[styles.inspectStatusText, { color: inspectPlayer.online ? '#3FD08A' : '#D9CDF5' }]}>
                            {inspectPlayer.online ? '● ÇEVRİMİÇİ' : '○ ÇEVRİMDIŞI'}
                          </Text>
                        </View>
                      </Reanimated.View>
                      {/* Player Names — name effect support */}
                      {animatedName ? (
                        <AnimatedNameText
                          effectId={nameEffectId}
                          variant="hero"
                          style={[styles.inspectDisplayName]}
                          numberOfLines={1}
                        >
                          {inspectDetails?.displayName || inspectPlayer.displayName || inspectPlayer.name}
                        </AnimatedNameText>
                      ) : (
                      <Reanimated.Text
                        entering={FadeInDown.delay(60)}
                        style={[
                          styles.inspectDisplayName,
                          nameDef
                            ? {
                                color: nameDef.visual.nameColor,
                                textShadowColor: nameDef.visual.nameColor2 || nameDef.visual.nameColor,
                                textShadowRadius: 6,
                                textShadowOffset: { width: 0, height: 0 },
                              }
                            : null,
                        ]}
                        numberOfLines={1}
                      >
                        {inspectDetails?.displayName || inspectPlayer.displayName || inspectPlayer.name}
                      </Reanimated.Text>
                      )}
                <Reanimated.Text entering={FadeInDown.delay(90)} style={styles.inspectUsername}>
                  @{inspectDetails?.username || inspectPlayer.username || 'oyuncu'}
                  {inspectDetails?.countryName ? ` · ${inspectDetails.countryName}` : ' · Türkiye'}
                </Reanimated.Text>
                {/* Level & Rank Pill */}
                <View style={styles.inspectLevelPill}>
                  <Text style={styles.inspectLevelText}>
                    Seviye {inspectDetails?.level || inspectPlayer.level} · {inspectDetails?.rankTitle || inspectPlayer.rankTitle}
                  </Text>
                </View>
                {/* XP Progress */}
                {(() => {
                  const xp = inspectDetails?.xp ?? inspectPlayer.xp ?? 0;
                  const prog = calculateLevelFromXp(xp);
                  return (
                    <View style={styles.inspectXpBox}>
                      <View style={styles.inspectXpHeader}>
                        <Text style={styles.inspectXpLabel}>SEVİYE İLERLEMESİ</Text>
                        <Text style={styles.inspectXpValue}>
                          {prog.currentLevelXp} / {prog.nextLevelXpRequired} XP (%{prog.progressPct})
                        </Text>
                      </View>
                      <View style={styles.inspectXpTrack}>
                        <View style={[styles.inspectXpBar, { width: `${prog.progressPct}%` }]} />
                      </View>
                    </View>
                  );
                })()}
                {/* Sanitized & Accurate Stats Grid */}
                {(() => {
                  const rawMatches = Math.max(
                    0,
                    Number(inspectDetails?.stats?.totalMatches ?? inspectPlayer.totalMatches ?? 0)
                  );
                  const rawWins = Math.max(
                    0,
                    Number(inspectDetails?.stats?.wins ?? inspectPlayer.wins ?? 0)
                  );
                  const safeWins = Math.min(rawMatches, rawWins);
                  const rawTotalAns = Math.max(
                    0,
                    Number(inspectDetails?.stats?.totalAnswers ?? rawMatches * 5)
                  );
                  const safeTotalAnswers =
                    rawMatches === 0
                      ? 0
                      : Math.min(Math.max(rawMatches * 5, rawTotalAns), rawMatches * 10);
                  const rawCorrect = Math.max(
                    0,
                    Number(inspectDetails?.stats?.correctAnswers ?? inspectPlayer.correctAnswers ?? 0)
                  );
                  const safeCorrect =
                    rawMatches === 0 ? 0 : Math.min(safeTotalAnswers, rawCorrect);
                  const accuracyPct =
                    safeTotalAnswers > 0
                      ? Math.min(100, Math.round((safeCorrect / safeTotalAnswers) * 100))
                      : 0;
                  const rawBestStreak = Math.max(
                    0,
                    Number(inspectDetails?.stats?.bestStreak ?? inspectPlayer.bestStreak ?? 0)
                  );
                  const safeStreak = Math.min(safeCorrect, rawBestStreak);

                  return (
                    <View style={styles.inspectStatsGrid}>
                      <View style={styles.inspectStatCard}>
                        <Text style={styles.inspectStatVal}>{rawMatches}</Text>
                        <Text style={styles.inspectStatLbl}>Toplam Maç</Text>
                      </View>
                      <View style={styles.inspectStatCard}>
                        <Text style={[styles.inspectStatVal, { color: '#3FD08A' }]}>{safeWins}</Text>
                        <Text style={styles.inspectStatLbl}>Galibiyet</Text>
                      </View>
                      <View style={styles.inspectStatCard}>
                        <Text style={[styles.inspectStatVal, { color: '#FFC43D' }]}>
                          {safeCorrect}/{safeTotalAnswers}
                        </Text>
                        <Text style={styles.inspectStatLbl}>Doğru (%{accuracyPct})</Text>
                      </View>
                      <View style={styles.inspectStatCard}>
                        <Text style={[styles.inspectStatVal, { color: '#38BDF8' }]}>
                          {safeStreak}x
                        </Text>
                        <Text style={styles.inspectStatLbl}>En İyi Seri</Text>
                      </View>
                    </View>
                  );
                })()}
                {/* Action buttons */}
                <View style={{ width: '100%', gap: 10, marginTop: 14 }}>
                  <Button3D
                    title="1V1 DÜELLOYA DAVET ET"
                    variant="gold"
                    onPress={() => {
                      const target = inspectPlayer;
                      setInspectPlayer(null);
                      handleSendChallenge(target);
                    }}
                    style={{ width: '100%' }}
                    textStyle={{ fontSize: 13 }}
                  />
                  {!inspectPlayer.isFriend ? (
                    <Button3D
                      title="+ ARKADAŞ OLARAK EKLE"
                      variant="mint"
                      onPress={() => {
                        setAddByUsername(true);
                        setUsernameInput(inspectPlayer.username || '');
                        switchTabSmooth('add');
                        setInspectPlayer(null);
                      }}
                      style={{ width: '100%' }}
                      textStyle={{ fontSize: 13 }}
                    />
                  ) : confirmRemoveId === inspectPlayer.id ? (
                    <View style={styles.removeConfirmBox}>
                      <Text style={styles.removeConfirmText}>
                        {inspectPlayer.displayName || inspectPlayer.name} arkadaş listenden çıkarılsın mı?
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                        <Button3D
                          title={removingFriend ? 'ÇIKARILIYOR...' : 'EVET, ÇIKAR'}
                          variant="red"
                          disabled={removingFriend}
                          onPress={() => handleRemoveFriend(inspectPlayer)}
                          style={{ flex: 1, minHeight: 38 }}
                          textStyle={{ fontSize: 12 }}
                        />
                        <Button3D
                          title="VAZGEÇ"
                          variant="purple"
                          disabled={removingFriend}
                          onPress={() => setConfirmRemoveId(null)}
                          style={{ flex: 1, minHeight: 38 }}
                          textStyle={{ fontSize: 12 }}
                        />
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.removeFriendOutlineBtn}
                      activeOpacity={0.82}
                      onPress={() => {
                        sound.playSound('tap');
                        setConfirmRemoveId(inspectPlayer.id);
                      }}
                    >
                      <Text style={styles.removeFriendOutlineText}>Arkadaşlıktan Çıkar</Text>
                    </TouchableOpacity>
                  )}
                </View>
                    </>
                  );
                })()}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </TavrikoScreen>
  );
};
const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: Platform.OS === 'web' ? 12 : 110,
  },
  title: {
    fontFamily: THEME.fonts.display,
    fontSize: 28,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  codeCard: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    borderRadius: THEME.radius.lg,
    backgroundColor: 'rgba(28, 12, 62, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.4)',
  },
  codeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  codeHeaderLabel: {
    color: '#D9CDF5',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 0.8,
  },
  codeValueText: {
    fontFamily: THEME.fonts.display,
    fontSize: 20,
    color: '#FFC43D',
    letterSpacing: 1.5,
    marginTop: 2,
  },
  codeActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  removeFriendOutlineBtn: {
    width: '100%',
    paddingVertical: 11,
    borderRadius: THEME.radius.md,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 92, 119, 0.5)',
    backgroundColor: 'rgba(255, 92, 119, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeFriendOutlineText: {
    color: '#FF8598',
    fontSize: 12.5,
    fontFamily: THEME.fonts.extraBold,
  },
  removeConfirmBox: {
    width: '100%',
    padding: 12,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255, 92, 119, 0.12)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 92, 119, 0.55)',
  },
  removeConfirmText: {
    color: '#FFD1DA',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    textAlign: 'center',
  },
  challengeNoticeCard: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(255, 196, 61, 0.15)',
    borderWidth: 1,
    borderColor: '#FFC43D',
    borderRadius: THEME.radius.md,
    marginBottom: 14,
  },
  challengeNoticeText: {
    color: '#FFC43D',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
    textAlign: 'center',
    lineHeight: 16,
  },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabPillActive: {
    backgroundColor: '#6B3CFF',
  },
  tabText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
  },
  friendRow: {
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: THEME.radius.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  avatarWrap: {
    position: 'relative',
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#241050',
    position: 'absolute',
    right: -1,
    bottom: -1,
  },
  friendName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.extraBold,
  },
  friendStatus: {
    color: '#D9CDF5',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
    marginTop: 2,
  },
  emptyStateBox: {
    padding: 24,
    borderRadius: THEME.radius.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    marginTop: 10,
  },
  emptyStateTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: THEME.fonts.extraBold,
    marginBottom: 6,
  },
  emptyStateSub: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    textAlign: 'center',
    lineHeight: 18,
  },
  addCard: {
    padding: 18,
    borderRadius: THEME.radius.xl,
    backgroundColor: 'rgba(28, 12, 62, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(107, 60, 255, 0.55)',
    position: 'relative',
    overflow: 'hidden',
  },
  addHeroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: 110,
    opacity: 0.4,
  },
  addCardTitle: {
    color: '#FFC43D',
    fontSize: 16,
    fontFamily: THEME.fonts.display,
    marginBottom: 4,
    textAlign: 'center',
  },
  addCardSub: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 16,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8, 3, 20, 0.75)',
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.lines.strong,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: THEME.fonts.extraBold,
  },
  codeInputPrefix: {
    color: '#FFC43D',
    fontSize: 15,
    fontFamily: THEME.fonts.extraBold,
  },
  addMethodButton: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  addMethodLabel: {
    color: '#D9CDF5',
    fontSize: 12,
    fontFamily: THEME.fonts.extraBold,
    textDecorationLine: 'underline',
  },
  errorBox: {
    backgroundColor: 'rgba(255, 92, 119, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 92, 119, 0.45)',
    borderRadius: THEME.radius.md,
    padding: 10,
    marginTop: 12,
  },
  errorText: {
    color: '#FF8598',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    textAlign: 'center',
  },
  successBox: {
    backgroundColor: 'rgba(90, 219, 181, 0.16)',
    borderWidth: 1,
    borderColor: '#5ADBB5',
    borderRadius: THEME.radius.md,
    padding: 10,
    marginTop: 12,
  },
  successText: {
    color: '#5ADBB5',
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    textAlign: 'center',
  },
  friendBadge: {
    backgroundColor: 'rgba(255, 196, 61, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.55)',
  },
  friendBadgeText: {
    color: '#FFC43D',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
  },
  friendSubStatus: {
    color: '#84D8FF',
    fontSize: 10,
    fontFamily: THEME.fonts.bold,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 3, 20, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  profileModalCard: {
    // Masaüstünde telefon çerçevesiyle (480px) aynı genişlikte kalır — taşmaz
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    maxHeight: '90%',
    backgroundColor: '#1E0E45',
    borderRadius: THEME.radius.xxl,
    borderWidth: 2,
    borderColor: 'rgba(255, 196, 61, 0.55)',
    padding: 20,
    position: 'relative',
  },
  modalCloseBtn: {
    position: 'absolute',
    right: 16,
    top: 16,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: THEME.fonts.bold,
  },
  modalTitle: {
    fontFamily: THEME.fonts.display,
    fontSize: 20,
    color: '#FFC43D',
    textAlign: 'center',
    marginBottom: 14,
    letterSpacing: 1.5,
  },
  inspectAvatarWrap: {
    position: 'relative',
    marginBottom: 8,
  },
  inspectAvatarRing: {
    borderRadius: 40,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inspectStatusBadge: {
    position: 'absolute',
    bottom: -4,
    alignSelf: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: '#1E0E45',
  },
  inspectStatusText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontFamily: THEME.fonts.extraBold,
  },
  inspectDisplayName: {
    fontFamily: THEME.fonts.display,
    fontSize: 22,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 8,
  },
  inspectUsername: {
    fontSize: 12,
    color: '#D9CDF5',
    fontFamily: THEME.fonts.bold,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 10,
  },
  inspectLevelPill: {
    backgroundColor: 'rgba(107, 60, 255, 0.35)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 196, 61, 0.4)',
    marginBottom: 12,
  },
  inspectLevelText: {
    color: '#FFC43D',
    fontSize: 13,
    fontFamily: THEME.fonts.extraBold,
  },
  inspectXpBox: {
    width: '100%',
    backgroundColor: 'rgba(8, 3, 20, 0.65)',
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
    marginBottom: 14,
  },
  inspectXpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  inspectXpLabel: {
    color: '#A992E2',
    fontSize: 10,
    fontFamily: THEME.fonts.extraBold,
    letterSpacing: 0.8,
  },
  inspectXpValue: {
    color: '#FFFFFF',
    fontSize: 11,
    fontFamily: THEME.fonts.extraBold,
  },
  inspectXpTrack: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  inspectXpBar: {
    height: '100%',
    backgroundColor: '#FFC43D',
    borderRadius: 4,
  },
  inspectStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
    marginBottom: 6,
  },
  inspectStatCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: THEME.radius.md,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.lines.hairline,
  },
  inspectStatVal: {
    fontFamily: THEME.fonts.display,
    fontSize: 18,
    color: '#FFFFFF',
  },
  inspectStatLbl: {
    color: '#D9CDF5',
    fontSize: 11,
    fontFamily: THEME.fonts.bold,
    marginTop: 2,
  },
});
