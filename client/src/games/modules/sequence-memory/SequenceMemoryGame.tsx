import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameModuleProps } from '../../types';
import { numberSetting, stringSetting } from '../../miniGameSettings';
import {
  evaluateTap, generateSequence, GRID_SIZE, levelScore, MAX_LIVES, sequenceLengthForLevel, stepDurationMs,
} from './logic';

const ACCENT = '#3CC9A8';
const INK = '#B7F2E2';
const BG = '#0F1E1C';

type Phase = 'watch' | 'input' | 'feedback' | 'over';

/**
 * Sıra Hafızası oyun modülü. Yalnızca `GameModuleProps` sözleşmesine bağımlıdır;
 * Tavriko bilgi yarışması veya başka bir oyunun durumuna dokunmaz.
 */
const SequenceMemoryGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics, settings }) => {
  const insets = useSafeAreaInsets();
  const startingLength = numberSetting(settings, 'startingLength', 3);
  const maxLives = numberSetting(settings, 'maxLives', MAX_LIVES);
  const speed = stringSetting(settings, 'speed', 'normal') as 'slow' | 'normal' | 'fast';
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(maxLives);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<Phase>('watch');
  const [sequence, setSequence] = useState<number[]>(() => generateSequence(sequenceLengthForLevel(1, startingLength)));
  const [taps, setTaps] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const mistakeThisLevel = useRef(false);
  const reported = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };

  // Diziyi göster
  useEffect(() => {
    if (phase !== 'watch') return;
    clearTimers();
    setTaps([]);
    const step = stepDurationMs(level, speed);
    sequence.forEach((cell, i) => {
      later(() => setLit(cell), 500 + i * step);
      later(() => setLit(null), 500 + i * step + step * 0.62);
    });
    later(() => setPhase('input'), 500 + sequence.length * step + 100);
    return clearTimers;
  }, [phase, sequence, level, speed]);

  useEffect(() => () => clearTimers(), []);

  const finish = useCallback((finalScore: number, finalLevel: number) => {
    setPhase('over');
    if (!reported.current) {
      reported.current = true;
      reportResult({ score: finalScore, summary: `Seviye ${finalLevel}` });
    }
  }, [reportResult]);

  const onCell = (cell: number) => {
    if (phase !== 'input') return;
    const next = [...taps, cell];
    const outcome = evaluateTap(sequence, next);
    setTaps(next);
    setLit(cell);
    later(() => setLit(null), 140);
    if (outcome === 'correct') { haptics('light'); return; }
    if (outcome === 'level_complete') {
      haptics('success');
      const gained = levelScore(level, !mistakeThisLevel.current);
      const total = score + gained;
      setScore(total);
      setFlash('ok');
      setPhase('feedback');
      mistakeThisLevel.current = false;
      later(() => {
        setFlash(null);
        const nextLevel = level + 1;
        setLevel(nextLevel);
        setSequence(generateSequence(sequenceLengthForLevel(nextLevel, startingLength)));
        setPhase('watch');
      }, 650);
      return;
    }
    // Yanlış
    haptics('warning');
    mistakeThisLevel.current = true;
    const remaining = lives - 1;
    setLives(remaining);
    setFlash('bad');
    setPhase('feedback'); // girişi kilitler
    later(() => {
      setFlash(null);
      if (remaining <= 0) { finish(score, level); return; }
      setSequence(generateSequence(sequenceLengthForLevel(level, startingLength)));
      setPhase('watch');
    }, 800);
  };

  const restart = () => {
    clearTimers();
    reported.current = false;
    mistakeThisLevel.current = false;
    setLevel(1); setLives(maxLives); setScore(0); setFlash(null);
    setSequence(generateSequence(sequenceLengthForLevel(1, startingLength)));
    setPhase('watch');
  };

  const boardSize = Math.min(width - 32, height * 0.5, 380);
  const gap = 10;
  const cell = (boardSize - gap * 2) / 3;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) + 8 }]} testID="sequence-memory-game">
      <View style={styles.topBar}>
        <Pressable onPress={onExit} accessibilityRole="button" accessibilityLabel="Oyun Merkezi'ne dön" testID="seq-exit" style={styles.exit}>
          <Text style={styles.exitText}>Çık</Text>
        </Pressable>
        <View style={styles.stats}>
          <Stat label="SEVİYE" value={String(level)} />
          <Stat label="PUAN" value={String(score)} />
          <View style={styles.stat} accessibilityLabel={`${lives} hak kaldı`}>
            <Text style={styles.statLabel}>HAK</Text>
            <View style={styles.lives}>
              {Array.from({ length: maxLives }, (_, i) => (
                <View key={i} style={[styles.life, i < lives ? styles.lifeOn : styles.lifeOff]} />
              ))}
            </View>
          </View>
        </View>
      </View>

      <View style={styles.center}>
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {phase === 'over' ? 'Oyun bitti' : phase === 'feedback' ? (flash === 'bad' ? 'Yanlış sıra' : 'Doğru') : phase === 'watch' ? 'İzle' : 'Sıra sende'}
        </Text>
        <View style={{ width: boardSize, height: boardSize, flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {Array.from({ length: GRID_SIZE }, (_, i) => {
            const on = lit === i;
            return (
              <Pressable
                key={i}
                onPress={() => onCell(i)}
                disabled={phase !== 'input'}
                accessibilityRole="button"
                accessibilityLabel={`Kare ${i + 1}`}
                testID={`seq-cell-${i}`}
                style={[
                  styles.cell,
                  { width: cell, height: cell },
                  on && styles.cellOn,
                  flash === 'bad' && styles.cellBad,
                ]}
              />
            );
          })}
        </View>
        <Text style={styles.hint}>{phase === 'input' ? `${taps.length} / ${sequence.length}` : phase === 'watch' ? 'Sırayı aklında tut' : ''}</Text>
      </View>

      {phase === 'over' && (
        <View style={styles.overlay} testID="seq-over">
          <View style={styles.sheet}>
            <Text style={styles.overTitle}>Oyun bitti</Text>
            <Text style={styles.overScore}>{score} puan</Text>
            <Text style={styles.overSub}>Ulaştığın seviye: {level}</Text>
            <Pressable onPress={restart} accessibilityRole="button" testID="seq-restart" style={[styles.btn, { backgroundColor: ACCENT }]}>
              <Text style={[styles.btnText, { color: '#06241D' }]}>TEKRAR OYNA</Text>
            </Pressable>
            <Pressable onPress={onExit} accessibilityRole="button" testID="seq-hub" style={[styles.btn, styles.btnGhost]}>
              <Text style={[styles.btnText, { color: '#EEF0F3' }]}>OYUN MERKEZİ</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.stat}>
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={styles.statValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exit: { minWidth: 56, minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  exitText: { color: '#EEF0F3', fontFamily: 'Nunito_800ExtraBold', fontSize: 14 },
  stats: { flexDirection: 'row', gap: 18, alignItems: 'center' },
  stat: { alignItems: 'center', minWidth: 44 },
  statLabel: { color: '#7FA79C', fontFamily: 'Nunito_800ExtraBold', fontSize: 9.5, letterSpacing: 1.4 },
  statValue: { color: '#EEF0F3', fontFamily: 'Nunito_900Black', fontSize: 20 },
  lives: { flexDirection: 'row', gap: 4, marginTop: 6, height: 20, alignItems: 'center' },
  life: { width: 10, height: 10, borderRadius: 2 },
  lifeOn: { backgroundColor: ACCENT },
  lifeOff: { backgroundColor: 'rgba(255,255,255,0.12)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  status: { color: INK, fontFamily: 'Nunito_900Black', fontSize: 22, marginBottom: 18, letterSpacing: 0.3 },
  cell: { borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)' },
  cellOn: { backgroundColor: ACCENT, borderColor: INK },
  cellBad: { backgroundColor: 'rgba(232,102,79,0.35)', borderColor: '#E8664F' },
  hint: { color: '#7FA79C', fontFamily: 'Nunito_700Bold', fontSize: 14, marginTop: 18, height: 20 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,14,13,0.86)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 360, backgroundColor: '#121F1D', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(60,201,168,0.35)', padding: 22, alignItems: 'center' },
  overTitle: { color: INK, fontFamily: 'Nunito_800ExtraBold', fontSize: 14, letterSpacing: 2 },
  overScore: { color: '#EEF0F3', fontFamily: 'Nunito_900Black', fontSize: 40, marginTop: 6 },
  overSub: { color: '#8FB3A9', fontFamily: 'Nunito_700Bold', fontSize: 14, marginTop: 2, marginBottom: 18 },
  btn: { width: '100%', minHeight: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  btnGhost: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  btnText: { fontFamily: 'Nunito_900Black', fontSize: 15, letterSpacing: 1.2 },
});

export default SequenceMemoryGame;
