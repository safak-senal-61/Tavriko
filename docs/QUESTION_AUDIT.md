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
