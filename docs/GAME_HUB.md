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
