import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { CARTOON, CartoonBar, CartoonButton, CartoonIcon, CartoonIconButton, CartoonPanel } from '../../CartoonUi';
import { ICON_BACK, ICON_COIN, ICON_HOME, ICON_STAR } from '../../cartoonIcons';
import { LOGO_ATTRIBUTION, LOGO_ENTRIES, logoUri } from './logoData';
import { buildRounds, ROUND_SECONDS, ROUNDS, roundScore } from './logic';

const BG = '#7B2D3A';

const LogoQuizGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics }) => {
  const insets = useSafeAreaInsets();
  const [rounds, setRounds] = useState(() => buildRounds(LOGO_ENTRIES, ROUNDS));
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [left, setLeft] = useState(ROUND_SECONDS);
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
    setLeft(ROUND_SECONDS);
    setImgFailed(false);
  }, [index, rounds.length, reportResult]);

  const answer = useCallback((name: string | null) => {
    if (picked !== null || done) return;
    const ok = name === q.entry.name;
    const gained = roundScore(ok, left);
    haptics(ok ? 'success' : 'warning');
    setPicked(name ?? '');
    const ns = score + gained;
    const nc = correctCount + (ok ? 1 : 0);
    setScore(ns);
    setCorrectCount(nc);
    setTimeout(() => advance(ns, nc), 900);
  }, [picked, done, q, left, score, correctCount, haptics, advance]);

  useEffect(() => {
    if (picked !== null || done) return;
    if (left <= 0) { answer(null); return; }
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, picked, done, answer]);

  const restart = () => {
    reported.current = false;
    setRounds(buildRounds(LOGO_ENTRIES, ROUNDS));
    setIndex(0); setScore(0); setCorrectCount(0); setPicked(null); setLeft(ROUND_SECONDS); setImgFailed(false); setDone(false);
  };

  const uri = useMemo(() => logoUri(q.entry.symbol), [q]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="logo-quiz">
      <View style={styles.top}>
        <CartoonIconButton icon={ICON_BACK} label="Çık" onPress={onExit} testID="logo-exit" />
        <Text style={styles.round} accessibilityLabel={`Soru ${Math.min(index + 1, rounds.length)} / ${rounds.length}`}>{Math.min(index + 1, rounds.length)}/{rounds.length}</Text>
        <View style={styles.stat}><CartoonIcon icon={ICON_STAR} size={30} /><Text style={styles.statValue} accessibilityLabel={`Puan ${score}`}>{score}</Text></View>
      </View>

      {!done ? (
        <View style={styles.body}>
          <View style={styles.timerWrap}><CartoonBar ratio={left / ROUND_SECONDS} fillColor={CARTOON.yellow} /></View>
          <Text style={styles.prompt}>Bu hangi markanın logosu?</Text>
          <CartoonPanel style={styles.logoTile}>
            {imgFailed
              ? <Text style={styles.failText}>Logo yüklenemedi</Text>
              : <Image source={{ uri }} style={styles.logo} resizeMode="contain" onError={() => setImgFailed(true)} accessibilityLabel="Marka logosu" />}
          </CartoonPanel>
          <View style={styles.options}>
            {q.options.map(o => {
              const isRight = picked !== null && o === q.entry.name;
              const isWrong = picked !== null && o === picked && o !== q.entry.name;
              return (
                <CartoonButton key={o} label={o} testID={`logo-opt-${o}`} disabled={picked !== null} onPress={() => answer(o)}
                  tone={isRight ? 'green' : isWrong ? 'pink' : 'blue'} textStyle={styles.optionText} />
              );
            })}
          </View>
          {imgFailed && picked === null && <Pressable onPress={() => answer(null)} style={styles.skip}><Text style={styles.skipText}>Soruyu atla</Text></Pressable>}
        </View>
      ) : (
        <View style={styles.body} testID="logo-over">
          <CartoonPanel style={styles.overPanel}>
            <Text style={styles.overTitle}>OYUN BİTTİ</Text>
            <View style={styles.overRow}><CartoonIcon icon={ICON_COIN} size={44} /><Text style={styles.overScore}>{score}</Text></View>
            <Text style={styles.overSub}>{correctCount}/{rounds.length} doğru</Text>
          </CartoonPanel>
          <CartoonButton label="TEKRAR OYNA" onPress={restart} testID="logo-restart" style={styles.fullBtn} />
          <CartoonIconButton icon={ICON_HOME} label="Oyun Merkezi" onPress={onExit} testID="logo-home" />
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
  round: { color: CARTOON.cream, fontFamily: 'Nunito_900Black', fontSize: 20 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 72, justifyContent: 'center' },
  statValue: { color: CARTOON.cream, fontFamily: 'Nunito_900Black', fontSize: 22 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: 440, alignSelf: 'center', gap: 0 },
  timerWrap: { width: '100%', marginBottom: 16 },
  prompt: { color: CARTOON.cream, fontFamily: 'Nunito_900Black', fontSize: 18, marginBottom: 14, textAlign: 'center' },
  logoTile: { width: 200, height: 200, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 20 },
  logo: { width: 180, height: 180 },
  failText: { color: '#555', fontFamily: 'Nunito_700Bold', fontSize: 14 },
  options: { width: '100%', gap: 10 },
  optionText: { fontSize: 17 },
  skip: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  skipText: { color: CARTOON.yellow, fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  overPanel: { alignSelf: 'stretch', paddingVertical: 28, alignItems: 'center', gap: 6, marginBottom: 16 },
  overTitle: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', fontSize: 15, letterSpacing: 2 },
  overRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  overScore: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', fontSize: 64 },
  overSub: { color: CARTOON.ink, fontFamily: 'Nunito_800ExtraBold', fontSize: 16 },
  fullBtn: { alignSelf: 'stretch', marginBottom: 8 },
  attr: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  attrText: { color: '#F3D9DE', fontFamily: 'Nunito_700Bold', fontSize: 13, textDecorationLine: 'underline' },
});

export default LogoQuizGame;
