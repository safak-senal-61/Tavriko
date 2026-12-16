import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { booleanSetting, numberSetting } from '../../miniGameSettings';
import { LOGO_ATTRIBUTION, LOGO_ENTRIES, logoUri } from './logoData';
import { buildRounds, ROUND_SECONDS, ROUNDS, roundScore } from './logic';

const ACCENT = '#FF8A4C';
const BG = '#1A110C';
const INK = '#FFD9C2';

const LogoQuizGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics, settings }) => {
  const insets = useSafeAreaInsets();
  const questionCount = numberSetting(settings, 'rounds', ROUNDS);
  const seconds = numberSetting(settings, 'seconds', ROUND_SECONDS);
  const speedBonus = booleanSetting(settings, 'speedBonus', true);
  const [rounds, setRounds] = useState(() => buildRounds(LOGO_ENTRIES, questionCount));
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [left, setLeft] = useState(seconds);
  const [imgFailed, setImgFailed] = useState(false);
  const [done, setDone] = useState(false);
  const reported = useRef(false);
  const q = rounds[index];

  const advance = useCallback((nextScore: number, nextCorrect: number) => {
    if (index + 1 >= rounds.length) {
      setDone(true);
      if (!reported.current) {
        reported.current = true;
        reportResult({ score: nextScore, summary: `${nextCorrect}/${rounds.length} doğru` });
      }
      return;
    }
    setIndex(i => i + 1);
    setPicked(null);
    setLeft(seconds);
    setImgFailed(false);
  }, [index, rounds.length, reportResult]);

  const answer = useCallback((name: string | null) => {
    if (picked !== null || done) return;
    const ok = name === q.entry.name;
    const gained = roundScore(ok, left, seconds, speedBonus);
    haptics(ok ? 'success' : 'warning');
    setPicked(name ?? '');
    const ns = score + gained;
    const nc = correctCount + (ok ? 1 : 0);
    setScore(ns);
    setCorrectCount(nc);
    setTimeout(() => advance(ns, nc), 900);
  }, [picked, done, q, left, score, correctCount, haptics, advance, seconds, speedBonus]);

  useEffect(() => {
    if (picked !== null || done) return;
    if (left <= 0) { answer(null); return; }
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, picked, done, answer]);

  const restart = () => {
    reported.current = false;
    setRounds(buildRounds(LOGO_ENTRIES, questionCount));
    setIndex(0); setScore(0); setCorrectCount(0); setPicked(null); setLeft(seconds); setImgFailed(false); setDone(false);
  };

  const uri = useMemo(() => logoUri(q.entry.symbol), [q]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="logo-quiz">
      <View style={styles.top}>
        <Pressable onPress={onExit} style={styles.exit} accessibilityRole="button" testID="logo-exit"><Text style={styles.exitText}>Çık</Text></Pressable>
        <View style={styles.stat}><Text style={styles.statLabel}>SORU</Text><Text style={styles.statValue}>{Math.min(index + 1, rounds.length)}/{rounds.length}</Text></View>
        <View style={styles.stat}><Text style={styles.statLabel}>PUAN</Text><Text style={styles.statValue}>{score}</Text></View>
      </View>

      {!done ? (
        <View style={styles.body}>
          <View style={styles.timerTrack}><View style={[styles.timerFill, { width: `${(left / seconds) * 100}%` }]} /></View>
          <Text style={styles.prompt}>Bu hangi markanın logosu?</Text>
          <View style={styles.logoTile}>
            {imgFailed
              ? <Text style={styles.failText}>Logo yüklenemedi</Text>
              : <Image source={{ uri }} style={styles.logo} resizeMode="contain" onError={() => setImgFailed(true)} accessibilityLabel="Marka logosu" />}
          </View>
          <View style={styles.options}>
            {q.options.map(o => {
              const isRight = picked !== null && o === q.entry.name;
              const isWrong = picked !== null && o === picked && o !== q.entry.name;
              return (
                <Pressable key={o} testID={`logo-opt-${o}`} disabled={picked !== null} onPress={() => answer(o)}
                  style={[styles.option, isRight && styles.optionRight, isWrong && styles.optionWrong]} accessibilityRole="button">
                  <Text style={[styles.optionText, isRight && { color: '#10240E' }]} numberOfLines={1}>{o}</Text>
                </Pressable>
              );
            })}
          </View>
          {imgFailed && picked === null && <Pressable onPress={() => answer(null)} style={styles.skip}><Text style={styles.skipText}>Soruyu atla</Text></Pressable>}
        </View>
      ) : (
        <View style={styles.body} testID="logo-over">
          <Text style={styles.overTitle}>OYUN BİTTİ</Text>
          <Text style={styles.overScore}>{score}</Text>
          <Text style={styles.overSub}>{correctCount}/{rounds.length} doğru</Text>
          <Pressable onPress={restart} style={styles.primary} accessibilityRole="button" testID="logo-restart"><Text style={styles.primaryText}>TEKRAR OYNA</Text></Pressable>
          <Pressable onPress={onExit} style={styles.secondary} accessibilityRole="button"><Text style={styles.secondaryText}>Oyun Merkezi</Text></Pressable>
        </View>
      )}

      <Pressable onPress={() => { void Linking.openURL(LOGO_ATTRIBUTION.url); }} style={styles.attr} accessibilityRole="link" testID="logo-attribution">
        <Text style={styles.attrText}>{LOGO_ATTRIBUTION.label}</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exit: { minWidth: 56, minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,138,76,0.4)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  exitText: { color: INK, fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  stat: { alignItems: 'center', minWidth: 64 },
  statLabel: { color: '#A97C62', fontFamily: 'Nunito_800ExtraBold', fontSize: 10, letterSpacing: 1.5 },
  statValue: { color: INK, fontFamily: 'Nunito_900Black', fontSize: 20 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: 440, alignSelf: 'center' },
  timerTrack: { width: '100%', height: 4, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 2, marginBottom: 18 },
  timerFill: { height: 4, backgroundColor: ACCENT, borderRadius: 2 },
  prompt: { color: INK, fontFamily: 'Nunito_800ExtraBold', fontSize: 18, marginBottom: 14, textAlign: 'center' },
  logoTile: { width: 190, height: 190, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 22 },
  logo: { width: 190, height: 190 },
  failText: { color: '#555', fontFamily: 'Nunito_700Bold', fontSize: 14 },
  options: { width: '100%', gap: 10 },
  option: { minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,138,76,0.35)', backgroundColor: '#241710', justifyContent: 'center', paddingHorizontal: 16 },
  optionRight: { backgroundColor: '#7FD66B', borderColor: '#7FD66B' },
  optionWrong: { backgroundColor: 'rgba(232,102,79,0.35)', borderColor: '#E8664F' },
  optionText: { color: INK, fontFamily: 'Nunito_800ExtraBold', fontSize: 16 },
  skip: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  skipText: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  overTitle: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 14, letterSpacing: 2 },
  overScore: { color: INK, fontFamily: 'Nunito_900Black', fontSize: 64 },
  overSub: { color: '#A97C62', fontFamily: 'Nunito_700Bold', fontSize: 16, marginBottom: 24 },
  primary: { minHeight: 52, alignSelf: 'stretch', borderRadius: 8, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#2A1100', fontFamily: 'Nunito_900Black', fontSize: 15, letterSpacing: 1 },
  secondary: { minHeight: 48, justifyContent: 'center', marginTop: 8 },
  secondaryText: { color: INK, fontFamily: 'Nunito_700Bold', fontSize: 14 },
  attr: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  attrText: { color: '#C9A892', fontFamily: 'Nunito_700Bold', fontSize: 13, textDecorationLine: 'underline' },
});

export default LogoQuizGame;
