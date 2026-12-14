import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HUB } from './hub/hubTheme';

interface Props {
  gameTitle: string;
  onExit: () => void;
  children: React.ReactNode;
}

/**
 * Mini oyun çökerse hata yalnızca bu kutuda kalır: Tavriko bilgi yarışması ve
 * diğer oyunlar etkilenmez, oyuncu Oyun Merkezi'ne dönebilir.
 */
export class GameModuleBoundary extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[GameHub] Mini oyun hatası:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.wrap}>
        <Text style={styles.title}>{this.props.gameTitle} açılamadı</Text>
        <Text style={styles.body}>Bu oyunda bir sorun oluştu. Tavriko ve diğer oyunlar etkilenmedi.</Text>
        <Pressable style={styles.btn} onPress={this.props.onExit} accessibilityRole="button" accessibilityLabel="Oyun Merkezi'ne dön">
          <Text style={styles.btnText}>Oyun Merkezi'ne dön</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: HUB.bg },
  title: { color: HUB.text, fontFamily: 'Nunito_800ExtraBold', fontSize: 20, textAlign: 'center' },
  body: { color: HUB.muted, fontFamily: 'Nunito_600SemiBold', fontSize: 14, marginTop: 8, textAlign: 'center', lineHeight: 20 },
  btn: { marginTop: 20, minHeight: 48, paddingHorizontal: 22, borderRadius: 8, backgroundColor: HUB.amber, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#2A1B00', fontFamily: 'Nunito_800ExtraBold', fontSize: 15 },
});
