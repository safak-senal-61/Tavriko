import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CREDITS } from '../games/credits';

/** Ayarlar'daki "Katkıda Bulunanlar" listesi. */
export const CreditsList: React.FC = () => (
  <View testID="credits-list">
    {CREDITS.map(c => (
      <View key={c.name} style={styles.item}>
        <Text style={styles.name}>{c.name}</Text>
        <Text style={styles.desc}>{c.description}</Text>
        <Text style={styles.pagesTitle}>Kullanıldığı sayfalar</Text>
        {c.pages.map(p => <Text key={p} style={styles.page}>• {p}</Text>)}
        <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL(c.url); }} style={styles.link}>
          <Text style={styles.linkText}>{c.url.replace('https://', '')}</Text>
        </Pressable>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  item: { paddingVertical: 12, paddingHorizontal: 4 },
  name: { color: '#FFFFFF', fontFamily: 'Nunito_800ExtraBold', fontSize: 15 },
  desc: { color: '#B9B4C9', fontFamily: 'Nunito_600SemiBold', fontSize: 13, lineHeight: 19, marginTop: 4 },
  pagesTitle: { color: '#FFC43D', fontFamily: 'Nunito_800ExtraBold', fontSize: 12, letterSpacing: 1, marginTop: 10 },
  page: { color: '#D8D4E4', fontFamily: 'Nunito_600SemiBold', fontSize: 13, lineHeight: 19, marginTop: 2 },
  link: { minHeight: 44, justifyContent: 'center', marginTop: 4 },
  linkText: { color: '#6C9BFF', fontFamily: 'Nunito_700Bold', fontSize: 14, textDecorationLine: 'underline' },
});
