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
