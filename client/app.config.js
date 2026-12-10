// Dinamik Expo yapılandırması.
//
// Tek amacı Google Play "Product Requirements" (yürürlük: 15 Şubat 2027)
// kapsamındaki R8/küçültme ayarlarını ve ProGuard kurallarını eklemek.
// Diğer tüm alanlar app.json'dan gelir; iki dosya çelişirse app.json kazanır
// (burada yalnızca `plugins` listesine ekleme yapılıyor).
//
// Not: ProGuard kuralları uzun olduğu için ayrı dosyada tutuluyor;
// expo-build-properties bunları prebuild sırasında
// android/app/proguard-rules.pro dosyasına ekler.
const fs = require('fs');
const path = require('path');
const appJson = require('./app.json');

const PROGUARD_RULES_PATH = path.join(__dirname, 'play-proguard-rules.pro');

const buildProperties = {
  android: {
    // R8: kod küçültme + optimize + obfuscation. Play'in DEX > 10 MB için
    // istediği %25 kapsam şartının anahtarı.
    enableMinifyInReleaseBuilds: true,
    // Kullanılmayan kaynakları (res/layout, drawable, string) AAB'den atar.
    // Play uyarısındaki "Kullanılmayan kaynakları kaldırma etkin değil" maddesi.
    // Yalnızca minify açıkken çalışır.
    enableShrinkResourcesInReleaseBuilds: true,
    // PNG'leri kayıpsız sıkıştırır; kurulum boyutunu düşürür.
    enablePngCrunchInReleaseBuilds: true,
    // Kütüphanelerin kendi kurallarının üzerine eklenen uygulama kuralları.
    extraProguardRules: fs.readFileSync(PROGUARD_RULES_PATH, 'utf8'),
  },
};

module.exports = ({ config }) => {
  const base = { ...appJson.expo, ...config };
  const plugins = (base.plugins || []).filter((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    return name !== 'expo-build-properties';
  });

  return {
    ...base,
    plugins: [...plugins, ['expo-build-properties', buildProperties]],
  };
};
