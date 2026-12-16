import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { booleanSetting, numberSetting } from '../../miniGameSettings';
import { useGameFx } from '../../useGameFx';
import { GAME_SECONDS, levelForCorrect, makeQuestion, pointsFor } from './logic';

const ACCENT = '#F2B84B';
const BG = '#17130A';

const QuickMathGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics, settings }) => {
  const insets = useSafeAreaInsets();
  const duration = numberSetting(settings, 'durationSec', GAME_SECONDS);
  const startingLevel = numberSetting(settings, 'startingLevel', 1);
  const streakBonus = booleanSetting(settings, 'streakBonus', true);
  const { pop, wobble, playSfx, animatedStyle } = useGameFx();
  const [left, setLeft] = useState(duration);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [question, setQuestion] = useState(() => makeQuestion(startingLevel));
  const [done, setDone] = useState(false);
  const reported = useRef(false);

  useEffect(() => {
    if (done) return;
    if (left <= 0) { setDone(true); return; }
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, done]);

  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    playSfx('victory');
    reportResult({ score, summary: `${correct} doğru, en iyi seri ${best}` });
  }, [done, score, correct, best, reportResult, playSfx]);

  const choose = useCallback((value: number) => {
    if (done) return;
    if (value === question.answer) {
      const nextStreak = streak + 1;
      const nextCorrect = correct + 1;
      setScore(s => s + pointsFor(streak, streakBonus));
      setCorrect(nextCorrect);
      setStreak(nextStreak);
      setBest(b => Math.max(b, nextStreak));
      haptics('light');
      pop();
      setQuestion(makeQuestion(levelForCorrect(nextCorrect, startingLevel)));
    } else {
      setWrong(w => w + 1);
      setStreak(0);
      haptics('warning');
      wobble();
      setQuestion(makeQuestion(levelForCorrect(correct, startingLevel)));
    }
  }, [done, question, streak, correct, haptics, pop, wobble, streakBonus, startingLevel]);

  const restart = () => {
    reported.current = false;
    setLeft(duration); setScore(0); setCorrect(0); setWrong(0); setStreak(0); setBest(0);
    setQuestion(makeQuestion(startingLevel)); setDone(false);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="quick-math">
      <View style={styles.top}>
        <Pressable onPress={onExit} style={styles.exit} accessibilityRole="button" testID="qm-exit"><Text style={styles.exitText}>Çık</Text></Pressable>
        <View style={styles.stat}><Text style={styles.statLabel}>SÜRE</Text><Text style={styles.statValue}>{left}</Text></View>
        <View style={styles.stat}><Text style={styles.statLabel}>PUAN</Text><Text style={styles.statValue}>{score}</Text></View>
      </View>
      {!done ? (
        <View style={styles.body}>
          <View style={styles.track}><View style={[styles.fill, { width: `${(left / duration) * 100}%` }]} /></View>
          <Text style={styles.streak}>{streak >= 2 ? `${streak} seri` : ' '}</Text>
          <Animated.View style={[styles.card, animatedStyle]}>
            <Text style={styles.expr} testID="qm-expression" accessibilityLabel={`İşlem ${question.text}`}>{question.text}</Text>
          </Animated.View>
          <View style={styles.options}>
            {question.options.map(o => (
              <Pressable key={o} testID={`qm-opt-${o}`} onPress={() => choose(o)} style={({ pressed }) => [styles.option, pressed && styles.optionPressed]} accessibilityRole="button">
                <Text style={styles.optionText}>{o}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.body} testID="qm-over">
          <Text style={styles.overTitle}>SÜRE DOLDU</Text>
          <Text style={styles.overScore}>{score}</Text>
          <Text style={styles.overSub}>{correct} doğru · {wrong} yanlış · en iyi seri {best}</Text>
          <Pressable onPress={restart} style={styles.primary} accessibilityRole="button" testID="qm-restart"><Text style={styles.primaryText}>TEKRAR OYNA</Text></Pressable>
          <Pressable onPress={onExit} style={styles.secondary} accessibilityRole="button"><Text style={styles.secondaryText}>Oyun Merkezi</Text></Pressable>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exit: { minWidth: 56, minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(242,184,75,0.4)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  exitText: { color: '#FBE3AE', fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  stat: { alignItems: 'center', minWidth: 64 },
  statLabel: { color: '#A99560', fontFamily: 'Nunito_700Bold', fontSize: 10, letterSpacing: 1 },
  statValue: { color: '#FFF', fontFamily: 'Nunito_900Black', fontSize: 22 },
  body: { flex: 1, justifyContent: 'center', gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  fill: { height: 6, backgroundColor: ACCENT },
  streak: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 14, textAlign: 'center', minHeight: 20 },
  card: { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(242,184,75,0.35)', backgroundColor: '#211A0B', paddingVertical: 40, alignItems: 'center' },
  expr: { color: '#FFF', fontFamily: 'Nunito_900Black', fontSize: 52 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: { flexBasis: '47%', flexGrow: 1, minHeight: 72, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: '#1F1A10', alignItems: 'center', justifyContent: 'center' },
  optionPressed: { backgroundColor: '#2C2412' },
  optionText: { color: '#FBE3AE', fontFamily: 'Nunito_800ExtraBold', fontSize: 28 },
  overTitle: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', letterSpacing: 2, textAlign: 'center' },
  overScore: { color: '#FFF', fontFamily: 'Nunito_900Black', fontSize: 72, textAlign: 'center' },
  overSub: { color: '#C9B684', fontFamily: 'Nunito_600SemiBold', textAlign: 'center', marginBottom: 12 },
  primary: { minHeight: 52, borderRadius: 8, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#2A1B00', fontFamily: 'Nunito_900Black', fontSize: 15, letterSpacing: 1 },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#FBE3AE', fontFamily: 'Nunito_700Bold', fontSize: 14 },
});

export default QuickMathGame;
