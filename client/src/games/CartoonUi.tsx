import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Çizgi film tarzı oyun arayüzü parçaları. Renk ve biçim dili Figma topluluk kitinden
 * (Games UI/UX Elements Library, econev) esinlenmiştir; yalnızca seçili mini oyunlar kullanır,
 * Oyun Merkezi ve Tavriko'nun kendi görünümü değişmez.
 */
export const CARTOON = {
  green: '#8ED44F',
  greenDeep: '#3DB46D',
  greenEdge: '#1F7A72',
  cream: '#F6FFD2',
  yellow: '#FFCF5A',
  yellowDeep: '#FFA45B',
  yellowEdge: '#F77F6B',
  ink: '#4A2F00',
  pink: '#EE3F6E',
  pinkEdge: '#7A2A7D',
} as const;

type Img = { uri: string; width: number; height: number } | ImageSourcePropType;

const TONES = {
  green: { top: CARTOON.green, bottom: CARTOON.greenDeep, edge: CARTOON.greenEdge, text: '#0B3B33' },
  blue: { top: '#7CCBFF', bottom: '#3E93C9', edge: '#1B5D80', text: '#08233A' },
  pink: { top: '#FF7B9C', bottom: '#EE3F6E', edge: '#7A2A7D', text: '#3A0A2A' },
} as const;
export type CartoonTone = keyof typeof TONES;

/** Yeşil, kalın kenarlı, alt yarısı koyu "şeker" düğme. */
export const CartoonButton: React.FC<{
  label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>; tone?: CartoonTone; disabled?: boolean; children?: React.ReactNode; accessibilityLabel?: string;
}> = ({ label, onPress, testID, style, textStyle, tone = 'green', disabled, children, accessibilityLabel }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    testID={testID}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    style={({ pressed }) => [styles.btn, { borderColor: TONES[tone].edge }, pressed && styles.btnPressed, style]}
  >
    <View style={[styles.btnTop, { backgroundColor: TONES[tone].top }]} />
    <View style={[styles.btnBottom, { backgroundColor: TONES[tone].bottom }]} />
    <View style={styles.btnContent}>
      {children}
      <Text style={[styles.btnText, { color: TONES[tone].text }, textStyle]}>{label}</Text>
    </View>
  </Pressable>
);

/** Figma kitinden gelen simge düğmesi (en az 48 dp dokunma alanı). */
export const CartoonIconButton: React.FC<{ icon: Img; label: string; onPress: () => void; testID?: string; size?: number }> = ({ icon, label, onPress, testID, size = 48 }) => (
  <Pressable
    onPress={onPress}
    testID={testID}
    accessibilityRole="button"
    accessibilityLabel={label}
    hitSlop={4}
    style={({ pressed }) => [{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, pressed && { transform: [{ scale: 0.94 }] }]}
  >
    <Image source={icon as ImageSourcePropType} style={{ width: size, height: size }} resizeMode="contain" accessible={false} />
  </Pressable>
);

export const CartoonIcon: React.FC<{ icon: Img; size?: number; dim?: boolean }> = ({ icon, size = 28, dim }) => (
  <Image source={icon as ImageSourcePropType} style={{ width: size, height: size, opacity: dim ? 0.3 : 1 }} resizeMode="contain" accessible={false} />
);

/** Sarı, yuvarlak panel. */
export const CartoonPanel: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'yellow' | 'night'; borderColor?: string; fill?: string }> = ({ children, style, tone = 'yellow', borderColor, fill }) => (
  <View style={[styles.panel, tone === 'yellow' ? styles.panelYellow : styles.panelNight, borderColor ? { borderColor } : null, fill ? { backgroundColor: fill } : null, style]}>
    {children}
  </View>
);

/** Beyaz iç zeminli, pembe dolgulu ilerleme çubuğu. */
export const CartoonBar: React.FC<{ ratio: number; fillColor?: string }> = ({ ratio, fillColor = CARTOON.pink }) => (
  <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.max(0, Math.min(1, ratio)) * 100) }}>
    <View style={[styles.barFill, { width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, backgroundColor: fillColor }]} />
  </View>
);

const styles = StyleSheet.create({
  btn: { minHeight: 56, borderRadius: 18, borderWidth: 3, borderColor: CARTOON.greenEdge, overflow: 'hidden', justifyContent: 'center' },
  btnPressed: { transform: [{ scale: 0.97 }] },
  btnTop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: CARTOON.green },
  btnBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%', backgroundColor: CARTOON.greenDeep },
  btnContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  btnText: { color: '#0B3B33', fontFamily: 'Nunito_900Black', fontSize: 18, letterSpacing: 0.5 },
  panel: { borderRadius: 26, borderWidth: 4 },
  panelYellow: { backgroundColor: CARTOON.yellow, borderColor: CARTOON.yellowEdge },
  panelNight: { backgroundColor: '#14264A', borderColor: '#6CC4FF' },
  bar: { height: 16, borderRadius: 8, borderWidth: 3, borderColor: CARTOON.pinkEdge, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
});
