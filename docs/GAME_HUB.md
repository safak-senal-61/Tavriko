# Oyun Merkezi (Game Hub)

Açılış ekranı `game_hub`dır (`client/src/games/hub/GameHubScreen.tsx`). Tavriko sorusu oyunu öne çıkan kartta durur; "TAVRİKO'YU OYNA" mevcut `home` (misafirde `categories`) akışına gider. Mevcut modlara dokunulmaz.

Akış: Hub -> kart -> `game_intro` (GameIntroScreen) -> OYNA -> `game_play` (GamePlayHost) -> Çık -> Hub. Android geri tuşu aynı sırayı izler; `home` geri ile Hub'a döner.

## Yeni oyun ekleme
1. `client/src/games/modules/<oyun-id>/` altında bileşen yazın (`GameModuleProps` alır: player, onExit, reportResult, haptics).
2. `client/src/games/registry.ts` içindeki `GAME_DEFINITIONS` dizisine tek kayıt ekleyin (id, title, shortDescription, category, route, cover, version, active, published, order, availability, theme, intro, `load: () => import(...)`).
3. Kapak çizimi gerekiyorsa `hub/GameArtwork.tsx` içine yeni `GameArtId` ekleyin. Hub/Intro ekranları değişmez.

Oyun, tembel yüklenir ve `GameModuleBoundary` içinde çalışır; bir oyundaki hata Tavriko'yu ya da diğer oyunları düşürmez.

## Çalışma zamanı kontrolü
`GET /api/games/registry` ortam değişkeni `GAME_REGISTRY_OVERRIDES` (JSON) okur; yeni servis/migrasyon yok. İzinli alanlar: active, published, order, availability, isNew, version.
Örnek: `{"sequence-memory":{"active":false},"mini-04":{"order":5}}`.
`coming_soon` veya `active:false` veya `load` olmayan oyun asla oynanamaz (`isPlayable`).

## Yerel veri
Oyun geçmişi/en iyi puan cihazda (SecureStore / localStorage) `hubStore` içinde tutulur; Tavriko kullanıcı verisinden ayrıdır.

## Soru kalitesi
`server/src/ai/questionQuality.ts` yayın öncesi kapıdır (validator + toplu içe aktarma). Başarısız veya doğru cevabı çözülemeyen sorular `pending_review` olur. Denetim: `server/scripts/auditQuestions.ts` (`--db --apply`).

## Logo Bil ve En Yakın Tahmin
- `logo-quiz`: logolar Elbstream Logo API'den (`https://api.elbstream.com/logos/symbol/<TICKER>?format=png&size=256`) yüklenir; depolama ve veritabanı kullanılmaz. Liste `modules/logo-quiz/logoData.ts` içindedir; yeni logo eklemek için bir satır eklemek yeterlidir (logonun marka ile eşleştiğini görsel olarak doğrulayın). Logo gösteren her ekranda kaynak bağlantısı zorunludur.
- `closest-guess`: sayı kutusuna yazılan tahminlerde en yakın olan kazanır; tek kişi veya aynı cihazda 4 kişiye kadar. Sorular `modules/closest-guess/questions.ts` içindedir (yalnızca doğrulanmış değerler ekleyin).
- Katkıda bulunanlar listesi `client/src/games/credits.ts` içindedir ve Ayarlar > Sözleşmeler sekmesinde "Katkıda Bulunanlar" olarak görünür.

## Ortak ilerleme, yeni oyunlar ve oyunlar arası bağlantı

- `client/src/games/progress.ts` (saf mantık) ve `progressStore.ts` (AsyncStorage, anahtar `tavriko_game_progress_v1`): puan, seviye, gün serisi ve 7 başarım. Her mini oyun `reportResult` çağırdığında merkez (`hubStore.reportGameResult`) sonucu buraya da işler; oyun modülleri bu dosyaları bilmez ve bir hata oyunu etkilemez.
- Oyunlar arası bağlantı: Hub'daki oyuncu kartı seviye, seri ve madalyaları gösterir; `suggestNextGame` hiç denenmemiş veya en uzun süredir oynanmamış oyunu önerir. Oyun bitince `AchievementToast` kazanılan puan ve madalyaları gösterir.
- Yeni oyunlar: Hızlı Hesap (`quick-math`) ve Renk Yanılgısı (`color-clash`). Ortak geri bildirim `useGameFx` (Reanimated animasyon + mevcut `soundService` sesleri).
- Madalya görselleri Figma topluluk kitinden (Games UI/UX Elements Library, econev) alınmıştır; `hub/medalImages.ts` içinde gömülüdür. Kitin lisansı yayından önce kontrol edilmelidir.
- Mevcut Android sürümünde güncelleme için `versionCode` 33'e yükseltildi.
- Hızlı Hesap ve Renk Yanılgısı çizgi film tarzı arayüz kullanır (`CartoonUi.tsx`, `cartoonIcons.ts`; Figma kitinden simgeler). Diğer oyunlar ve Hub kendi sade görünümünü korur.
