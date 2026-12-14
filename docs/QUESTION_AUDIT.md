# Soru bankası denetim raporu

## Kodla gelen bankalar (QUESTION_BANK + RICH_SEED_BANK)

- Toplam: 235
- Yayınlanabilir: 235 (uyarılı: 22)
- Başarısız: 0
- Kopya soru grubu: 7
- Tekrar eden çeldirici seti: 13
- Doğru şık dağılımı: {"a":27,"b":36,"c":13,"d":8}

### Sorun kodları

- L_UNBALANCED: 7
- L_CORRECT_STANDS_OUT: 7
- S_PARTIAL_CATEGORY: 6
- A_LEAK: 4
- S_UNEXPECTED_NUMERIC: 2

### Aşırı kullanılan çeldiriciler


### Bulgular (ilk 60)

- geo_2: Dünyanın yüzölçümü bakımından en büyük ülkesi hangisidir?  [doğru: Rusya] [Kanada | Çin | Rusya | Amerika Birleşik Devletleri]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (3-27 karakter).
- geo_3: Afrika kıtasının en yüksek noktası olan Kilimanjaro Dağı hangi ülkededir?  [doğru: Tanzanya] [Kenya | Tanzanya | Uganda | Etiyopya]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- gen_1: Nobel Ödülleri hangi ülkenin başkentinde dağıtılmaktadır (Barış Ödülü hariç)?  [doğru: İsveç (Stockholm)] [Norveç | İsveç (Stockholm) | İsviçre | Danimarka]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- gen_4: Mustafa Kemal Atatürk hangi ilin nüfus kütüğüne kayıtlıdır?  [doğru: Gaziantep] [Ankara | Selanik | İstanbul | Gaziantep]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- logic_1: Bir yarışta ikinci olanı geçersen kaçıncı olursun?  [doğru: İkinci] [Birinci | İkinci | Üçüncü | Yarış dışı]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- nat_3: Kutup bölgelerinde Güneş'ten gelen yüklü parçacıkların manyetik alanla etkileşmesi sonucu gökyüzünde oluşan renkli ışımalara ne denir?  [doğru: Aurora (Kutup Işıkları)] [Serap | Aurora (Kutup Işıkları) | Gökkuşağı | Samanyolu]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (5-23 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- tpop_3: Sezen Aksu'nun 'Firuze' albümü hangi on yılda yayımlanmıştır?  [doğru: 1990'lar] [2000'ler | 1990'lar | 1970'ler | 1980'ler]
  - WARNING S_UNEXPECTED_NUMERIC: Soru sayısal cevap beklemiyor gibi görünüyor, ancak tüm şıklar sayı.
- rich:geography:medium:2: Afrika kıtasının en yüksek noktası olan Kilimanjaro Dağı hangi ülkededir?  [doğru: Tanzanya] [Tanzanya | Kenya | Uganda | Etiyopya]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- rich:geography:hard:5: Dünyanın en derin ve en eski tatlı su gölü olan Baykal Gölü hangi ülkenin sınırları içerisindedir?  [doğru: Rusya (Sibirya)] [Rusya (Sibirya) | Kanada | Kazakistan | Moğolistan]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- rich:history:easy:3: Mustafa Kemal Paşa'nın Samsun'a çıkarak Milli Mücadele'yi fiilen başlattığı tarih hangisidir?  [doğru: 19 Mayıs 1919] [19 Mayıs 1919 | 23 Nisan 1920 | 30 Ağustos 1922 | 9 Eylül 1922]
  - WARNING S_UNEXPECTED_NUMERIC: Soru sayısal cevap beklemiyor gibi görünüyor, ancak tüm şıklar sayı.
- rich:science_tech:easy:0: Güneş sistemimizde Dünya'ya en yakın yıldız hangisidir?  [doğru: Güneş] [Güneş | Kutup Yıldızı | Sirius | Proxima Centauri]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- rich:science_tech:easy:3: Dünya’nın tek doğal uydusu hangisidir?  [doğru: Ay] [Ay | Güneş | Mars | Titan]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- rich:cinema_tv:hard:0: Tarihte ilk kez 11 dalda Akademi (Oscar) Ödülü kazanan 1959 yapımı epik film hangisidir?  [doğru: Ben-Hur] [Ben-Hur | Titanik | Yüzüklerin Efendisi: Kralın Dönüşü | Rüzgar Gibi Geçti]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (7-34 karakter).
- rich:literature:easy:1: 'Küçük Prens' adlı dünyaca ünlü çocuk ve felsefe klasiğinin Fransız yazarı kimdir?  [doğru: Antoine de Saint-Exupéry] [Antoine de Saint-Exupéry | Victor Hugo | Jules Verne | Albert Camus]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- rich:logic_puzzles:easy:0: Bir koşu yarışında ikinci olan koşucuyu geçerseniz kaçıncı sıraya yerleşirsiniz?  [doğru: İkinci] [İkinci | Birinci | Üçüncü | Sonuncu]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- rich:logic_puzzles:easy:1: Ahmet'in babasının 3 çocuğu vardır: Birincisinin adı Can, ikincisinin adı Cem'dir. Üçüncü çocuğun adı nedir?  [doğru: Ahmet] [Ahmet | Ali | Caner | Cihan]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- rich:animals_wildlife:hard:0: Memeli bir hayvan olmasına rağmen doğurmak yerine yumurtlayarak çoğalan gagalı hayvan hangisidir?  [doğru: Ornitorenk (Platypus)] [Ornitorenk (Platypus) | Kunduz | Su Samuru | Armadillo]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- rich:animals_wildlife:hard:1: Saniyede 80 defaya kadar kanat çırpabilen ve havada geriye doğru uçabilen tek kuş türü hangisidir?  [doğru: Sinek Kuşu (Kolibri)] [Sinek Kuşu (Kolibri) | Kırlangıç | Albatros | Ebabil]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- rich:animals_wildlife:expert:0: Uzay boşluğunda, mutlak sıfıra yakın soğukta ve yüksek radyasyonda bile hayatta kalabilen mikroskobik canlı hangisidir?  [doğru: Tardigrad (Su Ayısı)] [Tardigrad (Su Ayısı) | Amip | Öglena | Paramesyum]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (4-20 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- rich:nature_ecology:medium:1: Yer kabuğunun derinliklerindeki erimiş kayaların (magma) yeryüzüne püskürmesiyle oluşan doğa olayı nedir?  [doğru: Yanardağ (Volkan) Patlaması] [Yanardağ (Volkan) Patlaması | Heyelan | Tsunami | Hortum]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (6-27 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- rich:nature_ecology:hard:0: Kutup bölgelerinde Güneş'ten gelen yüklü parçacıkların Dünya'nın manyetik alanıyla etkileşmesi sonucu gökyüzünde oluşan renkli ışımalara ne denir?  [doğru: Aurora (Kutup Işıkları)] [Aurora (Kutup Işıkları) | Süpernova | Halley | Güneş Tutulması]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (6-23 karakter).
- rich:nature_ecology:expert:0: Dünya üzerindeki en yaşlı ağaçlar arasında yer alan ve Kaliforniya'da yetişen devasa kozalaklı ağaç türü hangisidir?  [doğru: Sekoya (Dev Kızılçam)] [Sekoya (Dev Kızılçam) | Sedir | Baobab | Okaliptüs]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (5-21 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.

## Canlı veritabanı (yayınlanmış sorular)

- Toplam: 9991
- Yayınlanabilir: 9912 (uyarılı: 1148)
- Başarısız: 79
- Kopya soru grubu: 5
- Tekrar eden çeldirici seti: 482
- Doğru şık dağılımı: {"a":5523,"b":1489,"c":1520,"d":1459}

### Sorun kodları

- L_CORRECT_STANDS_OUT: 692
- L_UNBALANCED: 456
- S_PARTIAL_CATEGORY: 250
- S_MIXED_NUMERIC: 80
- S_UNEXPECTED_NUMERIC: 55
- A_LEAK: 45
- O_AMBIGUOUS: 7
- E_MISSING: 4
- S_MIXED_CATEGORY: 3
- S_EXPECTED_NUMERIC: 1

### Aşırı kullanılan çeldiriciler

- 5: 135 soru
- 6: 123 soru
- 12: 117 soru
- 10: 116 soru
- 7: 101 soru
- 4: 100 soru
- 3: 97 soru
- 8: 96 soru
- 20: 92 soru
- 9: 89 soru
- 24: 86 soru
- 2: 85 soru
- 16: 83 soru
- 11: 81 soru
- 15: 81 soru
- 30: 78 soru
- Fransa: 71 soru
- 21: 71 soru
- 13: 70 soru
- 14: 69 soru

### Bulgular (ilk 60)

- geo_2: Dünyanın yüzölçümü bakımından en büyük ülkesi hangisidir?  [doğru: Rusya] [Kanada | Çin | Rusya | Amerika Birleşik Devletleri]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (3-27 karakter).
- geo_3: Afrika kıtasının en yüksek noktası olan Kilimanjaro Dağı hangi ülkededir?  [doğru: Tanzanya] [Kenya | Tanzanya | Uganda | Etiyopya]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- gen_1: Nobel Ödülleri hangi ülkenin başkentinde dağıtılmaktadır (Barış Ödülü hariç)?  [doğru: İsveç (Stockholm)] [Norveç | İsveç (Stockholm) | İsviçre | Danimarka]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- gen_4: Mustafa Kemal Atatürk hangi ilin nüfus kütüğüne kayıtlıdır?  [doğru: Gaziantep] [Ankara | Selanik | İstanbul | Gaziantep]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- logic_1: Bir yarışta ikinci olanı geçersen kaçıncı olursun?  [doğru: İkinci] [Birinci | İkinci | Üçüncü | Yarış dışı]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- nat_3: Kutup bölgelerinde Güneş'ten gelen yüklü parçacıkların manyetik alanla etkileşmesi sonucu gökyüzünde oluşan renkli ışımalara ne denir?  [doğru: Aurora (Kutup Işıkları)] [Serap | Aurora (Kutup Işıkları) | Gökkuşağı | Samanyolu]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (5-23 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- seed_history_17: Mustafa Kemal Paşa'nın Samsun'a çıkarak Milli Mücadele'yi fiilen başlattığı tarih hangisidir?  [doğru: 19 Mayıs 1919] [23 Nisan 1920 | 30 Ağustos 1922 | 9 Eylül 1922 | 19 Mayıs 1919]
  - WARNING S_UNEXPECTED_NUMERIC: Soru sayısal cevap beklemiyor gibi görünüyor, ancak tüm şıklar sayı.
- seed_science_tech_33: Güneş sistemimizde Dünya'ya en yakın yıldız hangisidir?  [doğru: Güneş] [Kutup Yıldızı | Sirius | Proxima Centauri | Güneş]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- seed_science_tech_36: Dünya’nın tek doğal uydusu hangisidir?  [doğru: Ay] [Ay | Güneş | Mars | Titan]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- seed_cinema_tv_58: Tarihte ilk kez 11 dalda Akademi (Oscar) Ödülü kazanan 1959 yapımı epik film hangisidir?  [doğru: Ben-Hur] [Yüzüklerin Efendisi: Kralın Dönüşü | Rüzgar Gibi Geçti | Ben-Hur | Titanik]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (7-34 karakter).
- seed_literature_66: 'Küçük Prens' adlı dünyaca ünlü çocuk ve felsefe klasiğinin Fransız yazarı kimdir?  [doğru: Antoine de Saint-Exupéry] [Jules Verne | Albert Camus | Antoine de Saint-Exupéry | Victor Hugo]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- seed_logic_puzzles_85: Bir koşu yarışında ikinci olan koşucuyu geçerseniz kaçıncı sıraya yerleşirsiniz?  [doğru: İkinci] [Birinci | Üçüncü | Sonuncu | İkinci]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- seed_logic_puzzles_86: Ahmet'in babasının 3 çocuğu vardır: Birincisinin adı Can, ikincisinin adı Cem'dir. Üçüncü çocuğun adı nedir?  [doğru: Ahmet] [Caner | Cihan | Ahmet | Ali]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- trk_0991: Enflasyon neyi ifade eder?  [doğru: Fiyatların genel düzeyinde sürekli artış] [Ekonomik büyüme | İşsizlik artışı | Döviz kuru değişimi | Fiyatların genel düzeyinde sürekli artış]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0992: Girişimcilikte 'startup' ne demektir?  [doğru: Yeni kurulan hızlı büyüme hedefli şirket] [Küçük esnaf işletmesi | Şube açmak | Franchising almak | Yeni kurulan hızlı büyüme hedefli şirket]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (10-40 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0993: Melek yatırımcı kimdir?  [doğru: Erken aşamada şirkete kendi parasıyla yatırım yapan kişi] [Banka kredisi veren | Borsa aracı kurumu | Vergi denetçisi | Erken aşamada şirkete kendi parasıyla yatırım yapan kişi]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (15-56 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- seed_animals_wildlife_115: Memeli bir hayvan olmasına rağmen doğurmak yerine yumurtlayarak çoğalan gagalı hayvan hangisidir?  [doğru: Ornitorenk (Platypus)] [Armadillo | Ornitorenk (Platypus) | Kunduz | Su Samuru]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- seed_animals_wildlife_116: Saniyede 80 defaya kadar kanat çırpabilen ve havada geriye doğru uçabilen tek kuş türü hangisidir?  [doğru: Sinek Kuşu (Kolibri)] [Sinek Kuşu (Kolibri) | Kırlangıç | Albatros | Ebabil]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- seed_animals_wildlife_117: Uzay boşluğunda, mutlak sıfıra yakın soğukta ve yüksek radyasyonda bile hayatta kalabilen mikroskobik canlı hangisidir?  [doğru: Tardigrad (Su Ayısı)] [Amip | Öglena | Paramesyum | Tardigrad (Su Ayısı)]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (4-20 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- seed_nature_ecology_122: Yer kabuğunun derinliklerindeki erimiş kayaların (magma) yeryüzüne püskürmesiyle oluşan doğa olayı nedir?  [doğru: Yanardağ (Volkan) Patlaması] [Tsunami | Hortum | Yanardağ (Volkan) Patlaması | Heyelan]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (6-27 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- seed_nature_ecology_124: Kutup bölgelerinde Güneş'ten gelen yüklü parçacıkların Dünya'nın manyetik alanıyla etkileşmesi sonucu gökyüzünde oluşan renkli ışımalara ne denir?  [doğru: Aurora (Kutup Işıkları)] [Aurora (Kutup Işıkları) | Süpernova | Halley | Güneş Tutulması]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (6-23 karakter).
- seed_nature_ecology_126: Dünya üzerindeki en yaşlı ağaçlar arasında yer alan ve Kaliforniya'da yetişen devasa kozalaklı ağaç türü hangisidir?  [doğru: Sekoya (Dev Kızılçam)] [Baobab | Okaliptüs | Sekoya (Dev Kızılçam) | Sedir]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (5-21 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0009: Among Us ilk olarak hangi platformda yayımlanmıştır?  [doğru: Mobil (iOS/Android)] [PlayStation | Mobil (iOS/Android) | Xbox | Steam]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (4-19 karakter).
- trk_0030: Sailor Moon hangi tür animeye örnektir?  [doğru: Shojo / büyülü kız] [Shojo / büyülü kız | Mecha | Spor | Isekai]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0062: 'May the Force be with you' repliği hangi franchise'a aittir?  [doğru: Yıldız Savaşları (Star Wars)] [Star Trek | Yıldız Savaşları (Star Wars) | Matrix | Starship Troopers]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (6-28 karakter).
- trk_0066: James Bond'un ajan kod numarası nedir?  [doğru: 007] [003 | 005 | 007 | 009]
  - WARNING S_UNEXPECTED_NUMERIC: Soru sayısal cevap beklemiyor gibi görünüyor, ancak tüm şıklar sayı.
- trk_0077: Cannes Film Festivali'nde Altın Palmiye kazanan ilk Türk filmi hangisidir?  [doğru: Yol] [Bir Zamanlar Anadolu'da | Uzak | Kasaba | Yol]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (3-23 karakter).
- trk_0085: Thor hangi mitolojiden alınmış bir karakterdir?  [doğru: İskandinav (Norse) mitolojisi] [Yunan mitolojisi | Mısır mitolojisi | Kelt mitolojisi | İskandinav (Norse) mitolojisi]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0105: Zombilerin yaygın olarak görüldüğü kurgu türü hangisidir?  [doğru: Kıyamet sonrası (post-apokaliptik)] [Uzay operası | Büyücülük | Zaman yolculuğu | Kıyamet sonrası (post-apokaliptik)]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (9-34 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0136: Tanzimat döneminin ilk Türkçe romanı kabul edilen eser hangisidir?  [doğru: Taaşşuk-ı Talat ve Fitnat] [Taaşşuk-ı Talat ve Fitnat | İntibah | Karnaval | Sergüzeşt]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (7-25 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1487: Pi (π) sayısı neyi ifade eder?  [doğru: Çemberin çevresinin çapına oranı] [Altın oran | Çemberin çevresinin çapına oranı | Euler sayısı | Bir asal sayı]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1502: Zorro hangi ülkede geçer?  [doğru: Meksika/Kaliforniya] [İspanya | Arjantin | Brezilya | Meksika/Kaliforniya]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- trk_1505: Güneş sisteminin merkezindeki yıldız hangisidir?  [doğru: Güneş] [Sirius | Vega | Güneş | Polaris]
  - WARNING A_LEAK: Doğru cevap soru metninde aynen geçiyor (ipucu olabilir).
- trk_1508: Olay ufku ne demektir?  [doğru: Kara deliğin dönüşü olmayan sınırı] [Bir gezegen yüzeyi | Kara deliğin dönüşü olmayan sınırı | Bir yıldız halkası | Bir gökkuşağı]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1512: Apollo 13'ün özelliği nedir?  [doğru: Kazaya rağmen mürettebatın kurtulması] [Kazaya rağmen mürettebatın kurtulması | İlk Ay inişi | İlk uzay istasyonu | Mars'a yolculuk]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1514: Kalp hangi tarafta bulunur?  [doğru: Göğsün ortasında hafif solda] [Tam sağda | Karında | Göğsün ortasında hafif solda | Boyun altında]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (7-28 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1515: Çocuk neden ailesine benzer?  [doğru: Genlerini ebeveynlerinden alır] [Çevresinden | Rastgele | Beslenmeden | Genlerini ebeveynlerinden alır]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (8-30 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1521: Ekosistem nedir?  [doğru: Canlı ve çevresinin birlikte işleyişi] [Canlı ve çevresinin birlikte işleyişi | Yalnızca hayvanlar | Yalnızca bitkiler | Boş arazi]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (9-37 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1527: Gökkuşağı neden oluşur?  [doğru: Işığın kırılması ve yansıması] [Sesin yankısı | Isı dalgası | Işığın kırılması ve yansıması | Mıknatıs]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (8-29 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1530: Radyoaktivite neyi ifade eder?  [doğru: Kararsız çekirdeğin parçacık yayması] [Işığın soğurulması | Isının iletimi | Kimyasal yanma | Kararsız çekirdeğin parçacık yayması]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1531: 'Damlaya damlaya göl olur' ne demektir?  [doğru: Küçük birikimler büyük sonuç doğurur] [Acele eden kaybeder | Gizli düşman | Küçük birikimler büyük sonuç doğurur | Bolluk aşırılığı]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1532: 'Ayağını yorganına göre uzat' ne öğütler?  [doğru: Gelirine göre harcama yapmayı] [Geç kalmamayı | Yardım istemeyi | Çok konuşmamayı | Gelirine göre harcama yapmayı]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1533: 'Kitap' kelimesi hangi kökten gelir?  [doğru: Arapça kökten (k-t-b)] [Arapça kökten (k-t-b) | Fransızca | Latince | Farsça]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1534: 'Bilgisayar' kelimesi nasıl türemiştir?  [doğru: 'Bilgi' ve 'sayar' birleşimiyle] [Arapçadan ödünçe | 'Bilgi' ve 'sayar' birleşimiyle | Fransızca çeviri | Yanlış yazımdan]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1539: Meteorolojide 'cephe' ne demektir?  [doğru: Farklı hava kütlelerinin sınırı] [Farklı hava kütlelerinin sınırı | Bir bulut türü | Rüzgar ölçümü | Yağış oranı]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1540: İklim ile hava durumu farkı nedir?  [doğru: İklim uzun dönem, hava kısa durum] [İklim uzun dönem, hava kısa durum | Aynı şey | İklim daha kısa | Hava daha uzun]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (8-33 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1541: Ormanların iklimdeki rolü nedir?  [doğru: Karbondioksit depolayıp oksijen üretmek] [Karbondioksit depolayıp oksijen üretmek | Yalnızca kereste | Rüzgarı engellemek | Gürültüyü azaltmak]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1542: Amazon ormanlarına ne ad verilir?  [doğru: Dünyanın akciğerleri] [Bozkır | Dünyanın akciğerleri | Tundra | Mangrov]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1544: Balın raf ömrü neden uzundur?  [doğru: Nem oranı düşük ve antibakteriyeldir] [Şeker eklenir | Nem oranı düşük ve antibakteriyeldir | Soğukta saklanır | Kavanozda hava alır]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1545: Geri dönüşümün amacı nedir?  [doğru: Atığı hammaddeye çevirmek] [Çöpe atmak | Yakmak | Atığı hammaddeye çevirmek | Gömmek]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (6-25 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1548: Tsunami neden oluşur?  [doğru: Okyanus tabanındaki ani hareketle] [Rüzgardan | Yağmurdan | Okyanus tabanındaki ani hareketle | Sıcaktan]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (8-33 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1549: En uzun nehir hangisidir?  [doğru: Nil (veya Amazon)] [Tuna | Volga | Nil (veya Amazon) | Ganj]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_1553: Dünya'nın uydusu hangisidir?  [doğru: Ay] [Güneş | Titan | Europa | Ay]
  - WARNING S_PARTIAL_CATEGORY: Şıkların bir kısmı bilinen bir kategoriye ait, kalanı aynı kategoriden olmayabilir.
- trk_0169: İçeriğin 'viral' olması ne demektir?  [doğru: Hızla ve yaygın biçimde paylaşılması] [Silinmesi | Reklamlı olması | Hızla ve yaygın biçimde paylaşılması | Yalnızca ücretli erişilebilmesi]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (9-36 karakter).
- trk_0172: 'Rickroll' nedir?  [doğru: Rick Astley klibine yönlendiren şaka bağlantısı] [Bir oyun konsolu | Rick Astley klibine yönlendiren şaka bağlantısı | Bir antivirüs programı | Sosyal medya yarışması]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0177: Godwin Yasası neyi söyler?  [doğru: Bir tartışma uzadıkça Nazi karşılaştırmasının kaçınılmaz olduğunu] [Her site zamanla yavaşlar | İnternet kullanıcıları anonimleşir | Viral içerikler kalıcıdır | Bir tartışma uzadıkça Nazi karşılaştırmasının kaçınılmaz olduğunu]
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0210: Türk mitolojisinde bozkurt neyi simgeler?  [doğru: Özgürlük ve rehberlik] [Kötülüğü | Denizi | Özgürlük ve rehberlik | Ölümü]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (5-21 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0211: Yunan mitolojisinde Athena nasıl doğmuştur?  [doğru: Zeus'un kafasından zırhlı olarak] [Deniz köpüğünden | Zeus'un kafasından zırhlı olarak | Bir kuş yumurtasından | Topraktan]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (9-32 karakter).
- trk_0220: Kelt mitolojisinde mistik Avalon adası neyle ilişkilendirilir?  [doğru: Excalibur'un kılıcı ve Kral Arthur'un son dinlenme yeri] [Excalibur'un kılıcı ve Kral Arthur'un son dinlenme yeri | Odin'in sarayı | Zeus'un doğum yeri | Güneş tapınağı]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (14-55 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.
- trk_0227: Koleksiyonculukta 'mint condition' ne demektir?  [doğru: Kusursuz, kutusunda ve kullanılmamış durum] [Kırık ama tamir edilmiş | İkinci el | Kusursuz, kutusunda ve kullanılmamış durum | Seri üretim dışı]
  - WARNING L_UNBALANCED: Şık uzunlukları dengesiz (9-42 karakter).
  - WARNING L_CORRECT_STANDS_OUT: Doğru cevap uzunluğu nedeniyle belli oluyor.

> 79 soru `pending_review` durumuna alındı.