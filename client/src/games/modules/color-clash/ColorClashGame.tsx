import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { useGameFx } from '../../useGameFx';
import { CARTOON, CartoonBar, CartoonButton, CartoonIcon, CartoonIconButton, CartoonPanel } from '../../CartoonUi';
import { ICON_BACK, ICON_COIN, ICON_HEART, ICON_HOME, ICON_STAR } from '../../cartoonIcons';
import { COLORS, GAME_SECONDS, MAX_LIVES, makeQuestion, pointsFor } from './logic';

const BG = '#1D4E8F';

const ColorClashGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics }) => {
  const insets = useSafeAreaInsets();
  const { pop, wobble, playSfx, animatedStyle } = useGameFx();
  const [left, setLeft] = useState(GAME_SECONDS);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [question, setQuestion] = useState(() => makeQuestion());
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
      setScore(s => s + pointsFor(streak));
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
    setQuestion(makeQuestion());
  }, [done, question, streak, haptics, pop, wobble]);

  const restart = () => {
    reported.current = false;
    setLeft(GAME_SECONDS); setLives(MAX_LIVES); setScore(0); setCorrect(0); setStreak(0);
    setQuestion(makeQuestion()); setDone(false);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="color-clash">
      <View style={styles.top}>
        <CartoonIconButton icon={ICON_BACK} label="Çık" onPress={onExit} testID="cc-exit" />
        <View style={styles.hearts} accessibilityLabel={`Can ${Math.max(0, lives)}`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => <CartoonIcon key={i} icon={ICON_HEART} size={30} dim={i >= lives} />)}
        </View>
        <View style={styles.stat}><CartoonIcon icon={ICON_STAR} size={30} /><Text style={styles.statValue} accessibilityLabel={`Puan ${score}`}>{score}</Text></View>
      </View>
      {!done ? (
        <View style={styles.body}>
          <CartoonBar ratio={left / GAME_SECONDS} fillColor="#FFCF5A" />
          <Text style={styles.prompt}>Yazının rengini seç, ne yazdığına bakma</Text>
          <Animated.View style={animatedStyle}>
            <CartoonPanel tone="night" style={styles.card}>
              <Text style={[styles.word, { color: question.ink.hex }]} testID="cc-word" accessibilityLabel={`Yazı ${question.word.name}`}>{question.word.name}</Text>
            </CartoonPanel>
          </Animated.View>
          <View style={styles.options}>
            {COLORS.map(c => (
              <CartoonButton key={c.id} label={c.name} testID={`cc-opt-${c.id}`} onPress={() => choose(c.id)} style={styles.option}>
                <View style={[styles.swatch, { backgroundColor: c.hex }]} />
              </CartoonButton>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.body} testID="cc-over">
          <CartoonPanel style={styles.overPanel}>
            <Text style={styles.overTitle}>{lives <= 0 ? 'CANLAR BİTTİ' : 'SÜRE DOLDU'}</Text>
            <View style={styles.overRow}><CartoonIcon icon={ICON_COIN} size={44} /><Text style={styles.overScore}>{score}</Text></View>
            <Text style={styles.overSub}>{correct} doğru cevap</Text>
          </CartoonPanel>
          <CartoonButton label="TEKRAR OYNA" onPress={restart} testID="cc-restart" />
          <View style={styles.homeRow}><CartoonIconButton icon={ICON_HOME} label="Oyun Merkezi" onPress={onExit} testID="cc-home" /></View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hearts: { flexDirection: 'row', gap: 4 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 72, justifyContent: 'center' },
  statValue: { color: CARTOON.cream, fontFamily: 'Nunito_900Black', fontSize: 22 },
  body: { flex: 1, justifyContent: 'center', gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  prompt: { color: CARTOON.cream, fontFamily: 'Nunito_800ExtraBold', fontSize: 14, textAlign: 'center' },
  card: { paddingVertical: 40, alignItems: 'center' },
  word: { fontFamily: 'Nunito_900Black', fontSize: 56 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: { flexBasis: '47%', flexGrow: 1, minHeight: 64 },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: CARTOON.cream },
  overPanel: { paddingVertical: 28, paddingHorizontal: 16, alignItems: 'center', gap: 6 },
  overTitle: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', letterSpacing: 2, fontSize: 16 },
  overRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  overScore: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', fontSize: 64 },
  overSub: { color: CARTOON.ink, fontFamily: 'Nunito_800ExtraBold', textAlign: 'center' },
  homeRow: { alignItems: 'center' },
});

export default ColorClashGame;
