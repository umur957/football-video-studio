# Football Studio – v1 pilot

Windows PowerShell (depo kökünde):

```powershell
node football-yap.js --init
explorer .\uretim\football-assets\players
```

Her `messi` ve `mbappe` klasörüne kullanım izni olan `portrait.jpg` ve isteğe bağlı `winner.jpg` koy. JPG/JPEG/PNG/WebP desteklenir. Birden çok uzantı kullanma; JPEG önceliklidir. Kazanan görseli yoksa portre kullanılır. Kazanan fotoğrafı kırpılmadan, bulanık arka plan üzerinde gösterilir; dikey fotoğraf da kullanılabilir. Kullanım haklarını ve atıfları yerelde sakla. Otomatik fotoğraf/müzik indirme yok.

```powershell
node --test test/football.test.js
node football-yap.js football-pilot --preview
explorer .\uretim\football-pilot\Videos
```

Tam kalite: `node football-yap.js football-pilot`. Çıktı varsa otomatik ezilmez; isteyerek `--yeniden` ekle. İsteğe bağlı yerel müzik; 720p önizleme ve 1080p çıktı, 30 FPS, CPU libx264. V2: kısa renkli kaydırma geçişleri, rakamların sıralı belirmesi, hafif portre hareketi, karşılaşma/kategori skoru ve soyut spor yayını arka planı. Kazanan fotoğrafı kırpılmaz.

## Kendi videon

`uretim/<is>/football.json`: `title`, `subtitle`, `openingSeconds`, `closingSeconds`, `players` (kimlik → görünen ad), `rounds` dizisi. Her karşılaşma `left`, `right`, `metrics` (title, left, right, better: "higher" veya "lower", isteğe bağlı leftText/rightText). Oyuncu ID'leri yerel klasör ismi. Beraberlikte puan verilmez; sonuç yalnız verilen kategorilerin sayımıdır, genel üstünlük iddiası değildir.

Her karşılaşma 3 sn açılış + kategori başına 6 sn (2,5 sn kıyas + 3,5 sn kazanan veya beraberlik) + 3 sn sonuç. 12 karşılaşma, 7 kategori, 10 sn giriş ve 14 sn kapanış = 600 sn plan. 10 dakikalık render henüz gerçek varlıklarla doğrulanmadı. Her istatistik için dönem ve kaynak doğrula. Pilot istatistikleri 2022 Dünya Kupası örneğine aittir.

Mevcut Vidarc panelinden bağımsız. Önce küçük bir pilot oluştur; panel bağlantısı, GPU ve ses efekti senkronu sonraki aşamalardır.

## Ses

Kullanım izni olan `music.wav` veya `music.mp3` dosyasını `uretim/football-pilot/` içine koy. Ortak müzik için `uretim/football-assets/` içine koy (işe özel dosya öncelikli). Müzik kısa ise döngüye alınır, video süresine kesilir ve baş/son fade uygulanır. Dosya yoksa uyarı verir ve sessiz video üretir. `node football-yap.js football-pilot --preview --yeniden` ile yeniden üret.

## V2: alternatif kazanan görselleri

`winner.jpg` yanında `winner-1.jpg`, `winner-2.png` gibi en fazla 12 numaralı görsel ekle. Her kazanmada sıradaki görsel kullanılır, tükenince başa döner. Dosya yoksa önceki davranış korunur. Müzik ses seviyesi -16 LUFS hedefiyle dengelenir, çıktı boyunca ses ve görüntü aynı süreye kesilir. Geçişler sabit süreli; otomatik beat tespiti henüz yok.


## PitchAPI veri bağlantısı (deneme)

Yerel `.env` dosyasına `PITCHAPI_API_KEY=...` ekle; anahtarı paylaşma, commit etme. Mevcut .env içeriğini koru. `.env` ve `uretim/` gitignore kapsamındadır.

```powershell
node --test test/football-veri.test.js
node football-veri.js kontrol
node football-veri.js ligler
node football-veri.js ornek
# Alternatif: node football-veri.js ornek l_XXXXXX 2026/2027 (gerçek ID kullan)
# node football-veri.js maclar <ligID> 2026/2027
# node football-veri.js oyuncular <macID>
```

