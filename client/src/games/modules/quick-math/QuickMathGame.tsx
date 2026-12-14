import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { useGameFx } from '../../useGameFx';
import { CARTOON, CartoonBar, CartoonButton, CartoonIcon, CartoonIconButton, CartoonPanel } from '../../CartoonUi';
import { ICON_BACK, ICON_COIN, ICON_HOME, ICON_STAR } from '../../cartoonIcons';
import { GAME_SECONDS, levelForCorrect, makeQuestion, pointsFor } from './logic';

const BG = '#16504E';

const QuickMathGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics }) => {
  const insets = useSafeAreaInsets();
  const { pop, wobble, playSfx, animatedStyle } = useGameFx();
  const [left, setLeft] = useState(GAME_SECONDS);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [question, setQuestion] = useState(() => makeQuestion(1));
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
      setScore(s => s + pointsFor(streak));
      setCorrect(nextCorrect);
      setStreak(nextStreak);
      setBest(b => Math.max(b, nextStreak));
      haptics('light');
      pop();
      setQuestion(makeQuestion(levelForCorrect(nextCorrect)));
    } else {
      setWrong(w => w + 1);
      setStreak(0);
      haptics('warning');
      wobble();
      setQuestion(makeQuestion(levelForCorrect(correct)));
    }
  }, [done, question, streak, correct, haptics, pop, wobble]);

  const restart = () => {
    reported.current = false;
    setLeft(GAME_SECONDS); setScore(0); setCorrect(0); setWrong(0); setStreak(0); setBest(0);
    setQuestion(makeQuestion(1)); setDone(false);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="quick-math">
      <View style={styles.top}>
        <CartoonIconButton icon={ICON_BACK} label="Çık" onPress={onExit} testID="qm-exit" />
        <View style={styles.stat}><Text style={styles.statValue} accessibilityLabel={`Süre ${left}`}>{left} sn</Text></View>
        <View style={styles.stat}><CartoonIcon icon={ICON_STAR} size={30} /><Text style={styles.statValue} accessibilityLabel={`Puan ${score}`}>{score}</Text></View>
      </View>
      {!done ? (
        <View style={styles.body}>
          <CartoonBar ratio={left / GAME_SECONDS} />
          <Text style={styles.streak}>{streak >= 2 ? `${streak} seri` : ' '}</Text>
          <Animated.View style={animatedStyle}>
            <CartoonPanel style={styles.card}>
              <Text style={styles.expr} testID="qm-expression" accessibilityLabel={`İşlem ${question.text}`}>{question.text}</Text>
            </CartoonPanel>
          </Animated.View>
          <View style={styles.options}>
            {question.options.map(o => (
              <CartoonButton key={o} label={String(o)} testID={`qm-opt-${o}`} onPress={() => choose(o)} style={styles.option} textStyle={styles.optionText} />
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.body} testID="qm-over">
          <CartoonPanel style={styles.overPanel}>
            <Text style={styles.overTitle}>SÜRE DOLDU</Text>
            <View style={styles.overRow}><CartoonIcon icon={ICON_COIN} size={44} /><Text style={styles.overScore}>{score}</Text></View>
            <Text style={styles.overSub}>{correct} doğru · {wrong} yanlış · en iyi seri {best}</Text>
          </CartoonPanel>
          <CartoonButton label="TEKRAR OYNA" onPress={restart} testID="qm-restart" />
          <View style={styles.homeRow}><CartoonIconButton icon={ICON_HOME} label="Oyun Merkezi" onPress={onExit} testID="qm-home" /></View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 72, justifyContent: 'center' },
  statValue: { color: CARTOON.cream, fontFamily: 'Nunito_900Black', fontSize: 22 },
  body: { flex: 1, justifyContent: 'center', gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  streak: { color: CARTOON.yellow, fontFamily: 'Nunito_900Black', fontSize: 16, textAlign: 'center', minHeight: 22 },
  card: { paddingVertical: 36, alignItems: 'center' },
  expr: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', fontSize: 52 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: { flexBasis: '47%', flexGrow: 1, minHeight: 72 },
  optionText: { fontSize: 30 },
  overPanel: { paddingVertical: 28, paddingHorizontal: 16, alignItems: 'center', gap: 6 },
  overTitle: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', letterSpacing: 2, fontSize: 16 },
  overRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  overScore: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', fontSize: 64 },
  overSub: { color: CARTOON.ink, fontFamily: 'Nunito_800ExtraBold', textAlign: 'center' },
  homeRow: { alignItems: 'center' },
});

export default QuickMathGame;
