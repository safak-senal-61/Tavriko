import { useCallback } from 'react';
import { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { sound, type SoundEffect } from '../services/soundService';

/** Mini oyunların ortak geri bildirimi: doğruda yaylanma, yanlışta sarsılma ve ses. */
export function useGameFx() {
  const scale = useSharedValue(1);
  const shake = useSharedValue(0);

  const playSfx = useCallback((effect: SoundEffect) => {
    try { sound.playSound(effect); } catch { /* ses kullanılamıyorsa oyun sessiz devam eder */ }
  }, []);

  const pop = useCallback(() => {
    scale.value = withSequence(withTiming(1.08, { duration: 90 }), withSpring(1, { damping: 8, stiffness: 220 }));
    playSfx('correct');
  }, [scale, playSfx]);

  const wobble = useCallback(() => {
    shake.value = withSequence(
      withTiming(-9, { duration: 55 }), withTiming(9, { duration: 55 }),
      withTiming(-6, { duration: 55 }), withTiming(0, { duration: 55 }),
    );
    playSfx('wrong');
  }, [shake, playSfx]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { translateX: shake.value }] }));
  return { pop, wobble, playSfx, animatedStyle };
}