Örnek, Champions League 2026/2027 tamamlanmış maçlarından birini ve oyuncu istatistiklerini getirir. Ham sonuçlar ve çekim zamanı `uretim/football-data/` içinde kalır. Henüz agregasyon ve videoya bağlama yok; gerçek yanıt şeması bir maç üzerinden doğrulanmalıdır. Eksik istatistik sıfır değildir. Bir sonraki aşamada aynı dönem, dakika eşiği, maç kapsamı ve kaynak doğrulanarak karşılaştırmalar oluşturulacak. PitchAPI: https://pitchapi.dev/docs ve https://pitchapi.dev/terms. API erişimi üçüncü taraf verileri, oyuncu fotoğrafları ve yayın görüntülerinin kullanım lisansını otomatik vermez.

Medya için öncelik Wikimedia Commons (https://commons.wikimedia.org/wiki/Commons:Reuse); her dosyanın kimlik, kaynak, hak sahibi ve lisansını kontrol et. CC BY veya CC0/kamu malı tercih edilir; CC BY-SA için uyarlama koşullarını ayrıca değerlendir. Açık lisanslı dosya bile kişilik/marka hakları açısından kontrol gerektirebilir. Gerçek maç yayınlarını izinsiz indirme; yalnız izinli klipler veya animasyonlu fotoğraflar. Otomatik medya araması/indirmesi henüz yok.


## Paneldeki VS aracını terminalden kullanma

```powershell
node vs-olustur.js "Lionel Messi" "Kylian Mbappe" --is messi-mbappe-yeni
```

Dönem ve kaynak ardından 1–8 ölçü gir: `AD|ÜST SAYI|ALT SAYI|higher/lower|NOT`. Son iki alan isteğe bağlı. Boş satır ile bitir. Eksik değerleri uydurma; 0 ancak gerçekten sıfırsa yaz. Ekran metinleri otomatik oluşturulur, kazanan sayı/yön üzerinden hesaplanır; beraberliklere puan verilmez.

Tek satır örneği (değerleri yayımlamadan önce doğrula):

```powershell
node vs-olustur.js Messi Mbappe --is messi-mbappe-yeni --donem "WORLD CUP 2022" --olcu "GOALS|7|8" --olcu "ASSISTS|3|2"
explorer .\uretim\messi-mbappe-yeni\Images
node vs-yap.js messi-mbappe-yeni
```

Render öncesi izinli JPEG fotoğraflarını `Images/ust.jpg` ve `Images/alt.jpg` olarak yerleştir; fotoğraf kaynak ve lisanslarını `ATIF.txt` içinde sakla. `--ust-foto "C:\...\messi.jpg" --alt-foto "C:\...\mbappe.jpg" --uret` ile yerel JPEG'leri kopyalayıp tek komutla da render edebilirsin. `--gorsel-ara` isteğe bağlı mevcut arama motorunu çalıştırır; otomatik render etmez, görsel/lisans onayı gerekir. Mevcut işler korunur; aynı isimle yeniden oluşturma reddedilir. Paneli yenileyince VS işi Videos listesinde görünür. Bu komut mevcut dikey VS motorunu kullanır; yeni yatay Football Studio motoru ve PitchAPI'den otomatik sezon istatistiği ayrı aşamadır.

Test: `node --test test/vs-olustur.test.js`.


## Eski dikey VS işini yatay Football Studio'ya geçir

```powershell
node football-donustur.js messi-mbappe-yeni messi-mbappe-yatay
node football-yap.js messi-mbappe-yatay --preview
```

Manuel onaylı kaynak `Images/ust.jpg` ve `Images/alt.jpg` dosyaları yeni işin `players/ust/portrait.jpg` ve `players/alt/portrait.jpg` dosyalarına kopyalanır; ortak fotoğraf kütüphanesi ve eski iş korunur. Tanımdaki sayılar, görünen metinler ve ölçü kazananından türetilen yön aktarılır; yeni motor kategori skorunu hesaplar, beraberlikleri dürüst gösterir. Kaynak alanı ve mevcut atıf dosyaları taşınır; eksik atıfları kullanıcı tamamlar. Alternatif kazanan fotoğraflarını yeni işin oyuncu klasörlerine ekleyebilirsin. İzinli yerel müzik için dönüştürme komutuna `--muzik ".\uretim\football-pilot\music.mp3"` ekle (dosya mevcutsa). Müzik yoksa çıktı sessizdir; mevcut ortak müzik varsa aynı öncelik kuralları geçerlidir. Var olan hedef iş ezilmez. Test: `node --test test/football-donustur.test.js`.


## Sezon istatistiklerini çekme

```powershell
node football-sezon.js l_0bfbkO 2026/2027
```

Lig kimliği, önceki bağlantı testindeki Champions League kimliğidir; farklı lig için `node football-veri.js ligler`. Tamamlanmış maçlar listesi bir kez, her maçın oyuncu istatistiği bir kez çekilir. Aynı sezonun 24 saatten yeni yerel maç önbelleği tekrar kullanılır. `--yenile` açıkça tüm maçları yeniden çeker. API hatasında durur; tamamlanan maç önbellekleri korunur. Anahtar yalnız yerel .env'de tutulur; sızıntıda yenile.

Çıktı `uretim/football-data/season-l_0bfbkO-2026-2027/season.json`. İstatistikler oyuncu ID'si ve iç alan anahtarına göre toplanır. Eksik/null veya çelişkili ölçü sıfır sayılmaz; toplam yalnız ilgili ölçünün mevcut oyuncu kayıtlarının tamamında bulunması halinde hesaplanır. Pas yüzdesi başarılı pasların toplamı / denenen pasların toplamıdır, maç yüzdelerinin basit ortalaması değildir. 90 dakika değerleri toplam dakika pozitifte hesaplanır. Bilinmeyen maç tarihleri, sıra dışı veya eksik kayıtlar raporda görünür; liste, yayın veya gerçek sezon kapsaması garantisi değildir. Konsolda minimum 270 dakika ve tam gol/dakika kayıtları olan en fazla 15 oyuncu gösterilir. Oyuncu seçimi ve football.json üretimi henüz bu komuta bağlı değildir. Test: `node --test test/football-sezon.test.js`.


## Sezon raporundan yatay video projesi ve Commons adayları

```powershell
node football-proje.js l_0bfbkO 2026/2027 p_217YMB mbappe-ucl-2026
node football-medya.js mbappe-ucl-2026
explorer .\uretim\mbappe-ucl-2026\medya-adaylari.html
```

Ana oyuncu ID'si, 270 dakika ve eksiksiz gol/dakika koşuluyla seçilir. Varsayılan 12 rakip (gol sıralaması, eşitlikte isim) ve tüm 13 oyuncuda eksiksiz 7 ortak kategori. Ekranda görünen hassasiyete göre yuvarlanır ve skor hesaplanır. 12×48 sn + 24 sn = 600 sn. Kategoriler yetersizse iş oluşturulmaz; `--kategori 6` daha kısa video üretir, `--rakip-sayisi 12 --rakip p_...,p_...` ile benzersiz rakipler seçilebilir. Bozuk/eksik maç kapsamı uyarılarında durur. Veri sağlayıcı kaynağı ve çekim tarihi projeye yazılır; yayın öncesi bağımsız kaynakla kontrol et. Pozisyon doğrulanmadığı için başlık "scorers". Mevcut iş üzerine yazılmaz.

Commons araması kişi başına en çok beş sonuç, açık lisans metadata filtresi ve manuel kaynak sayfası bağlantısı oluşturur; hiçbir fotoğrafı indirmez veya onaylamaz. HTTP 429'da durur; tamamlanmış adaylar saklanır. `medya-adaylari.html` içinden doğru kişinin fotoğrafını, telif/kişilik haklarını ve düzenleme koşullarını kontrol et. Gerçek uzantısına uygun `players/<oyuncu>/portrait.jpg` (JPEG/PNG/WebP) olarak kaydet, atıfları `ATIF.txt` içinde sakla. İsteğe bağlı alternatif kazanan fotoğrafları ve izinli müzik eklenebilir. Her portre hazır olunca `node football-yap.js mbappe-ucl-2026 --preview`. Test: `node --test test/football-proje.test.js test/football-medya.test.js`.


### Fotoğraf adayları: kaynak hataları

`node football-medya.js mbappe-ucl-2026` varsayılan auto modunda Commons aramasını dener; hata alırsa bu çalıştırmada Commons'a tekrar istek atmaz ve bağımsız Openverse indeksinde arar. Sonuç bulunmazsa da Openverse denenir. Açıkça `--kaynak openverse` veya `--kaynak commons` seçilebilir. `--yenile` mevcut aday arama önbelleğini yeniler (portrelere dokunmaz). Hata kodu yazdırılır; kısmi rapor korunur. HTTP 429 alan kaynağa art arda tekrar istek atma. Openverse için yalnız Commons/Flickr kaynak sayfaları ve uygun açık lisans metadata adayları listelenir; gerçek lisansı ve kişiyi kaynak sayfasından doğrula. Otomatik indirme yok.


### V6 — uzun video kurgusu

- Birden fazla karşılaşmada giriş en fazla 5 saniye; artan süre kapanışa aktarılır. Toplam süre değişmez.
- Aynı ana oyuncu tüm karşılaşmalarda yer alıyorsa kapanışta karşılaşma galibiyet/beraberlik/mağlubiyetleri, toplam kategori puanları, eşit kategoriler ve her rakibin sonucu gösterilir. Bu sonuçlar yalnız seçilen veri ve kategorilere aittir.
- Her izinli kazanan video dosyası bir render boyunca en fazla bir kez kullanılır; öncelik karşılaşma sonlarına verilir. Alternatif dosyalar varsa farklı kesitler seçilir. Diğer sahnelerde onaylı kazanan fotoğrafları veya portre gösterilir. Daha fazla çeşitlilik için winner-1, winner-2 vb. yükle.
- Seyrek, düşük seviyeli kısa efektler (en az 10 saniye aralık); mevcut yerel müzik varsa iki geçişli yayın ses dengelemesi. Müzik yoksa sadece seyrek efektler, müzik üretilmez.
- İsteğe bağlı Windows NVIDIA H.264 kodlayıcı: PowerShell'de `$env:FOOTBALL_ENCODER="nvenc"` yazıp aynı terminalde paneli veya render komutunu çalıştır. Başlangıç yoklaması başarısızsa CPU kullanılır. Render sırasında GPU hatası olursa `Remove-Item Env:FOOTBALL_ENCODER` ile ayarı kaldırıp yeniden dene. Filtreler hâlâ CPU'da çalışabilir; hız garantisi yoktur.
- Mevcut projeler, istatistik önbelleği ve medya dosyaları değişmez. Önizlemeyi yeniden oluşturmak için `node football-yap.js <is> --preview --yeniden` (yalnız mevcut önizleme çıktısı yenilenir).


## V7 – sinematik kısa tasarım testi

Ana proje V6 olarak korunur. Football Studio panelinde **Kısa tasarım testi** alanından
iki portresi hazır bir karşılaşmayı seçip **Bağımsız pilot oluştur** düğmesine bas.
Yeni pilot `style: "cinematic-v7"` kullanır: 3 sn giriş, her kategoriye 2,5 sn
karşılaştırma + 2,5 sn sonuç, 5 sn genel sonuç ve 2 sn kapanış. Yedi kategori
45 saniye sürer. Mevcut pilotlar ve uzun projeler değişmez.

Yeni sahnelerde özgün gece stadı zemin tasarımı, büyük oyuncu görselleri, farklı
renkler, hareketli rakamlar ve alt bantta skor bulunur. Kategori kazananında
izinli yerel kesit varsa öncelikle o gösterilir; ikinci ayrı kesit genel sonuç
için ayrılır, kalan ayrı kesitler diğer kategori kazananlarına gider. Bir kesit
aynı üretimde tekrar kullanılmaz; kesit yoksa onaylı fotoğraf gösterilir.
Dikey kesit orantısı korunarak bulanık alanla tamamlanır. Fotoğrafın doğru
oyuncuyu gösterdiğini, atıfları ve kullanım iznini kontrol et. Müzik mevcut
proje/ortak kütüphaneden alınır; dış kaynak müziği otomatik indirilmez.

Pilot oluşturduktan sonra ortak kütüphaneden eksikleri getir ve **720p önizleme**
ile yeni işi üret. Uzun projeye uygulamadan önce tasarımı onayla.

## V8 – okunaklı skor ve akıcı geçişler

Yeni bağımsız pilotlar `cinematic-v8` stilini kullanır; V7 pilotları ve uzun
projeler olduğu gibi kalır. Aynı 45 saniyelik yedi kategorili plan korunur.
Karşılaştırma değerleri ortadaki, oyuncu isimleriyle etiketli alandadır;
kazanan kesitleri oranları korunarak geniş bir medya alanında, rakam ve skor
ise ayrı alanda gösterilir. Geçişte tüm görüntüyü örten düz renk yerine kısa
hareketli bir vurgu şeridi vardır. Kazananın kategori puanı bir artar; son
sahne ayrı, animasyonlu toplam kategori skoru gösterir. Beraberlikte puan yoktur.

Mevcut istatistikler, lisanslı medya ve müzik kuralları değişmez. Tek video
kesiti varsa ilk uygun kategori kazananında kullanılır; kalan sahnelerde
alternatif onaylı görseller veya portre kullanılır. Bu pilotta otomatik
müzik ritmi algılama veya yeni müzik üretimi yoktur.

### Windows çıktı dosyası kilidi

Önizlemeyi oynatan tarayıcı/medya oynatıcı mevcut MP4 dosyasını kilitliyorsa
yeniden render sonunda onu silmek yerine yeni dosya benzersiz bir
`-render-...` adıyla Videos klasörüne kaydedilir ve panelde görünür.
İki taşıma da başarısızsa tamamlanmış geçici MP4 dosyası korunur ve yolu
hata mesajında gösterilir. Önce oynatıcıyı kapatıp bu dosyayı farklı bir
MP4 adıyla taşı; yeniden render gerekmeyebilir.

## V9 – sinematik futbol editi

Paneldeki **Bağımsız V9 pilot oluştur** seçeneği yalnız yeni projeyi
`cinematic-v9` olarak kaydeder. Eski V6/V7/V8 projeleri korunur.
Yedi kategoride 45 saniye: 3 sn giriş, kategori başına 2 sn karşılaştırma +
3 sn kazanan, 5 sn final ve 2 sn kapanış. İstatistikler aynı kalır.

- Altın/turkuaz özgün gece arenası, kutusuz büyük portreler, ortada kategori ve değerler.
- Kazanan kesiti tüm ekranı kullanır; dar kesitlerde oran korunur ve kenarlar bulanık fonla doldurulur.
- İzinli kesit yoksa onaylı fotoğraf ve hafif hareket kullanılır.
- Her ayrı kesit en fazla bir kez kullanılır; arşiv kesitleri etiketlenir.
- Yeni kategoriye boş ekran olmadan kısa yumuşak bulanıklıkla geçilir.
- Mevcut izinli müzik ve seyrek efekt sistemi korunur. Ritme otomatik eşleme henüz yoktur.

Önce iki oyuncuya ait portreleri ve varsa kazanan videolarını ortak kütüphaneden getir,
sonra 720p önizleme üret. Henüz uzun projeye uygulanmaz.

## V10 – geliştirilmiş bağımsız pilot

Yeni pilotlar `cinematic-v10` kullanır; mevcut pilotlar ve uzun projeler değişmez.
Yedi kategoride 45 saniye korunur. Onaylı arşiv kesitleri kategori ve final
arasında dağıtılır; tek dosya sınırlı sayıda, farklı zaman konumlarından
kullanılır. Dikey kesitler kesilmeden arena içinde gösterilir.
Portre kesitleri üstten hizalı yakın kadraj, yeni özgün arena çizimi,
sayı animasyonu ve kısa dönüşümlü geçişler içerir. Fotoğrafın orijinal
kadrajı sonucu etkiler; yüz tespiti yoktur.
Yerel müziğin yakın enerji artışları bulunursa kategori/kazanan sınırı
en fazla 0,2 saniye kaydırılır; toplam süre ve skorlar değişmez.
Bu tam BPM analizi değildir; müzik yoksa orijinal zamanlama korunur.

## V11 – yeni düzen ve ritim pilotu

Yeni bağımsız pilotlar `cinematic-v11` kullanır; eski işler ve 600 saniyelik ana
projeler korunur. Yedi kategori 45 saniye olarak kalır. Karşılaştırmalarda
eş boyutlu güvenli fotoğraf alanları, büyük animasyonlu değerler, oran
çubukları ve sabit kategori skor şeridi vardır. Portrelerin gerçek yüz
boyutu fotoğrafın kadrajına bağlıdır; otomatik yüz tespiti yoktur.
Kazanan sahnesinde medya ile istatistikler ayrı alanlardadır; dikey kesitte
istatistik paneli daha geniştir. Arşiv videosu orijinal oranıyla gösterilir,
gol görüntüsü olduğu varsayılmaz. Tek kesit varsa finale ayrılır;
her ayrı kesit en fazla bir kez oynar. Diğer kazananlar onaylı fotoğrafla
gösterilir. Geçişler kısa renk şeritleriyle yapılır; tam ekran flaş yoktur.
Özgün prosedürel gece stadyumu gerçek fotoğraf değildir.

Yerel izinli müzikte düzenli enerji vurguları varsa tahmini 75–180 BPM
ritim ızgarası kullanılır; güvensiz tahminde tespit edilen enerji vurgularına
dönülür. Karşılaştırma/kazanan sınırı en fazla 0,3 sn kaydırılır, toplam süre
değişmez. Müzik yoksa standart zamanlama korunur. Bu bir downbeat garantisi
değildir. Önce kısa pilotu test et; uzun projeye henüz uygulanmaz.

## V12 — bağımsız futbol editi pilotu

Yeni pilot `cinematic-v12` biçiminde oluşturulur. Yedi kategorili pilot
3 sn giriş, kategori başına 2,5 sn karşılaştırma ve 3,5 sn kazanan,
3 sn final ve 2 sn kapanış ile 50 sn sürer. Önceki V11 ve 600 sn
projeler değişmez. Orijinal amber/cyan stadyum grafiği, büyük portreler,
merkezi değerler ve kısa bulanıklık geçişleri kullanılır.
Kazanan videosu orijinal oranı korunarak bütün tuvalde kompoze edilir:
dikey görüntülerde net kesitin arkasında karartılmış bulanık kopya vardır.
Yatay 16:9 görüntüler alanı doldurur. Arşiv etiketi ve alt sonuç yazısı
gösterilir. Video yoksa onaylı alternatif kazanan fotoğrafları kullanılır.

Video süresi ffprobe ile ölçülür. Final için son bölüm ayrılır;
yeterli süre varsa önceki, çakışmayan bölümler kategori kazananlarına
atanır. Ayrı dosyalar tercih edilir; ölçülemeyen veya yetersiz
kesitler atlanır. Aynı zaman aralığı tekrar oynatılmaz. Dosya başına
birden fazla kesit kullanılabilir; farklı dosyalar aynı görüntüyü
içeriyorsa otomatik içerik eşleştirme yapılmaz. Müzik varsa V11
tahmini ritim hizalaması korunur. Fotoğraf ve video haklarını kontrol
et; örnek videolardan otomatik içerik indirilmez.

## V13 — bağımsız tasarım pilotu

Panelden yeni V13 pilot oluştur; ana proje ve V12 pilot değişmez.
50 saniyelik (7 kategori) zamanlama ve ayrı onaylı video kesitlerinin
çakışmayan kullanım kuralı korunur. Skor en üstte ayrı bölgede,
kazanan metni ayrı bir sonuç panelindedir. Dikey arşiv klipleri
oranı korunarak tam görüntü yüksekliğine yakın boyutta solda, sonuç
sağda gösterilir; yatay klipler geniş görünümde kalır. Portrelerde
üstten hizalanmış sınırlı büyütme ve kadraj kullanılır; yüz algılama
yapılmaz ve kaynağın yapısına göre elle portre seçmek gerekebilir.
Daha belirgin sayılar, stadyum ışıkları ve kısa renkli geçiş şeridi
kullanılır. Kategori/kazanan geçişi yerel müziğin tahmini ritmine
hizalanmaya devam eder; yeni müzik veya arşiv klibi indirilmez.

## V14 — Highlight Edit (isteğe bağlı pilot)

Kısa tasarım testi bölümünden V14 veya V13 seçilebilir. V14 yeni ve
bağımsız bir pilot oluşturur; var olan projeler ve çıktılar değişmez.
Süre yedi kategoride yine 50 saniyedir. Skor ve beraberlik kuralları aynıdır.
Kazanan sahnesinde tam tuvalde arka plan, büyük hareketli kaynak görüntüsü
ve kompakt kategori/sonuç grafiği vardır (yatayda altta, dikeyde yanlarda). Dikey görüntü ve portreler
orantılı sığdırılır; yatay görüntüler geniş gösterilir. Görüntüler
gerilmez; geniş görüntünün altında sonuç katmanı görünür. Yatay video
dosyaları önceliklidir; aynı dosyanın zaman aralıkları çakışmaz. Video
olmayan sahnelerde onaylı winner.jpg / winner-1.jpg ... winner-12.jpg
ve portre sırayla kullanılır; fotoğraf sayısı azsa tekrar eder.
Karşılaştırmada değer çubukları ve kısa, yön değiştiren renkli geçişler
eklenir. Müzik ritmi önceki tahmini yöntemle hizalanır; yeni müzik yoktur.
Otomatik aksiyon tespiti, gerçek speed ramp ve yüz algılama yapılmaz.
Kullanım izni olan farklı, hareketli kesitler ve portreler kaliteyi artırır.

### V15 · Kategoriye özel medya ve katalogdan aktarım

Panelde kısa tasarım testi için V15 kurgu modunu seçin. V13/V14 ve ana proje değişmez.
Portre alternatifleri (portrait-1.jpg vb.) karşılaştırma ve kazanan fotoğrafı
sahnelerinde kullanılabilir. Kategori özel medya örnekleri:
winner-cat-goals.mp4, winner-cat-assists.webm, winner-cat-goals-per-90.jpg,
winner-cat-final.mp4. Bu dosyalar başka kategoriye atanmaz; özel fotoğraf
genel klipten önce gelir. Klip kısa kalırsa fotoğraf/uygun genel medya kullanılır.
Kaynak kliplerin sesi render edilmiyor; proje müziği ve efektler önceki gibi çalışır.
V14'teki tahmini ritim hizalama ve kadraj korunur.

Panelde **Katalogdan medyaları otomatik getir** veya **Bu oyuncunun katalog
medyasını getir** düğmesini kullanın. Terminal alternatifi:

    node football-medya-aktar.js mbappe-ucl-2026-v3
    node football-medya-aktar.js mbappe-ucl-2026-v3 01-kylian-mbappe

Yalnız PitchAPI ID'ye bağlı önceden incelenmiş Commons dosya sayfalarını
kullanır. Güncel API lisansı, eser sahibi, boyut, dosya türü ve adresi
kontrol edilir; CC BY / BY-SA kabul edilir, PDM ve ek kısıtlamalar manuel
incelemeye bırakılır. HTTP 429/503/403 durumunda işlem durur; tekrar denemeden
önce bekleyin. Dosyalar mevcut proje altında ve ATIF.txt ile saklanır; var
olan medyaya yazılmaz. Yeni indirmeler ortak kütüphaneye otomatik onaylı
olarak eklenmez: doğru kişiyi, kaynak dosyayı, lisansı ve ek hakları
kontrol edin, panelde mevcut dosyayı seçin ve onaylayarak arşivleyin.
Kurguya uygun gerçek gol/asist klipleri katalogda yoksa sağlanmış veya
izinli yerel medyayı kategori alanına yükleyin; otomatik eylem tanıma yoktur.

### V16 · Sabit portre ve tek ana video

Kısa tasarım testi altında **V16 · Sabit portre ve tek video** seçin.
Ana proje, eski pilotlar ve ortak medya arşivi değişmez.

- Her futbolcu için `portrait.jpg/png/webp` ve varsa doğrulanmış
  `portrait-cutout.png` kullanılır. Render sırasında kaynak, 1080×1440
  RGBA PNG tuvaline oran bozulmadan sığdırılır; orijinal dosyaya yazılmaz.
  Karşılaştırma konumu ve ölçeği sabittir, fotoğraf alternatifleri yoktur.
- Sadece `winner.mp4/webm/mov/mkv` ana video kaynağıdır. Alternatifler ve
  kategori dosyaları V16'da kullanılmaz. Uygun uzunluktaki videodan ardışık
  kesitler alınır; kaynak biterse başa dönülür. Klip yoksa veya çok kısaysa
  sabit ana portre gösterilir. Videonun orijinal sesi kullanılmaz.
- Karşılaştırma çubukları kaldırılmıştır; skor, kategori ve büyük değerler
  korunur. Kısa geçiş ve yerel müziğe tahmini ritim hizalama korunur.
- İdeal kaynaklar benzer belden yukarı kadrajlı, arka planı kaldırılmış
  görüntüler ve gerçek futbol sahasında çekilmiş izinli hareketli videolardır.
  Tuval standardı, kaynakta farklı yüz ölçeğini veya arka planı otomatik
  düzeltemez; bunları medya hazırlığında kontrol edin.
- Bir oyuncunun ana video dosyasını ve kullanım iznini kontrol edin;
  eksikse önizleme yine yapılabilir, ancak kazanan portresi görünebilir.
  Yalnızca kullanıcı tarafından kontrol edilmiş lisanslı medya yayınlanmalıdır.

Yeni Messi–Ronaldo kariyer projesi için güncel sezon API verisi tek başına
yeterli değildir. Kariyer toplamları için ortak tarih kesiti ve doğrulanmış
istatistik kaynakları gerekir.

### V16.1 · Karşılaştırma portre animasyonu ve Ronaldo–Messi

V16 aynı portreyi kullanmaya devam eder; karşılaştırma başında portreler
dış kenarlardan kısa (0.38 saniye) yumuşak hareketle sabit konumlarına gelir.
Ardından değerler gösterilir. Rastgele fotoğraf rotasyonu geri gelmez.

Kariyer projesini (12 kategori, 80 saniye) oluşturun:

    node football-kariyer.js

Ardından paneli yenileyin, `ronaldo-messi-career` projesini açın.
Aday portre kaynakları panelde görünür; indirin, haklarını doğrulayın,
atıf bilgilerini kaydedip ana portre olarak yükleyin. KAYNAKLAR.txt
istatistik kaynağını, her oyuncunun veri tarihini ve hedef klipleri içerir.
Bu tarihli örnek, canlı PitchAPI kariyer verisi değildir ve asist/trofi
tanımları kaynaklar arasında değişebilir; yayın öncesi kontrol edin.
PitchAPI kimliği olmadığı için bu projenin medyaları yerel proje altında
saklanır; ortak kütüphane düğmesi kullanılmaz.

Hedef klipler Ronaldo'nun 13 Ağustos 2017 Camp Nou ve Messi'nin 23 Nisan
2017 Bernabéu forma sevinçleridir. Bu maç görüntülerinin ticari izinleri
doğrulanmamıştır, dosyalar dahil edilmez. Yalnız izinli yerel videoyu
`winner.mp4` olarak seçin. Klip yoksa sabit portre kullanılır.
Mevcut proje varsa komut üzerine yazmaz; farklı iş adı belirtebilirsiniz.

### V17 · Ronaldo–Messi yayın hazırlığı

- Panelindeki V17 yükseltme düğmesi veya `node football-kariyer.js ronaldo-messi-career --guncelle` mevcut projeyi 28 kategori / 180 saniyeye günceller; eski JSON yedeklenir, medya silinmez.
- Her oyuncu için tek ana portre ve tek ana kazanan videosu kullanılır. Sağdan kazanan videosunun başlangıç ve bitişini seçip en az 4.1 saniyelik aralığı kaydet. Her sonuçta aynı aralığın başı kullanılır. İsteğe bağlı şeffaf PNG kesiti mevcut portreye bağlı olarak saklanır.
- Yerel özgün veya kullanım izni olan müziği Proje müziği olarak yükle. Otomatik efekt ve ses normalizasyonu vardır. Kaynak kliplerin sesi kullanılmaz.
- 720p önizleme ile kontrol et; son 1080p panel render için iki ana klip, sabit aralıklar, müzik ve kullanıcı onayı gerekir.
- Finalden sonra `node football-kariyer.js ronaldo-messi-career --paket` komutu **Yayin-paketi-...** klasörüne 1280×720 kapak, başlık, açıklama ve kontrol listesi oluşturur. En yeni final kullanılır, önizleme kullanılmaz. Otomatik yayın yapılmaz.
- Kariyer verisi canlı değildir: Ronaldo 23 Aralık, Messi 28 Kasım 2026. Tanım ve farklı tarihler açıklamada belirtilir. Yayın öncesi güncel değerleri ve tüm izinleri kontrol edin; atıf tek başına kullanım izni değildir.
