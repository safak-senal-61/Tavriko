import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { numberSetting } from '../../miniGameSettings';
import { GUESS_QUESTIONS } from './questions';
import { closenessScore, formatNumber, MAX_PLAYERS, parseGuess, pickQuestions, roundWinners } from './logic';

const ACCENT = '#B5D95A';
const BG = '#12170B';
const INK = '#E6F3B8';
const ROUNDS = 6;

type Phase = 'setup' | 'ask' | 'reveal' | 'over';

const ClosestGuessGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics, player, settings }) => {
  const insets = useSafeAreaInsets();
  const roundCount = numberSetting(settings, 'rounds', ROUNDS);
  const [phase, setPhase] = useState<Phase>('setup');
  const [names, setNames] = useState<string[]>([player.displayName || 'Oyuncu']);
  const [questions, setQuestions] = useState(() => pickQuestions(GUESS_QUESTIONS, roundCount));
  const [round, setRound] = useState(0);
  const [turn, setTurn] = useState(0);
  const [guesses, setGuesses] = useState<number[]>([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [wins, setWins] = useState<number[]>([0]);
  const [closeness, setCloseness] = useState<number[]>([0]);
  const reported = useRef(false);
  const q = questions[round];
  const solo = names.length === 1;

  const start = () => {
    const clean = names.map((n, i) => n.trim() || `Oyuncu ${i + 1}`);
    setNames(clean);
    setWins(clean.map(() => 0));
    setCloseness(clean.map(() => 0));
    setQuestions(pickQuestions(GUESS_QUESTIONS, roundCount));
    setRound(0); setTurn(0); setGuesses([]); setInput(''); setError('');
    reported.current = false;
    setPhase('ask');
  };

  const submit = () => {
    const g = parseGuess(input);
    if (g === null) { setError('Geçerli bir sayı yaz.'); return; }
    setError('');
    const next = [...guesses, g];
    setInput('');
    if (next.length < names.length) { setGuesses(next); setTurn(next.length); haptics('light'); return; }
    setGuesses(next);
    const w = roundWinners(q, next);
    setWins(prev => prev.map((v, i) => v + (w.includes(i) ? 1 : 0)));
    setCloseness(prev => prev.map((v, i) => v + closenessScore(q, next[i])));
    haptics('success');
    setPhase('reveal');
  };

  const nextRound = () => {
    if (round + 1 >= questions.length) {
      setPhase('over');
      if (!reported.current) {
        reported.current = true;
        reportResult({ score: Math.round(closeness[0]), summary: solo ? `${questions.length} tur` : `${names.length} oyuncu` });
      }
      return;
    }
    setRound(r => r + 1); setTurn(0); setGuesses([]); setPhase('ask');
  };

  const winnersOverall = useMemo(() => {
    const best = Math.max(...wins, 0);
    const byWins = wins.flatMap((w, i) => (w === best ? [i] : []));
    if (byWins.length === 1) return byWins;
    const bestC = Math.max(...byWins.map(i => closeness[i]));
    return byWins.filter(i => closeness[i] === bestC);
  }, [wins, closeness]);

  const unitText = q?.unit ? ` ${q.unit}` : '';

  return (
    <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined} testID="closest-guess">
      <View style={styles.top}>
        <Pressable onPress={onExit} style={styles.exit} accessibilityRole="button" testID="guess-exit"><Text style={styles.exitText}>Çık</Text></Pressable>
        {phase !== 'setup' && phase !== 'over' && <Text style={styles.round}>TUR {round + 1}/{questions.length}</Text>}
      </View>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {phase === 'setup' && (
          <View style={styles.card} testID="guess-setup">
            <Text style={styles.title}>Kim oynuyor?</Text>
            <Text style={styles.sub}>Tek başına kendini dene ya da aynı cihazda en fazla 4 kişi yarış.</Text>
            {names.map((n, i) => (
              <View key={i} style={styles.nameRow}>
                <TextInput value={n} onChangeText={t => setNames(prev => prev.map((p, k) => (k === i ? t.slice(0, 16) : p)))} style={styles.input} placeholder={`Oyuncu ${i + 1}`} placeholderTextColor="#6C7A4A" maxLength={16} testID={`guess-name-${i}`} />
                {i > 0 && <Pressable onPress={() => setNames(prev => prev.filter((_, k) => k !== i))} style={styles.removeBtn} accessibilityLabel="Oyuncuyu çıkar"><Text style={styles.removeText}>×</Text></Pressable>}
              </View>
            ))}
            {names.length < MAX_PLAYERS && (
              <Pressable onPress={() => setNames(prev => [...prev, ''])} style={styles.addBtn} accessibilityRole="button" testID="guess-add-player"><Text style={styles.addText}>+ Oyuncu ekle</Text></Pressable>
            )}
            <Pressable onPress={start} style={styles.primary} accessibilityRole="button" testID="guess-start"><Text style={styles.primaryText}>BAŞLA</Text></Pressable>
          </View>
        )}

        {phase === 'ask' && q && (
          <View style={styles.card} testID="guess-ask">
            {!solo && <Text style={styles.turn}>Sıra: {names[turn]}</Text>}
            <Text style={styles.question}>{q.text}</Text>
            <TextInput value={input} onChangeText={setInput} keyboardType="numeric" placeholder="Tahminini yaz" placeholderTextColor="#6C7A4A" style={[styles.input, styles.bigInput]} onSubmitEditing={submit} autoFocus testID="guess-input" />
            {!!q.unit && <Text style={styles.unit}>Birim: {q.unit}</Text>}
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable onPress={submit} style={styles.primary} accessibilityRole="button" testID="guess-submit"><Text style={styles.primaryText}>{solo || turn === names.length - 1 ? 'TAHMİN ET' : 'GİZLE VE SIRAYI GEÇİR'}</Text></Pressable>
            {!solo && <Text style={styles.hint}>Tahminler herkes yazana kadar gizli kalır.</Text>}
          </View>
        )}

        {phase === 'reveal' && q && (
          <View style={styles.card} testID="guess-reveal">
            <Text style={styles.question}>{q.text}</Text>
            <Text style={styles.answerLabel}>DOĞRU CEVAP</Text>
            <Text style={styles.answer}>{formatNumber(q.answer)}{unitText}</Text>
            {!!q.note && <Text style={styles.hint}>{q.note}</Text>}
            {names.map((n, i) => {
              const w = roundWinners(q, guesses).includes(i);
              return (
                <View key={i} style={[styles.result, w && styles.resultWin]}>
                  <Text style={styles.resultName} numberOfLines={1}>{n}</Text>
                  <Text style={styles.resultGuess}>{formatNumber(guesses[i])} · %{closenessScore(q, guesses[i])} yakın</Text>
                </View>
              );
            })}
            {!solo && <Text style={styles.winnerLine}>Turun kazananı: {roundWinners(q, guesses).map(i => names[i]).join(', ')}</Text>}
            <Pressable onPress={nextRound} style={styles.primary} accessibilityRole="button" testID="guess-next"><Text style={styles.primaryText}>{round + 1 >= questions.length ? 'SONUÇLAR' : 'SONRAKİ TUR'}</Text></Pressable>
          </View>
        )}

        {phase === 'over' && (
          <View style={styles.card} testID="guess-over">
            <Text style={styles.over}>OYUN BİTTİ</Text>
            {solo ? (
              <>
                <Text style={styles.answer}>{closeness[0]}</Text>
                <Text style={styles.sub}>{questions.length} turda toplam yakınlık puanı (en çok {questions.length * 100})</Text>
              </>
            ) : (
              <>
                <Text style={styles.winnerBig}>Kazanan: {winnersOverall.map(i => names[i]).join(' ve ')}</Text>
                {names.map((n, i) => (
                  <View key={i} style={[styles.result, winnersOverall.includes(i) && styles.resultWin]}>
                    <Text style={styles.resultName}>{n}</Text>
                    <Text style={styles.resultGuess}>{wins[i]} tur · {closeness[i]} puan</Text>
                  </View>
                ))}
              </>
            )}
            <Pressable onPress={start} style={styles.primary} accessibilityRole="button" testID="guess-restart"><Text style={styles.primaryText}>TEKRAR OYNA</Text></Pressable>
            <Pressable onPress={() => setPhase('setup')} style={styles.secondary}><Text style={styles.secondaryText}>Oyuncuları değiştir</Text></Pressable>
            <Pressable onPress={onExit} style={styles.secondary}><Text style={styles.secondaryText}>Oyun Merkezi</Text></Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exit: { minWidth: 56, minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(181,217,90,0.4)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  exitText: { color: INK, fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  round: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 13, letterSpacing: 1.5 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 12 },
  card: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  title: { color: INK, fontFamily: 'Nunito_900Black', fontSize: 26, marginBottom: 6 },
  sub: { color: '#9AAA70', fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, marginBottom: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  input: { flex: 1, minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(181,217,90,0.35)', backgroundColor: '#1A2210', color: INK, fontFamily: 'Nunito_700Bold', fontSize: 16, paddingHorizontal: 14 },
  bigInput: { fontSize: 24, textAlign: 'center', minHeight: 64, marginTop: 16, flex: 0, width: '100%' },
  removeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  removeText: { color: '#E8664F', fontSize: 26, fontFamily: 'Nunito_800ExtraBold' },
  addBtn: { minHeight: 44, justifyContent: 'center', marginBottom: 14 },
  addText: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  primary: { minHeight: 54, borderRadius: 8, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center', marginTop: 16, paddingHorizontal: 12 },
  primaryText: { color: '#1B2605', fontFamily: 'Nunito_900Black', fontSize: 15, letterSpacing: 1, textAlign: 'center' },
  secondary: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: INK, fontFamily: 'Nunito_700Bold', fontSize: 14 },
  turn: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 15, marginBottom: 10 },
  question: { color: INK, fontFamily: 'Nunito_800ExtraBold', fontSize: 20, lineHeight: 28 },
  unit: { color: '#9AAA70', fontFamily: 'Nunito_700Bold', fontSize: 13, textAlign: 'center', marginTop: 8 },
  error: { color: '#E8664F', fontFamily: 'Nunito_700Bold', fontSize: 14, textAlign: 'center', marginTop: 8 },
  hint: { color: '#7D8C5A', fontFamily: 'Nunito_600SemiBold', fontSize: 12, textAlign: 'center', marginTop: 10 },
  answerLabel: { color: '#9AAA70', fontFamily: 'Nunito_800ExtraBold', fontSize: 11, letterSpacing: 2, marginTop: 18 },
  answer: { color: ACCENT, fontFamily: 'Nunito_900Black', fontSize: 40, marginBottom: 12 },
  result: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(181,217,90,0.18)', paddingHorizontal: 12, marginTop: 8 },
  resultWin: { borderColor: ACCENT, backgroundColor: 'rgba(181,217,90,0.12)' },
  resultName: { color: INK, fontFamily: 'Nunito_800ExtraBold', fontSize: 15, flexShrink: 1, paddingRight: 8 },
  resultGuess: { color: '#C9D8A0', fontFamily: 'Nunito_700Bold', fontSize: 14 },
  winnerLine: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 14, marginTop: 12, textAlign: 'center' },
  over: { color: ACCENT, fontFamily: 'Nunito_800ExtraBold', fontSize: 14, letterSpacing: 2, marginBottom: 6 },
  winnerBig: { color: INK, fontFamily: 'Nunito_900Black', fontSize: 24, marginBottom: 12 },
});

export default ClosestGuessGame;
