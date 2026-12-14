# Canlı örneklem denetimi (salt okunur)

Kaynak: üretim API'sinden (`/api/questions/practice`) çekilen 5.166 benzersiz soru. Doğru cevap API'de gizli olduğundan yalnızca şık/metin tutarlılığı kontrol edildi; doğru cevap doğruluğu değerlendirilmedi.

Hata (yayın engelleyici) bulunan soru: 29. Büyük çoğunluğu `gen_v1xxx` serisinde: şıklardan 2-3'ü başka konulardan alınmış rastgele sayı/isim.

| ID | Soru | Şıklar | Kodlar |
|---|---|---|---|
| gen_v1364 | "Spirited Away" filminin yapımcı stüdyosu hangisidir? | 1054 / Studio Ghibli / 1986 / 53 | S_MIXED_NUMERIC |
| gen_v1329 | "Tetris" oyununun temel amacı nedir? | 25 / Türkan Şoray / Christopher Nolan / Blokları dizmek | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1353 | "Pokemon GO" hangi teknolojiyi kullanır? | Artırılmış gerçeklik / SpaceX / 48 / Ses dizisini ve seyrini | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1354 | "Among Us" oyununun temel amacı nedir? | Augustus / Hainleri bulmak / 340 / 50 | S_MIXED_NUMERIC |
| gen_v1330 | "Pac-Man" oyununda karakter ne toplar? | 86 / Perseverance / Noktalar / Koza | S_MIXED_NUMERIC |
| gen_v1339 | "Minecraft"ta dünyayı keşfeden oyuncunun karşılaştığı düşman hangisidir? | Zombi / Great Dane / 192 / ABD, Kanada ve Meksika | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1352 | En büyük espor turnuvalarından biri hangisidir? | Alparslan / 168 / The International / 324 | S_MIXED_NUMERIC |
| gen_v1342 | "Call of Duty" serisi hangi dönemde geçen oyunlarla ünlüdür? | 457 / 55 / II. Dünya Savaşı / ABD | S_MIXED_NUMERIC |
| gen_v1289 | Ateşböcekleri neden parlar? | Kimyasal tepkime / 2 / Ekvador / 13000 | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1480 | Kamp yaparken ateş yakmak için ne kullanılır? | 422 / Çakmak veya kibrit / Akdeniz / J.R.R. Tolkien | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1490 | Otomobilde lastik basıncı düşükse ne olur? | 53 / Hareket bulanıklığı / Laktik asit bakterileri / Yakıt tüketimi artar | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1486 | Hamur mayalanmasını sağlayan canlı nedir? | 180 / Led Zeppelin / Maya / Artemis | S_MIXED_NUMERIC |
| gen_v1475 | Bitkilerin büyümesi için hangi gaz gereklidir? | 250 / Asya / Deri / Karbondioksit | S_MIXED_NUMERIC |
| gen_v1488 | Otomobilde motor gücü hangi birimle ifade edilir? | Beygir gücü / 40 / 11000 / 22 | S_MIXED_NUMERIC |
| gen_v1476 | Toprağın pH değeri neyi gösterir? | 65 / 966 / Asitlik ve bazlık derecesi / Joker | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1242 | Sosyal medyada sahte hesap paylaşımı yapmak doğru mudur? | Bazen / Hayır / Bilinmiyor / Evet | O_AMBIGUOUS |
| gen_v1474 | Bitki yetiştirmek için gerekli temel unsurlar nelerdir? | 1947 / Mısır / Toprak, su ve ışık / 151 | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1373 | Süpermen hangi yayınevinin karakteridir? | 54 / 26 / DC Comics / Stravinsky | S_MIXED_NUMERIC |
| trk_1222 | Kanun-i Esasi hangi dönemde ilan edilmiştir? | 1908 / 1921 / 1856 / 1876 (I. Meşrutiyet) | S_MIXED_NUMERIC,S_UNEXPECTED_NUMERIC,L_UNBALANCED |
| trk3_0836 | Kına gecesi genellikle kimin için düzenlenir? | Damat / Her ikisi / Gelin / Hiçbiri | O_AMBIGUOUS |
| gen_y0116 | İnsanda dişi bireyin eşey kromozomları nasıldır? | XX / XY / YY / XO | O_MALFORMED |
| gen_v1454 | Bir sepette 5 elma var, 5 kişiye birer elma verildiğinde sepette 1 elma kalıyor. Nasıl? | Suriye / 42 / Son elma sepetle verildi / İç Anadolu | S_MIXED_NUMERIC,L_UNBALANCED |
| gen_v1481 | Kamp çadırının temel işlevi nedir? | 2006 / Anubis / Doğu Anadolu / Barınak sağlamak | S_MIXED_NUMERIC |
| gen_v1287 | Arıların bal yapmasını sağlayan süreç nedir? | Bursa / 22 / Nektarı işlemek / Odin | S_MIXED_NUMERIC |
| gen_v1478 | Olta balıkçılığında kullanılan ipe ne denir? | 19 / Ay / 56 / Misina | S_MIXED_NUMERIC |
| gen_v1434 | İstanbul'u hangi boğaz ikiye ayırır? | İstanbul Boğazı / 10 / Gecikme faizi / 1923 | S_MIXED_NUMERIC |
| gen_v1281 | Dinozorların yok oluşuna en çok hangi olay neden oldu? | 143 / 63 / Göktaşı çarpması / Denizli | S_MIXED_NUMERIC |
| gen_v1035 | Türk müziğinde "Dede Efendi" hangi dönemde yaşadı? | 13 / Blok / 9 / 19. yüzyıl | S_MIXED_NUMERIC |
| gen_v1451 | Türkiye'de çocukların en sevdiği geleneksel oyunlardan biri hangisidir? | Angel Şelalesi / 60 / Seksek / 700 | S_MIXED_NUMERIC |

Not: Örneklem tüm veritabanı değildir. Tam denetim ve `pending_review`'e alma için sunucuda: `cd server && npx tsx scripts/auditQuestions.ts --db --apply`.