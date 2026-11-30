<div align="center">

<img src="client/assets/splash-logo.png" alt="Tavriko" width="132" />

# TAVRİKO

### Bilgiyi yarışa çeviren, gerçek zamanlı Türkçe quiz platformu

Tek dokunuşla rakibini bul, 22 jokerle taktik kur, ligde yüksel, sezonu bitir.
**iOS · Android · Mobil Web** — aynı hesap, aynı ilerleme, aynı oyun.

[![Web'de Oyna](https://img.shields.io/badge/▶_Hemen_Oyna-tavriko--app.vercel.app-6D28D9?style=for-the-badge&logoColor=white)](https://tavriko-app.vercel.app/)
[![Telegram](https://img.shields.io/badge/Telegram-Bot-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://tavriko-app.vercel.app/api/telegram/webhook)
[![Durum](https://img.shields.io/uptimerobot/status/m804699286-323356092af4c666101fc89a?style=for-the-badge&label=CANLI%20DURUM)](https://stats.uptimerobot.com/5TKKlcUCpU)

![React Native](https://img.shields.io/badge/React_Native-Expo_58-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Durable_Objects-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6.x-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Serverless-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

> **Durum:** Canlı. Web sürümü açık, Android paketi mağaza öncesi son doğrulamalarda, iOS derleme hattı hazır. Tek geliştiriciyle, gerçek kullanıcı geri bildirimiyle büyüyen bir proje.

---

## Bu proje ne, neden var?

Türkiye'de quiz oyunları ya çok basit ya da tamamen reklamla dolu. Tavriko bunun ortasındaki boşluğu doldurmak için çıktı: **hızlı eşleşen, adil puanlayan, kozmetikle kendini ifade etmeye izin veren ve mobilde akıcı çalışan** bir bilgi yarışması.

Yıllardır web ve mobil ürün geliştiriyorum; Tavriko'yu tek başıma, ürünün her katmanını kendim yazarak kurdum — sunucu, gerçek zamanlı oda motoru, istemci, ekonomi, moderasyon ve mağaza. Bu yüzden burada anlatılan her şeyin arkasında gerçekten çalışan kod var, sunum değil.

Oyunun tasarım ilkesi tek cümlede: **şansı değil bilgiyi ve zamanlamayı ödüllendirmek.** Doğru cevap puanı sabit; farkı yaratan hız, seri ve joker kararları.

---

## Sponsorluk

Tavriko şu an kendi kaynaklarıyla ayakta duran bir proje. Büyümesi için gereken şey büyük bir yatırım turu değil; **sunucu, mağaza hesapları, içerik ve test cihazı maliyetlerini karşılayacak öngörülebilir bir destek.**

### Neye destek oluyorsunuz

| Kalem | Neden gerekli |
|---|---|
| **Altyapı** | Cloudflare Durable Objects, Vercel, Supabase ve Redis benzeri katmanlar canlı trafikte ücretli. Yeni oyuncu = yeni gerçek zamanlı oda. |
| **Mağaza hesapları** | Apple Developer (yıllık) ve Google Play Console. iOS'ta yayın olmadan pazarın yarısı kapalı. |
| **İçerik ve soru havuzu** | 16 kategoride kaliteli, doğrulanmış Türkçe soru üretimi; editör kontrolü ve kaynak doğrulaması. |
| **Görsel ve ses üretimi** | Kozmetik illüstrasyonları, animasyonlu isim efektleri, maç içi ses tasarımı. |
| **Test cihazları** | Düşük segment Android telefonlarda akıcılık doğrulaması — oyunun en kritik performans hedefi. |

### Ne karşılığında

| Paket | Katkı | Karşılığı |
|---|---|---|
| **Destekçi** | Aylık küçük destek | README ve oyun içi *Teşekkürler* ekranında adınız |
| **Ortak** | Orta ölçekli destek | Yukarıdakiler + oyun içi sponsor alanı (lobi/maç sonu ekranı) |
| **Kurucu Ortak** | Sürdürülebilir destek | Yukarıdakiler + özel kozmetik serisi, yol haritasında söz hakkı, doğrudan iletişim hattı |

Sponsorluk dışında **marka iş birlikleri** de mümkün: kurumsal quiz geceleri, marka soru kategorileri, etkinlik turnuvaları (8/16/32 kişilik eleme bracketleri yol haritasında hazır).

### İletişim

Fikir sormak, teklif vermek veya sadece projeyi konuşmak için: GitHub üzerinden **issue** açın ya da profilden doğrudan yazın — [@safak-senal-61](https://github.com/safak-senal-61). Her mesaja dönüyorum.

> Şeffaflık notu: Bu README'de abartılı kullanıcı sayısı, uydurma metrik veya "yakında" diye pazarlanan çalışmayan özellik yok. Canlı olan canlı yazılı, planlanan planlanan olarak duruyor.

---

## Öne çıkanlar

| | |
|---|---|
| **⚔️ Gerçek zamanlı düello**<br>Cloudflare Durable Objects üzerinde oda başına tek otorite. 1v1 hızlı eşleşme, 6 haneli kodla özel oda, arkadaş daveti, insansı gecikmeyle cevap veren bot rakip. | **🃏 22 joker, gerçek taktik**<br>Tek Eleme'den Zaman Dondurma'ya 22 joker; her biri yalnızca uygun modda aktif. Stok, satın alma ve kullanım sunucuda doğrulanır. |
| **🏆 7 kademeli Pro Lig**<br>Bronz → Efsane. Haftalık puan, yükselme/düşme potası, sezon sonu ödülleri. | **🎟️ 50 kademeli Sezon Bileti**<br>Ücretsiz ve Premium kulvar, Sezon 1: Bilgi Çağı. Kozmetik, elmas, altın ve joker ödülleri. |
| **💎 Süreli kozmetikler**<br>Rozet, çerçeve, animasyonlu isim efekti, güçlendirici ve tema arka planı. Süre bitince otomatik düşer. | **🤖 AI soru motoru**<br>SSB EVREN GLM-5.3 ve Gemini ile 16 kategoride dinamik soru üretimi, şık dengelemesi ve kaynak doğrulaması. |

---

## Özellikler

<details open>
<summary><b>🎮 Oynanış</b></summary>

- **Modlar:** Hızlı eşleşme (1v1), arkadaşla özel oda, botlu düello, tek kişilik antrenman, 16 kategorili keşif ve günlük meydan okuma.
- **Skor matematiği:** Taban 1000 puan + kalan süreye bağlı 500 hız puanı + seri bonusu. Eşitlikte toplam cevap süresi (ms) belirleyici.
- **Zorluk seçimi:** Kolay / Orta / Zor / Uzman; antrenmanda XP çarpanı x1 → x2.
- **22 joker:** Eleme, ipucu, taktik ve rakip etkileşimi gruplarında. Canlı maçta gizli etki, antrenmanda serbest kullanım.
- **Bağlantı kopması:** Şık bir yeniden bağlanma ekranı, kısa koruma süresi, süre dolarsa nazik çıkış — maç akışı bozulmaz.
- **Maç sonu:** Podyum, ödül özeti, kategori bazlı doğruluk, revanş akışı.

</details>

<details open>
<summary><b>💎 Ekonomi, mağaza ve kozmetikler</b></summary>

- **İki para birimi:** Altın (oynanarak kazanılır) ve Elmas (nadir/premium).
- **11 ürün kategorisi:** Öne çıkanlar, elmas, altın, sandık, anahtar, avatar, çerçeve, rozet, isim efekti, güçlendirici, arka plan.
- **Sunucu-otoriter cüzdan:** Bakiye yalnızca sunucuda değişir; idempotent harcama, yarış koşulu koruması, `Server-Timing` ile ölçülen işlem süresi.
- **Sandık ve anahtar sistemi:** Rastgele kozmetik düşürme, parıltı animasyonu, nadirlik seviyeleri.
- **Süreli kozmetikler:** 1 saat / 1 gün / 3 gün / 1 hafta / 1 ay; fiyat süreye göre ölçeklenir, envanterde geri sayım çubuğu.
- **Tema arka planları:** Kuşanılan arka plan tüm arayüzün vurgu renklerini değiştirir; süre bitince eski temaya döner.
- **Ödüllü reklam (AdMob SSV):** Sunucu taraflı doğrulama, günlük limit ve bekleme süresi; tek doğrulanmış olay tek ödül.
- **Satın alma:** Android'de Google Play Billing, web'de Polar checkout, sezon bileti için imzalı webhook doğrulaması.

</details>

<details open>
<summary><b>👥 Sosyal</b></summary>

- **Arkadaş kodu:** `TV-XXXXX` ile ekleme, karşılıklılık kontrolü, canlı çevrimiçi durumu.
- **Düello daveti:** Maç içinden doğrudan davet, bildirim merkezine düşen istek.
- **Arkadaş profili:** Arkadaşının kuşandığı tema ve kozmetikler kendi profilinde görünür; KVKK gereği hesap/ayar bölümleri gizli.
- **Lobi sohbeti ve hızlı mesajlar:** Özel odada maç öncesi iletişim.
- **Bildirim merkezi:** Düello, arkadaşlık, ödül ve sistem bildirimleri tek ekranda.
- **Destek ve şikâyet:** Oyun içi destek talebi, dosya eki, oyuncu şikâyeti akışı.

</details>

<details open>
<summary><b>📅 Etkinlikler ve ilerleme</b></summary>

- **Günlük görevler, haftalık hedefler ve özel turnuvalar:** "BAŞLA" ile aktifleşen, oturum bazlı ilerleme; tek dokunuşla ödül toplama.
- **Oynanış ödülleri:** 8 / 20 / 45 / 90 maç eşiklerinde sandık; yalnızca normal biten maçlar ilerleme sayar (erken çıkış, boş bekleme veya bağlantısız bitiş saymaz).
- **Rozet hedefleri:** 5 karşılıklı arkadaş, 50 geçerli maç, 250 doğru cevap, 14 farklı gün, 15 tam maç.
- **Sezon bileti:** 50 kademe, her kademe 400 Sezon XP, iki kulvar.

</details>

<details open>
<summary><b>🤖 Yapay zekâ</b></summary>

- **Soru üretimi:** SSB EVREN GLM-5.3 ve Google Gemini; 16 kategori, zorluk etiketi, açıklama ve doğrulama kaynağı.
- **Kalite kontrolü:** Şık dengelemesi, tekrar tespiti, cevap tutarlılığı; üretilen soru insan onayına düşer.
- **Bot rakipler:** İnsansı düşünme gecikmesi ve doğruluk profiliyle, oyuncuyu bekletmeyen eşleşme.
- **Quiz Akademi:** Tavriko hesabı ve altınıyla açılan ayrı çalışma alanı (`/akademi`).

</details>

<details open>
<summary><b>🛡️ Güvenlik, KVKK ve platform</b></summary>

- **Kayıtta zorunlu yasal onay:** Sunucu tarafında doğrulanır, sürüm numarasıyla saklanır.
- **Kalıcı hesap silme:** `/remove-account` üzerinden e-posta + doğrulama kodu; profil, cüzdan, kozmetik, maç geçmişi ve arkadaş listesi veritabanından silinir.
- **Herkese açık yasal metinler:** KVKK aydınlatma, gizlilik, kullanım koşulları, satış sözleşmesi, çerez politikası, topluluk kuralları.
- **Kimlik doğrulama:** JWT + yenileme akışı, kullanıcı sayımını (enumeration) engelleyen hata mesajları, hız sınırlama.
- **Push bildirimleri:** Android'de FCM doğrudan backend'den, iOS'ta Expo push; geçersiz token otomatik temizlenir.
- **Gözlemlenebilirlik:** Sentry (Worker + istemci), PostHog ürün analitiği, UptimeRobot canlı durum sayfası, operasyon panosu.

</details>

<details open>
<summary><b>🛠️ Yönetim ve otomasyon</b></summary>

- **Yönetim portalı:** `/admin` altında ayrı oturum, hesap yönetimi, soru moderasyonu, operasyon sayfaları.
- **Telegram botu:** Vercel serverless webhook; soru havuzuna yönlendirme (`Normal Kategori`, `Günlük Meydan Okuma`, `Özel Oda`), topluluk komutları (`/profil`, `/lig`, `/siralama`, `/oda_kur`, `/gunun_sorusu`, `/quiz`, `/soru_uret`, `/ara_soru`).
- **CDN hattı:** Cloudflare CDN üzerinde manifestli görsel/ses dağıtımı — uygulama paketi küçük kalır.
- **Otomatik testler:** shared, server, client ve cloudflare için ayrı Vitest paketleri; joker, cüzdan, puanlama ve oda yaşam döngüsü birim testleri.

</details>

---

## Teknoloji

| Katman | Teknoloji | Rol |
|---|---|---|
| **İstemci** | React Native + Expo 58, TypeScript, Zustand | iOS / Android / web tek kod tabanı, tema tokenları, 3D butonlar |
| **Gerçek zamanlı** | Cloudflare Workers + Durable Objects, native WebSocket | Oda başına otorite, tur zamanlayıcı, eşleştirme kuyruğu, bot atama |
| **API** | Node.js + Express, Prisma 6 | REST, kimlik doğrulama, ekonomi, sosyal, joker, ödeme |
| **Veri** | Supabase PostgreSQL | Kullanıcı, maç, cüzdan, envanter, sezon kayıtları |
| **Dağıtım** | Vercel (web + serverless API), EAS (mobil paketler), Wrangler (Worker) | Otomatik build ve yayın |
| **AI** | SSB EVREN GLM-5.3, Google Gemini | Dinamik soru üretimi ve doğrulama |
| **Ödeme** | Google Play Billing, Polar | Mobil ve web satın alma, imzalı webhook |
| **Gözlem** | Sentry, PostHog, UptimeRobot | Hata, ürün analitiği, canlılık |

---

## Mimari

```mermaid
flowchart LR
    subgraph İstemci["📱 İstemci — Expo / React Native"]
        UI["Screens & Theme"]
        ST["Zustand Store"]
        WS["Realtime Client"]
    end

    subgraph Edge["⚡ Cloudflare Edge"]
        MDO["MatchmakerDO<br/>eşleştirme + bot"]
        GDO["GameRoomDO<br/>tur, skor, senkron"]
    end

    subgraph API["🖥️ Vercel Serverless"]
        EX["Express API"]
        TG["Telegram Webhook"]
        AI["AI Soru Motoru"]
    end

    DB[("Supabase<br/>PostgreSQL")]
    CDN["Cloudflare CDN<br/>görsel + ses"]

    UI --> ST --> WS
    WS <-->|WebSocket| MDO
    WS <-->|WebSocket| GDO
    ST -->|REST| EX
    EX --> DB
    EX --> AI
    TG --> EX
    UI -.-> CDN
```

```
Tavriko/
├── shared/        # Tipler, puanlama, jokerler, kozmetikler, yasal metinler (tek doğruluk kaynağı)
├── cloudflare/    # GameRoomDO, MatchmakerDO, WebSocket protokolü
├── server/        # Express rotaları, Prisma, AI motoru, Telegram, ödeme
├── client/        # 75 ekran/bileşen dosyası, tema, servisler, store
├── api/           # Vercel serverless giriş noktası
├── cdn/           # Varlık manifesti ve dağıtım
├── monitor/       # Operasyon ve sağlık kontrolü
└── docs/          # Doğrulanmış mimari, veritabanı, realtime, test notları
```

Ayrıntılı ve kodla doğrulanmış anlatım: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/REALTIME.md`](docs/REALTIME.md) · [`docs/DATABASE.md`](docs/DATABASE.md) · [`docs/MODULE_MAP.md`](docs/MODULE_MAP.md)

---

## 16 kategori

| Kategori | Renk | Kapsam |
|---|---|---|
| 🌍 Coğrafya | `#3B82F6` | Ülkeler, başkentler, yer şekilleri |
| 📐 Matematik | `#10B981` | Aritmetik, cebir, geometri, mantık |
| ✨ Genel Kültür | `#F59E0B` | Rekorlar, popüler kültür, ilginç bilgiler |
| 🏛️ Tarih | `#8B5CF6` | Medeniyetler, antlaşmalar, şahsiyetler |
| 💻 Bilim ve Teknoloji | `#06B6D4` | Yazılım, donanım, icatlar |
| 🚀 Uzay ve Astronomi | `#6366F1` | Gezegenler, galaksiler, görevler |
| ⚽ Spor | `#EF4444` | Futbol, basketbol, olimpiyat, e-spor |
| 🎬 Sinema ve Dizi | `#EC4899` | Kült yapımlar, yönetmenler, ödüller |
| 🎵 Müzik | `#14B8A6` | Enstrümanlar, besteciler, türler |
| 📖 Edebiyat | `#D97706` | Klasikler, şairler, akımlar |
| 🧬 Biyoloji | `#22C55E` | Canlılar, anatomi, genetik |
| 🧪 Fizik ve Kimya | `#A855F7` | Elementler, kuantum, yasalar |
| 💡 Mantık ve Zekâ | `#E11D48` | Diziler, paradokslar, bulmacalar |
| 📝 Dil ve Kelime | `#0284C7` | Deyimler, etimoloji, yazım |
| 🎨 Sanat ve Kültür | `#F97316` | Tablolar, mimari, müzeler |
| 🎲 Karma Mod | `#8B5CF6` | Tüm kategorilerden sürpriz |

---

## Puanlama

```text
Puan = 1000 + (Kalan Süre / Toplam Süre × 500) + Seri Bonusu
```

- **Hız:** 15 saniyelik soruda ilk saniyede doğru cevap +500'e kadar hız puanı.
- **Seri:** Art arda doğru cevapta +50, +100, +150…
- **Eşitlik:** Toplam cevap süresi daha düşük olan üstte.
- **Ödül:** XP, altın ve Sezon XP'si `shared/src/rewards.ts` içindeki tek kaynaktan hesaplanır — ekranda görünen ile cüzdana yazılan her zaman aynıdır.

---

## Kurulum

<details>
<summary><b>Yerel geliştirme</b></summary>

```bash
git clone https://github.com/safak-senal-61/Tavriko.git
cd Tavriko
npm install
npm --prefix shared install && npm --prefix server install && npm --prefix client install
```

Kök `.env`:

```env
PORT=4000
JWT_SECRET=change_me
DATABASE_URL=postgresql://...
TELEGRAM_BOT_TOKEN=...
TELEGRAM_ADMIN_IDS=...
EVREN_API_KEY=...
PUBLIC_APP_URL=http://localhost:4000
```

```bash
npm run build:shared
npm run dev:server      # http://localhost:4000
cd client && npm run web
```

</details>

<details>
<summary><b>Testler</b></summary>

```bash
npm run test:all                 # shared + server + client + cloudflare
npm --prefix server test -- test/telegramBot.test.ts --forceExit
```

Test notları: [`docs/TESTING.md`](docs/TESTING.md)

</details>

<details>
<summary><b>Yayın</b></summary>

- **Web + API:** `main` dalına push → Vercel `vercel.json` ile derler ve yayınlar.
- **Realtime:** `cd cloudflare && npx wrangler deploy` → `GAME_ROOMS` ve `MATCHMAKER`.
- **Mobil:** `cd client && npx eas build -p android --profile production` (AAB) veya `--profile preview` (APK). iOS için Apple Developer hesabı gerekir.
- **Telegram:** Webhook `https://tavriko-app.vercel.app/api/telegram/webhook`.

Yayın öncesi kontrol listeleri: [`docs/PLAY-RELEASE-CHECKLIST.md`](docs/PLAY-RELEASE-CHECKLIST.md) · [`docs/WALLET_ROLLOUT.md`](docs/WALLET_ROLLOUT.md) · [`docs/REWARDED-ADS-ROLLOUT.md`](docs/REWARDED-ADS-ROLLOUT.md)

</details>

---

## Yasal sayfalar

| Sayfa | Adres |
|---|---|
| Tüm yasal metinler | [/legal](https://tavriko-app.vercel.app/legal) |
| KVKK aydınlatma | [/aydinlatma-metni](https://tavriko-app.vercel.app/aydinlatma-metni) |
| Gizlilik politikası | [/gizlilik-politikasi](https://tavriko-app.vercel.app/gizlilik-politikasi) |
| Kullanım koşulları | [/kullanim-kosullari](https://tavriko-app.vercel.app/kullanim-kosullari) |
| Satış sözleşmesi | [/satis-sozlesmesi](https://tavriko-app.vercel.app/satis-sozlesmesi) |
| Çerez politikası | [/cerez-politikasi](https://tavriko-app.vercel.app/cerez-politikasi) |
| Topluluk kuralları | [/topluluk-kurallari](https://tavriko-app.vercel.app/topluluk-kurallari) |
| Hesap silme | [/remove-account](https://tavriko-app.vercel.app/remove-account) |

---

## Yol haritası

<details>
<summary><b>✅ Tamamlanan</b></summary>

- Gerçek zamanlı multiplayer (Durable Objects + WebSocket), eşleştirme ve bot rakip
- Özel oda, arkadaş daveti, lobi sohbeti, bağlantı kurtarma
- 7 kademeli Pro Lig, 50 kademeli Sezon 1 bileti
- 22 joker, sunucu-otoriter stok ve kullanım
- 11 kategorili mağaza, sandık, süreli kozmetikler, tema arka planları
- Görevler, oynanış ödülleri, rozet hedefleri
- AI soru motoru, Telegram botu, yönetim portalı
- KVKK metinleri, hesap silme, ödüllü reklam SSV, Play Billing, Polar

</details>

<details>
<summary><b>🚀 Sırada</b></summary>

- **Oynanış:** 2v2 / 3v3 takım modu, eleme turnuvaları, izleyici modu, maç tekrarı, günlük çark, blitz ve sonsuz mod
- **Sosyal:** Klan sistemi ve klan savaşları, maç içi emote, arkadaş istatistik karşılaştırma, profil galerisi
- **Ekonomi:** Oyuncu pazarı, kozmetik setleri ve crafting, sezon mirası eşyaları, sınırlı üretim kozmetikler
- **Platform:** PWA + offline mod, çoklu dil, erişilebilirlik modları, 2FA, App Store ve Google Play yayını
- **AI:** Kişisel maç analizi, adaptif bot zorluğu, otomatik maç özeti

</details>

---

<div align="center">

### Sponsorluk ve iş birliği

Projeyi büyütmek isterseniz bir issue açmanız yeterli — teknik detaydan ticari modele kadar her şeyi konuşabiliriz.

**[github.com/safak-senal-61](https://github.com/safak-senal-61)**

<sub>Bu proje özel olarak geliştirilmiştir. Tüm hakları saklıdır. · Tavriko</sub>

</div>
