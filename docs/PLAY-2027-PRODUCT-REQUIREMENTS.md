# Play Developer Update — Şubat 2027 Product Requirements

Google Play'in 10 Aralık 2026 tarihli geliştirici güncellemesinde üç ayrı konu var.
Bu dosya her birinin Tavriko (`com.tavriko.app`, sürüm 30 / 1.1.8) için ne anlama
geldiğini ve depoda yapılan değişiklikleri kaydeder.

| Konu | Zorlayıcı mı | Tarih | Durum |
| --- | --- | --- | --- |
| Uçtan uca ekran (deprecated API'ler) | Hayır, uyarı | — | Kod tarafında düzeltilemez; RN/Expo içinden geliyor |
| Bellek (P90 RSS + bitmap) | Evet, görünürlük/dağıtım kısıtı | 15 Şubat 2027 | Ölçüm bekliyor, adaylar listelendi |
| DEX optimizasyonu (R8) | Evet, görünürlük/dağıtım kısıtı | 15 Şubat 2027 | Bu PR ile yapılandırıldı |

Ayrıca duyurudaki "Deceptive Behavior" netleştirmesi (devlet mühürleri) Tavriko'yu
kapsamıyor; uygulamada mühür, resmi belge veya kurum taklidi görsel yok.

## 1. Uçtan uca ekran uyarısı

Play Console şu API'lerin hâlâ çağrıldığını bildiriyor:

- `android.view.Window.setStatusBarColor`
- `android.view.Window.setNavigationBarColor`
- `LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT` / `LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES`

Bildirilen konumlar:

| Konum | Kaynak |
| --- | --- |
| `com.facebook.react.views.view.WindowUtilKt.enableEdgeToEdge` | React Native çekirdeği (0.88.1) |
| `expo.modules.imagepicker.ExpoCropImageActivity.onCreate` | `expo-image-picker` 58.0.10 |
| `pi3.y`, `rr6.g`, `rr6.j` | Obfuscate edilmiş üçüncü taraf AAR'lar (mapping yüklenmediği için adlar çözülemiyor) |

Değerlendirme:

- Bu üç API Android 15'te **etkisiz (no-op)**. Uygulama çalışmıyor değil; sadece
  sistem onları yok sayıyor. Play bunun için yaptırım uygulamıyor, kaldırma tarihi
  vermiyor.
- Çağrıların tamamı uygulama kodunda değil, RN çekirdeği ve kütüphanelerde. Kendi
  `src/` kodumuzda `setStatusBarColor`/`setNavigationBarColor` yok; tek kullanım
  `StatusBar.setHidden` ve `<StatusBar hidden>` (`src/navigation/RootNavigator.tsx`).
- Expo SDK 58'de uçtan uca ekran zaten varsayılan ve zorunlu; `edgeToEdgeEnabled`
  anahtarı kaldırıldı. Bu yüzden `app.json`'a geri eklenmiyor.
- `ExpoCropImageActivity` yalnızca `allowsEditing: true` ile açılan kırpma
  ekranında çalışıyor (avatar seçimi: `ProfileScreen`, `ProfileSetupScreen`,
  `AuthScreen`). Uyarıyı susturmak için kırpmayı kapatmak ürün davranışını
  bozar; doğru çözüm `expo-image-picker` sürümünün düzeltmesini beklemek.

Bu PR'da yapılan tek ilgili değişiklik: `app.json` içindeki `androidStatusBar`
bloğundan kullanımdan kaldırılmış `translucent` ve `backgroundColor` alanlarının
çıkarılması. `translucent: true` prebuild'de `android:windowTranslucentStatus`
yazıyordu; uçtan uca ekranda karşılığı yok ve klavye davranışını etkileyebiliyor.
`hidden: true` korunuyor.

Doğrulama: bir sonraki AAB'de aynı uyarının çıkması beklenir. Kapanması için
`react-native` / `expo-image-picker` tarafında düzeltme gerekir; sürüm
yükseltmelerinde Play Console > "Uygulama içeriği" > uyarı listesini tekrar
kontrol edin.

## 2. Bellek gereksinimi (P90 eşikleri)

Koşul: uygulamanın günlük P90 anonim RSS + swap ve bitmap bellek değerleri,
Google'ın yayımladığı eşiklerin altında olmalı. Metrikler Play Console >
**Android vitals > Genel bakış** ekranında.

Mevcut durum depodan ölçülemez; aşağıdakiler koddan çıkan adaylar:

- `client/assets/images` 49 MB, 541 PNG. En büyükleri 1,6–2,2 MB ve
  `1254×1254` ile `1672×940` çözünürlükte (`event_*`, `lobby_hero`,
  `empty_slot`). RN `Image` bu dosyaları tam çözünürlükte decode eder:
  `1254×1254×4 bayt ≈ 6,3 MB` bitmap / görsel. Lobide aynı anda birkaç tanesi
  ekrandaysa bitmap belleği hızla 30–50 MB'a çıkar.
- 85 adet `<Image>` kullanımı var; `resizeMethod`/downscale yok. `expo-image`
  varsayılan olarak görünüm boyutuna indirerek decode eder (`allowDownscaling`).
- `client/src/utils/supportAttachments.ts` destek ekleri `base64: true` ile
  okunuyor: fotoğraf hem bitmap hem JS heap'inde (~%33 fazlasıyla string) duruyor.
- Skia: `NickSkiaCore` typeface ve shader önbellekleri sınırlı (`>40` temizleme),
  `NickParticles` en fazla 40 Lottie kopyası tutuyor; burada sızıntı beklenmiyor.

Sıralı aksiyon planı (ölçüm olmadan optimize etmeyin):

1. Vitals'ta hangi cihaz sınıfının eşiği aştığını not edin (düşük RAM'li
   cihazlar mı, tüm segment mi).
