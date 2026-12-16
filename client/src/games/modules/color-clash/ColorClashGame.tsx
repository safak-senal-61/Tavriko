import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { booleanSetting, numberSetting } from '../../miniGameSettings';
import { useGameFx } from '../../useGameFx';
import { COLORS, GAME_SECONDS, MAX_LIVES, makeQuestion, pointsFor } from './logic';

const ACCENT = '#5CC8A8';
const BG = '#0B1613';

const ColorClashGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics, settings }) => {
  const insets = useSafeAreaInsets();
  const duration = numberSetting(settings, 'durationSec', GAME_SECONDS);
  const maxLives = numberSetting(settings, 'maxLives', MAX_LIVES);
  const congruentChance = numberSetting(settings, 'congruentPercent', 20) / 100;
  const streakBonus = booleanSetting(settings, 'streakBonus', true);
  const { pop, wobble, playSfx, animatedStyle } = useGameFx();
  const [left, setLeft] = useState(duration);
  const [lives, setLives] = useState(maxLives);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [question, setQuestion] = useState(() => makeQuestion(Math.random, congruentChance));
  const [done, setDone] = useState(false);
  const reported = useRef(false);

  useEffect(() => {
    if (done) return;
    if (left <= 0 || lives <= 0) { setDone(true); return; }
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, lives, done]);

  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    playSfx('victory');
    reportResult({ score, summary: `${correct} doğru` });
  }, [done, score, correct, reportResult, playSfx]);

  const choose = useCallback((id: string) => {
    if (done) return;
    if (id === question.ink.id) {
      setScore(s => s + pointsFor(streak, streakBonus));
      setCorrect(c => c + 1);
      setStreak(s => s + 1);
      haptics('light');
      pop();
    } else {
      setLives(l => l - 1);
      setStreak(0);
      haptics('warning');
      wobble();
    }
    setQuestion(makeQuestion(Math.random, congruentChance));
  }, [done, question, streak, haptics, pop, wobble, streakBonus, congruentChance]);

  const restart = () => {
    reported.current = false;
    setLeft(duration); setLives(maxLives); setScore(0); setCorrect(0); setStreak(0);
    setQuestion(makeQuestion(Math.random, congruentChance)); setDone(false);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="color-clash">
      <View style={styles.top}>
        <Pressable onPress={onExit} style={styles.exit} accessibilityRole="button" testID="cc-exit"><Text style={styles.exitText}>Çık</Text></Pressable>
        <View style={styles.stat}><Text style={styles.statLabel}>SÜRE</Text><Text style={styles.statValue}>{left}</Text></View>
        <View style={styles.stat}><Text style={styles.statLabel}>CAN</Text><Text style={styles.statValue}>{Math.max(0, lives)}</Text></View>
        <View style={styles.stat}><Text style={styles.statLabel}>PUAN</Text><Text style={styles.statValue}>{score}</Text></View>
      </View>
      {!done ? (
        <View style={styles.body}>
          <View style={styles.track}><View style={[styles.fill, { width: `${(left / duration) * 100}%` }]} /></View>
          <Text style={styles.prompt}>Yazının rengini seç, ne yazdığına bakma</Text>
          <Animated.View style={[styles.card, animatedStyle]}>
            <Text style={[styles.word, { color: question.ink.hex }]} testID="cc-word" accessibilityLabel={`Yazı ${question.word.name}`}>{question.word.name}</Text>
          </Animated.View>
          <View style={styles.options}>
            {COLORS.map(c => (
              <Pressable key={c.id} testID={`cc-opt-${c.id}`} onPress={() => choose(c.id)} style={({ pressed }) => [styles.option, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={c.name}>
                <View style={[styles.swatch, { backgroundColor: c.hex }]} />
                <Text style={styles.optionText}>{c.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.body} testID="cc-over">
          <Text style={styles.overTitle}>{lives <= 0 ? 'CANLAR BİTTİ' : 'SÜRE DOLDU'}</Text>
          <Text style={styles.overScore}>{score}</Text>
          <Text style={styles.overSub}>{correct} doğru cevap</Text>
          <Pressable onPress={restart} style={styles.primary} accessibilityRole="button" testID="cc-restart"><Text style={styles.primaryText}>TEKRAR OYNA</Text></Pressable>
          <Pressable onPress={onExit} style={styles.secondary} accessibilityRole="button"><Text style={styles.secondaryText}>Oyun Merkezi</Text></Pressable>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exit: { minWidth: 56, minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(92,200,168,0.4)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  exitText: { color: '#CDEFE4', fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  stat: { alignItems: 'center', minWidth: 52 },
  statLabel: { color: '#6E9C90', fontFamily: 'Nunito_700Bold', fontSize: 10, letterSpacing: 1 },
  statValue: { color: '#FFF', fontFamily: 'Nunito_900Black', fontSize: 22 },
  body: { flex: 1, justifyContent: 'center', gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  fill: { height: 6, backgroundColor: ACCENT },
  prompt: { color: '#9CC7BB', fontFamily: 'Nunito_700Bold', fontSize: 14, textAlign: 'center' },
  card: { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(92,200,168,0.3)', backgroundColor: '#10201C', paddingVertical: 44, alignItems: 'center' },
  word: { fontFamily: 'Nunito_900Black', fontSize: 56 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: { flexBasis: '47%', flexGrow: 1, minHeight: 64, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: '#12211D', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  swatch: { width: 20, height: 20, borderRadius: 10 },
  optionText: { color: '#E6F5F0', fontFamily: 'Nunito_800ExtraBold', fontSize: 17 },
  overTitle: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', letterSpacing: 2, textAlign: 'center' },
  overScore: { color: '#FFF', fontFamily: 'Nunito_900Black', fontSize: 72, textAlign: 'center' },
  overSub: { color: '#9CC7BB', fontFamily: 'Nunito_600SemiBold', textAlign: 'center', marginBottom: 12 },
  primary: { minHeight: 52, borderRadius: 8, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#04231A', fontFamily: 'Nunito_900Black', fontSize: 15, letterSpacing: 1 },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#CDEFE4', fontFamily: 'Nunito_700Bold', fontSize: 14 },
});

export default ColorClashGame;
