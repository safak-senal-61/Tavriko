import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CARTOON, CartoonButton, CartoonIcon, CartoonIconButton, CartoonPanel } from '../../CartoonUi';
import { ICON_BACK, ICON_HEART } from '../../cartoonIcons';
import type { GameModuleProps } from '../../types';
import {
  evaluateTap, generateSequence, GRID_SIZE, levelScore, MAX_LIVES, sequenceLengthForLevel, stepDurationMs,
} from './logic';

const BG = '#1E5A78';

type Phase = 'watch' | 'input' | 'feedback' | 'over';

/**
 * Sıra Hafızası oyun modülü. Yalnızca `GameModuleProps` sözleşmesine bağımlıdır;
 * Tavriko bilgi yarışması veya başka bir oyunun durumuna dokunmaz.
 */
const SequenceMemoryGame: React.FC<GameModuleProps> = ({ onExit, reportResult, haptics }) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<Phase>('watch');
  const [sequence, setSequence] = useState<number[]>(() => generateSequence(sequenceLengthForLevel(1)));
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
    const step = stepDurationMs(level);
    sequence.forEach((cell, i) => {
      later(() => setLit(cell), 500 + i * step);
      later(() => setLit(null), 500 + i * step + step * 0.62);
    });
    later(() => setPhase('input'), 500 + sequence.length * step + 100);
    return clearTimers;
  }, [phase, sequence, level]);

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
        setSequence(generateSequence(sequenceLengthForLevel(nextLevel)));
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
      setSequence(generateSequence(sequenceLengthForLevel(level)));
      setPhase('watch');
    }, 800);
  };

  const restart = () => {
    clearTimers();
    reported.current = false;
    mistakeThisLevel.current = false;
    setLevel(1); setLives(MAX_LIVES); setScore(0); setFlash(null);
    setSequence(generateSequence(sequenceLengthForLevel(1)));
    setPhase('watch');
  };

  const boardSize = Math.min(width - 32, height * 0.5, 380);
  const gap = 10;
  const cell = (boardSize - gap * 2) / 3;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) + 8 }]} testID="sequence-memory-game">
      <View style={styles.topBar}>
        <CartoonIconButton icon={ICON_BACK} label="Oyun Merkezi'ne dön" onPress={onExit} testID="seq-exit" />
        <View style={styles.stats}>
          <Stat label="SEVİYE" value={String(level)} />
          <Stat label="PUAN" value={String(score)} />
          <View style={styles.stat} accessibilityLabel={`${lives} hak kaldı`}>
            <View style={styles.lives}>
              {Array.from({ length: MAX_LIVES }, (_, i) => <CartoonIcon key={i} icon={ICON_HEART} size={24} dim={i >= lives} />)}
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
          <CartoonPanel style={styles.sheet}>
            <Text style={styles.overTitle}>OYUN BİTTİ</Text>
            <Text style={styles.overScore}>{score} puan</Text>
            <Text style={styles.overSub}>Ulaştığın seviye: {level}</Text>
            <CartoonButton label="TEKRAR OYNA" onPress={restart} testID="seq-restart" style={styles.btn} />
            <CartoonButton label="OYUN MERKEZİ" onPress={onExit} testID="seq-hub" style={styles.btn} />
          </CartoonPanel>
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
  stats: { flexDirection: 'row', gap: 18, alignItems: 'center' },
  stat: { alignItems: 'center', minWidth: 44 },
  statLabel: { color: '#BFE6F5', fontFamily: 'Nunito_800ExtraBold', fontSize: 10, letterSpacing: 1.2 },
  statValue: { color: CARTOON.cream, fontFamily: 'Nunito_900Black', fontSize: 22 },
  lives: { flexDirection: 'row', gap: 2, height: 32, alignItems: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  status: { color: CARTOON.cream, fontFamily: 'Nunito_900Black', fontSize: 24, marginBottom: 18, letterSpacing: 0.3 },
  cell: { borderRadius: 18, backgroundColor: '#2E86AE', borderWidth: 3, borderColor: '#6CC4FF' },
  cellOn: { backgroundColor: CARTOON.yellow, borderColor: CARTOON.yellowEdge },
  cellBad: { backgroundColor: CARTOON.pink, borderColor: CARTOON.pinkEdge },
  hint: { color: '#DDF3FB', fontFamily: 'Nunito_800ExtraBold', fontSize: 14, marginTop: 18, height: 20 },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(10,34,48,0.8)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 360, padding: 22, alignItems: 'center' },
  overTitle: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', fontSize: 15, letterSpacing: 2 },
  overScore: { color: CARTOON.ink, fontFamily: 'Nunito_900Black', fontSize: 44, marginTop: 6 },
  overSub: { color: CARTOON.ink, fontFamily: 'Nunito_800ExtraBold', fontSize: 14, marginTop: 2, marginBottom: 18 },
  btn: { width: '100%', marginTop: 8 },
});

export default SequenceMemoryGame;