2. Tek bir lobi + maç akışında ölçüm alın:
   `adb shell dumpsys meminfo com.tavriko.app | head -40`
   ve `adb shell dumpsys meminfo com.tavriko.app | grep -i "Graphics\|Native Heap\|Java Heap"`.
3. En büyük üç görseli (`lobby_hero`, `event_special`, `event_wins`) CDN'de
   1080 px genişliğe indirilmiş varyantla değiştirin. CDN Worker statik dosya
   sunuyor (`cdn/src/worker.js`), `?w=` parametresi yok; varyantların derleme
   adımında üretilip manuel listeye (`src/generated/cdnManifest.ts`) eklenmesi
   gerekir.
4. Tam ekran arka planları `expo-image` ile değiştirin (`allowDownscaling`
   varsayılan açık, `cachePolicy: 'memory-disk'`). Tek tek ekran bazında
   ilerleyin; 85 kullanımın tamamını tek PR'da değiştirmeyin.
5. `supportAttachments` akışında `base64` yerine dosya URI'si yükleyin (API
   tarafında multipart gerekiyor).
6. Uzun listelerde (`FlatList`) `removeClippedSubviews`, `windowSize={5}`,
   `maxToRenderPerBatch={6}` ile ekran dışı satırları bellekten çıkarın.
7. R8'in açılması (bölüm 3) DEX'i küçülttüğü için RSS'e de olumlu yansır.

## 3. DEX optimizasyonu ve R8

Play, sürüm 30 paketinde kaynak küçültmenin kapalı olduğunu bildirdi. Expo
şablonu `enableMinifyInReleaseBuilds` ve `enableShrinkResourcesInReleaseBuilds`
değerlerini varsayılan olarak `false` üretir; depoda bunları açan bir yapılandırma
yoktu.

Bu PR ile:

- `client/app.config.js` eklendi: `app.json`'ı temel alıp `expo-build-properties`
  eklentisini `enableMinifyInReleaseBuilds`, `enableShrinkResourcesInReleaseBuilds`,
  `enablePngCrunchInReleaseBuilds` açık olacak şekilde ekliyor.
- `client/play-proguard-rules.pro` eklendi: RN köprüsü, Expo modülleri, Skia,
  Reanimated, Lottie, Sentry, AdMob ve Play Billing için reflection/JNI keep
  kuralları. Dosya prebuild sırasında `android/app/proguard-rules.pro` içine
  ekleniyor.
- `expo-build-properties` bağımlılığı ve kilit dosyaları güncellendi.

Neden gerekli: R8 açık değilken DEX küçültme/obfuscation kapsamı %0'dır. Tavriko
gibi RN + Skia + Expo uygulamalarında R8 genelde DEX boyutunu %30–50 azaltır;
Play'in istediği %25 kapsam böyle sağlanır.

Doğrulama:

```bash
cd client
npx expo prebuild --platform android --no-install --clean
grep -E "enableMinifyInReleaseBuilds|enableShrinkResourcesInReleaseBuilds" android/gradle.properties
# R8 kural dosyası yerinde mi:
tail -5 android/app/proguard-rules.pro
```

AAB üzerinde DEX boyutu:

```bash
unzip -l app-release.aab | grep -E "base/dex/.*\.dex"
```

`android.enableMinifyInReleaseBuilds=true` iken mapping dosyası
`android/app/build/outputs/mapping/release/mapping.txt` altında üretilir; EAS
bunu Play'e otomatik yükler. Play Console > App bundle explorer'da sürümün DEX
boyutu ve kapsamı görülebilir.

Risk ve geri alma: R8 ilk kez açıldığı için sürüm **internal track**'e
yüklenmeli ve giriş, lobi, maç, avatar kırpma, IAP ve ödüllü reklam akışları
elle denenmeli. Çökme olursa `adb logcat | grep -i "ClassNotFound\|NoSuchMethod"`
çıktısındaki sınıf `play-proguard-rules.pro` dosyasına eklenir; tamamen geri
almak için `app.config.js` içindeki `enableMinifyInReleaseBuilds` değeri `false`
yapılır.

## Kontrol listesi

- [ ] `client` dizininde `npm install` sonrası `expo-build-properties` kuruldu
- [ ] `npx expo prebuild` gradle özelliklerini doğru yazıyor
- [ ] Production AAB internal track'e yüklendi, DEX boyutu düştü
- [ ] Internal track'te temel akışlar (giriş, maç, satın alma, reklam) çalışıyor
- [ ] Android vitals'ta bellek P90 değerleri izleniyor
- [ ] Play Console'daki R8 uyarısı bir sonraki sürümde kapanmış görünüyor
